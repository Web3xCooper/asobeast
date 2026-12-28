import { Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import {
  KEYWORD_IMPORT_LIMIT,
  type AppTweakImportItem,
  type AppTweakImportPreviewResponse,
  type AppTweakImportRequest,
  type AppTweakImportResponse,
  type AppTweakImportWorkspacesResponse,
} from '@asobeast/shared';
import { AppsService } from '../apps/apps.service';
import { OnDemandLimiter } from '../auth/on-demand.limiter';
import { QuotaService } from '../auth/quota.service';
import { CompetitorsService } from '../competitors/competitors.service';
import { KeywordImportService } from '../keywords/keyword-import.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  AppTweakConnectionService,
  type CredentialRef,
} from './connection.service';
import { AppTweakError } from './errors';
import { chunks } from './fetch-plan';
import {
  importedItems,
  workspacesOf,
  type AppItem,
  type KeywordItem,
} from './import-shapes';

@Injectable()
export class AppTweakImportService {
  constructor(
    private readonly connections: AppTweakConnectionService,
    private readonly prisma: PrismaService,
    private readonly quota: QuotaService,
    private readonly limiter: OnDemandLimiter,
    private readonly modules: ModuleRef,
  ) {}

  async workspaces(actor: string): Promise<AppTweakImportWorkspacesResponse> {
    const connection = await this.connections.current();
    return {
      workspaces: await this.connections.free(
        connection,
        actor,
        'workspaces',
        undefined,
        workspacesOf,
      ),
    };
  }

  async preview(
    source: string,
    actor: string,
  ): Promise<AppTweakImportPreviewResponse> {
    const connection = await this.connections.current();
    return this.previewFor(connection, source, actor);
  }

  async import(
    input: AppTweakImportRequest,
    actor: string,
  ): Promise<AppTweakImportResponse> {
    const connection = await this.connections.current();
    if (connection.id !== input.connectionId)
      throw new AppTweakError('CONNECTION_CHANGED');
    const preview = await this.previewFor(
      connection,
      input.appTweakWorkspaceId,
      actor,
    );
    const all = new Map(preview.items.map((item) => [item.itemId, item]));
    const selected = input.itemIds.map((id) => all.get(id));
    if (selected.some((item) => !item))
      throw new AppTweakError('IMPORT_SELECTION_INVALID');
    const items = selected.filter((item) => item !== undefined);
    const appIds = new Map(
      preview.items.flatMap((item) =>
        item.kind === 'app' && item.existingAppId
          ? [[item.itemId, item.existingAppId] as const]
          : [],
      ),
    );
    const selectedApps = new Set(
      items
        .filter((item) => item.kind === 'app' && item.status === 'ready')
        .map((item) => item.itemId),
    );
    for (const item of items)
      if (
        item.kind !== 'app' &&
        item.status === 'ready' &&
        !appIds.has(item.parentItemId) &&
        !selectedApps.has(item.parentItemId)
      )
        throw new AppTweakError('IMPORT_SELECTION_INVALID');
    const result = new Map<string, AppTweakImportResponse['items'][number]>();
    const add = (
      itemId: string,
      status: AppTweakImportResponse['items'][number]['status'],
      appId: string | null,
    ) => result.set(itemId, { itemId, status, appId });
    for (const item of items) {
      if (item.status === 'duplicate')
        add(
          item.itemId,
          'duplicate',
          item.kind === 'keyword'
            ? (appIds.get(item.parentItemId) ?? null)
            : item.existingAppId,
        );
      else if (item.status !== 'ready') add(item.itemId, 'skipped', null);
    }
    const ready = items.filter((item) => item.status === 'ready');
    if (!ready.length)
      return {
        items: items.map(({ itemId }) => result.get(itemId)!),
        creditCost: '0',
      };
    const action = selectedApps.size
      ? 'importApp'
      : ready.some((item) => item.kind === 'competitor')
        ? 'addCompetitor'
        : 'refresh';
    await this.limiter.spendUnlessUnreached(action, async (spend) => {
      let spent = false;
      const admit = async () => {
        const current = await this.connections.current();
        if (
          current.id !== connection.id ||
          current.credentialVersion !== connection.credentialVersion
        )
          throw new AppTweakError('CONNECTION_CHANGED');
        if (!spent) {
          await spend();
          spent = true;
        }
      };
      for (const item of ready)
        if (item.kind === 'app') {
          const app = await this.modules
            .get(AppsService, { strict: false })
            .importFromUrl(storeUrl(item), item.country!, admit);
          appIds.set(item.itemId, app.id);
          add(item.itemId, 'imported', app.id);
        }
      for (const item of ready)
        if (item.kind === 'competitor') {
          const app = await this.modules
            .get(CompetitorsService, { strict: false })
            .add(appIds.get(item.parentItemId)!, storeUrl(item), admit);
          add(item.itemId, 'imported', app.id);
        }
      for (const [appId, keywords] of groupKeywords(ready, appIds))
        for (const group of chunks(keywords, KEYWORD_IMPORT_LIMIT)) {
          await admit();
          const imported = await this.modules
            .get(KeywordImportService, { strict: false })
            .import(appId, {
              rows: group.map(({ keyword, country }) => ({ keyword, country })),
            });
          for (const row of imported.results) {
            const item = group[row.index]!;
            add(
              item.itemId,
              row.status === 'new' || row.status === 'resume'
                ? 'imported'
                : row.status === 'tracked' || row.status === 'duplicate'
                  ? 'duplicate'
                  : 'skipped',
              appId,
            );
          }
        }
    });
    return {
      items: items.map(({ itemId }) => result.get(itemId)!),
      creditCost: '0',
    };
  }

  private async previewFor(
    connection: CredentialRef,
    source: string,
    actor: string,
  ): Promise<AppTweakImportPreviewResponse> {
    const followed = await this.connections.free(
      connection,
      actor,
      'followed_apps_and_competitors',
      source,
      (result) => result,
    );
    const items = await this.connections.free(
      connection,
      actor,
      'keyword_lists',
      source,
      (lists) => importedItems(source, followed, lists),
    );
    if (!items) throw new AppTweakError('TARGET_NOT_FOUND');
    const [usage] = await Promise.all([
      this.quota.usage(),
      this.markDuplicates(items),
    ]);
    return {
      connectionId: connection.id,
      appTweakWorkspaceId: source,
      items,
      creditCost: '0',
      remainingKeywordSlots:
        usage.limits.keywordMarkets === null
          ? null
          : Math.max(0, usage.limits.keywordMarkets - usage.keywordMarkets),
      startsNativeCollection: items.some((item) => item.status === 'ready'),
    };
  }

  private async markDuplicates(items: AppTweakImportItem[]): Promise<void> {
    const apps = await this.prisma.app.findMany({
      where: {
        storeAppId: {
          in: [
            ...new Set(
              items.flatMap((item) =>
                item.kind === 'keyword' ? [] : [item.storeAppId],
              ),
            ),
          ],
        },
      },
      select: {
        id: true,
        store: true,
        storeAppId: true,
        country: true,
        primaryAppId: true,
      },
    });
    const parents = new Map<string, string>();
    for (const item of items)
      if (item.kind === 'app' && item.status === 'ready') {
        const same = apps.find(
          (app) =>
            !app.primaryAppId &&
            app.store === item.store &&
            app.storeAppId === item.storeAppId &&
            app.country === item.country,
        );
        if (same) {
          parents.set(item.itemId, same.id);
          item.existingAppId = same.id;
          item.status = 'duplicate';
        }
      }
    for (const item of items)
      if (item.kind === 'competitor' && item.status === 'ready') {
        const parent = parents.get(item.parentItemId);
        const same = parent
          ? apps.find(
              (app) =>
                app.primaryAppId === parent &&
                app.storeAppId === item.storeAppId,
            )
          : undefined;
        if (same) {
          item.existingAppId = same.id;
          item.status = 'duplicate';
        }
      }
    const tracked = parents.size
      ? await this.prisma.trackedKeyword.findMany({
          where: {
            appId: { in: [...new Set(parents.values())] },
            active: true,
          },
          select: {
            appId: true,
            keyword: { select: { text: true, country: true } },
          },
        })
      : [];
    const keys = new Set(
      tracked.map(({ appId, keyword }) =>
        JSON.stringify([appId, keyword.country, keyword.text]),
      ),
    );
    for (const item of items)
      if (
        item.kind === 'keyword' &&
        item.status === 'ready' &&
        keys.has(
          JSON.stringify([
            parents.get(item.parentItemId),
            item.country,
            item.keyword,
          ]),
        )
      )
        item.status = 'duplicate';
  }
}

function groupKeywords(
  items: AppTweakImportItem[],
  appIds: ReadonlyMap<string, string>,
): Map<string, KeywordItem[]> {
  const groups = new Map<string, KeywordItem[]>();
  for (const item of items)
    if (item.kind === 'keyword') {
      const appId = appIds.get(item.parentItemId)!;
      const group = groups.get(appId);
      if (group) group.push(item);
      else groups.set(appId, [item]);
    }
  return groups;
}

function storeUrl(
  item: AppItem | Extract<AppTweakImportItem, { kind: 'competitor' }>,
): string {
  return item.store === 'APP_STORE'
    ? `https://apps.apple.com/${item.country}/app/id${item.storeAppId}`
    : `https://play.google.com/store/apps/details?id=${item.storeAppId}`;
}
