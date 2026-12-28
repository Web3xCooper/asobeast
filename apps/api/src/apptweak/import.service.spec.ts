import type { ModuleRef } from '@nestjs/core';
import type { AppTweakImportRequest } from '@asobeast/shared';
import { AppsService } from '../apps/apps.service';
import type { OnDemandLimiter } from '../auth/on-demand.limiter';
import type { QuotaService } from '../auth/quota.service';
import { CompetitorsService } from '../competitors/competitors.service';
import { KeywordImportService } from '../keywords/keyword-import.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { FreeEndpoint } from './pricing';
import type {
  AppTweakConnectionService,
  CredentialRef,
} from './connection.service';
import { AppTweakImportService } from './import.service';

const application = {
  application_id: '123',
  application_name: 'App',
  store: 'itunes',
  country_code: 'us',
  language_code: 'us',
  device: 'iphone',
};
const source = '42';
const ref = { id: 'connection', credentialVersion: 1 };

function fixture() {
  const followed = [
    {
      ...application,
      competitors: [{ application_id: '456', application_name: 'Peer' }],
    },
    {
      ...application,
      application_id: '789',
      language_code: 'unknown',
      competitors: [],
    },
  ];
  const lists = [
    {
      ...application,
      keyword_lists: [
        { keywords: [' First word ', 'first word', 'second word'] },
      ],
    },
  ];
  const data = {
    workspaces: {
      workspaces: [
        { id: 42, name: 'Selected' },
        { id: 60, name: 'Other' },
      ],
    },
    followed_apps_and_competitors: {
      workspaces: [
        { id: 42, followed_applications: followed },
        { id: 60, followed_applications: [] },
      ],
    },
    keyword_lists: { workspaces: [{ id: 42, followed_applications: lists }] },
    balance: null,
  };
  const current = jest.fn(() => Promise.resolve(ref));
  const free = jest.fn(
    (
      _ref: CredentialRef,
      _actor: string,
      endpoint: FreeEndpoint,
      _source: string | undefined,
      parse: (result: unknown) => unknown,
    ) => Promise.resolve(parse(data[endpoint])),
  );
  const apps = jest.fn(
    (): Promise<
      {
        id: string;
        store: string;
        storeAppId: string;
        country: string;
        primaryAppId: string | null;
      }[]
    > => Promise.resolve([]),
  );
  const tracked = jest.fn(
    (): Promise<
      { appId: string; keyword: { text: string; country: string } }[]
    > => Promise.resolve([]),
  );
  const prisma = {
    app: { findMany: apps },
    trackedKeyword: { findMany: tracked },
  } as unknown as PrismaService;
  const quota = {
    usage: jest.fn(() =>
      Promise.resolve({
        limits: { keywordMarkets: 5 },
        keywordMarkets: 4,
      }),
    ),
  } as unknown as QuotaService;
  const spend = jest.fn(async () => {});
  const spendUnlessUnreached = jest.fn(
    async (
      _action: string,
      work: (admit: () => Promise<void>) => Promise<void>,
    ) => work(spend),
  );
  const importFromUrl = jest.fn(
    async (_url: string, _country: string, admit: () => Promise<void>) => {
      await admit();
      return { id: 'own-app' };
    },
  );
  const add = jest.fn(
    async (_parent: string, _url: string, admit: () => Promise<void>) => {
      await admit();
      return { id: 'peer-app' };
    },
  );
  const importKeywords = jest.fn(() =>
    Promise.resolve({
      results: [
        { index: 0, status: 'new' },
        { index: 1, status: 'over_limit' },
      ],
    }),
  );
  const native = new Map<unknown, unknown>([
    [AppsService, { importFromUrl }],
    [CompetitorsService, { add }],
    [KeywordImportService, { import: importKeywords }],
  ]);
  const modules = {
    get: jest.fn((key: unknown) => native.get(key)),
  } as unknown as ModuleRef;
  const service = new AppTweakImportService(
    { current, free } as unknown as AppTweakConnectionService,
    prisma,
    quota,
    { spendUnlessUnreached } as unknown as OnDemandLimiter,
    modules,
  );
  const request = (itemIds: string[]): AppTweakImportRequest => ({
    appTweakWorkspaceId: source,
    connectionId: ref.id,
    itemIds,
  });
  return {
    service,
    apps,
    tracked,
    free,
    current,
    spend,
    spendUnlessUnreached,
    importFromUrl,
    add,
    importKeywords,
    request,
  };
}

it('lists provider workspaces and previews only the selected source, with duplicates and running quota', async () => {
  const f = fixture();
  f.apps.mockResolvedValue([
    {
      id: 'own-app',
      store: 'APP_STORE',
      storeAppId: '123',
      country: 'us',
      primaryAppId: null,
    },
    {
      id: 'peer-app',
      store: 'APP_STORE',
      storeAppId: '456',
      country: 'us',
      primaryAppId: 'own-app',
    },
  ]);
  f.tracked.mockResolvedValue([
    { appId: 'own-app', keyword: { text: 'first word', country: 'us' } },
  ]);
  await expect(f.service.workspaces('owner')).resolves.toMatchObject({
    workspaces: [{ id: '42' }, { id: '60' }],
  });
  const preview = await f.service.preview(source, 'owner');
  expect(preview).toMatchObject({
    remainingKeywordSlots: 1,
    creditCost: '0',
    startsNativeCollection: true,
  });
  expect(preview.items).toMatchObject([
    { kind: 'app', status: 'duplicate', existingAppId: 'own-app' },
    { kind: 'competitor', status: 'duplicate', existingAppId: 'peer-app' },
    { kind: 'app', status: 'unmapped_language' },
    {
      kind: 'keyword',
      keyword: 'first word',
      status: 'duplicate',
      language: 'en-US',
    },
    { kind: 'keyword', keyword: 'second word', status: 'ready' },
  ]);
  await expect(f.service.preview('60', 'owner')).resolves.toMatchObject({
    items: [],
  });
  await expect(f.service.preview('999', 'owner')).rejects.toMatchObject({
    code: 'TARGET_NOT_FOUND',
  });
  expect(f.spend).not.toHaveBeenCalled();
  expect(f.free.mock.calls.map(([, , endpoint]) => endpoint)).not.toContain(
    'balance',
  );
});

it('rejects stale connection IDs, unlisted items and children whose parent is not selected', async () => {
  const f = fixture();
  const { items } = await f.service.preview(source, 'owner');
  await expect(
    f.service.import({ ...f.request([]), connectionId: 'retired' }, 'owner'),
  ).rejects.toMatchObject({ code: 'CONNECTION_CHANGED' });
  for (const id of ['unknown', items[1].itemId, items[3].itemId]) {
    await expect(
      f.service.import(f.request([id]), 'owner'),
    ).rejects.toMatchObject({ code: 'IMPORT_SELECTION_INVALID' });
  }
  expect(f.spendUnlessUnreached).not.toHaveBeenCalled();
  expect(f.importFromUrl).not.toHaveBeenCalled();
  expect(f.add).not.toHaveBeenCalled();
  expect(f.importKeywords).not.toHaveBeenCalled();
});

it('imports parents before competitors and keywords, and reports the native quota outcome', async () => {
  const f = fixture();
  const { items } = await f.service.preview(source, 'owner');
  const ids = items.map(({ itemId }) => itemId).reverse();
  const result = await f.service.import(f.request(ids), 'owner');
  expect(result.creditCost).toBe('0');
  expect(result.items.map(({ status, appId }) => [status, appId])).toEqual([
    ['imported', 'own-app'],
    ['skipped', 'own-app'],
    ['skipped', null],
    ['imported', 'peer-app'],
    ['imported', 'own-app'],
  ]);
  expect(f.importFromUrl).toHaveBeenCalledWith(
    'https://apps.apple.com/us/app/id123',
    'us',
    expect.any(Function),
  );
  expect(f.add).toHaveBeenCalledWith(
    'own-app',
    'https://apps.apple.com/us/app/id456',
    expect.any(Function),
  );
  expect(f.importKeywords).toHaveBeenCalledWith('own-app', {
    rows: [
      { keyword: 'second word', country: 'us' },
      { keyword: 'first word', country: 'us' },
    ],
  });
  expect(f.spend).toHaveBeenCalledTimes(1);
});
