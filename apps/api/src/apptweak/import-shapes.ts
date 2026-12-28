import { createHash } from 'node:crypto';
import {
  isStorefront,
  normalizeText,
  type AppTweakImportItem,
  type AppTweakImportWorkspace,
  type Store,
} from '@asobeast/shared';
import { languageOf } from './provider-market';
import {
  WORKSPACE_ID_PATTERN,
  invalidResponse,
  list,
  record,
  text,
} from './provider-shapes';

export type AppItem = Extract<AppTweakImportItem, { kind: 'app' }>;
export type KeywordItem = Extract<AppTweakImportItem, { kind: 'keyword' }>;

export function workspacesOf(result: unknown): AppTweakImportWorkspace[] {
  const source = Array.isArray(result) ? result : record(result).workspaces;
  return list(source).map((value) => {
    const { id, name } = record(value);
    return { id: workspaceId(id), name: text(name) };
  });
}

export function workspaceId(value: unknown): string {
  if (typeof value === 'number' && !Number.isSafeInteger(value))
    invalidResponse();
  if (typeof value !== 'string' && typeof value !== 'number') invalidResponse();
  const id = String(value);
  if (!WORKSPACE_ID_PATTERN.test(id)) invalidResponse();
  return id;
}

interface AppMarket extends Pick<
  AppTweakImportItem,
  'status' | 'country' | 'language' | 'sourceCountry' | 'sourceLanguage'
> {
  store: Store;
  storeAppId: string;
  device: string;
}

export function importedItems(
  sourceWorkspace: string,
  followed: unknown,
  lists: unknown,
): AppTweakImportItem[] | null {
  const followedWorkspace = selectWorkspace(followed, sourceWorkspace);
  if (!followedWorkspace) return null;
  const listsWorkspace = selectWorkspace(lists, sourceWorkspace);
  const items = new Map<string, AppTweakImportItem>();
  const parents = new Map<string, AppItem>();
  for (const row of list(followedWorkspace.followed_applications)) {
    const source = record(row);
    const market = marketOf(source);
    const key = parentKey(market);
    const itemId = idOf(sourceWorkspace, 'app', key);
    const { device, ...fields } = market;
    void device;
    const item: AppItem = {
      ...fields,
      itemId,
      kind: 'app',
      name: text(source.application_name),
      existingAppId: null,
    };
    items.set(itemId, item);
    parents.set(key, item);
    for (const row of list(source.competitors)) {
      const competitor = record(row);
      const storeAppId = appId(market.store, competitor.application_id);
      if (storeAppId === item.storeAppId) continue;
      const child = idOf(itemId, 'competitor', storeAppId);
      items.set(child, {
        ...fields,
        itemId: child,
        parentItemId: itemId,
        kind: 'competitor',
        storeAppId,
        name: text(competitor.application_name),
        existingAppId: null,
      });
    }
  }
  for (const row of listsWorkspace
    ? list(listsWorkspace.followed_applications)
    : []) {
    const source = record(row);
    const market = marketOf(source);
    const parent = parents.get(parentKey(market));
    if (!parent) continue;
    for (const group of list(source.keyword_lists))
      for (const value of list(record(group).keywords)) {
        const keyword = normalizeText(text(value));
        if (!keyword) continue;
        const itemId = idOf(parent.itemId, 'keyword', keyword);
        items.set(itemId, {
          ...keywordFields(parent),
          itemId,
          parentItemId: parent.itemId,
          kind: 'keyword',
          name: keyword,
          keyword,
        });
      }
  }
  return [...items.values()];
}

function selectWorkspace(value: unknown, id: string) {
  return list(record(value).workspaces)
    .map(record)
    .find((row) => workspaceId(row.id) === id);
}

function appId(store: Store, value: unknown): string {
  const id = text(value, 220);
  if (
    !(
      store === 'APP_STORE' ? /^\d+$/ : /^[A-Za-z][\w]*(?:\.[A-Za-z][\w]*)+$/
    ).test(id)
  )
    invalidResponse();
  return id;
}

function marketOf(source: Record<string, unknown>): AppMarket {
  const store =
    source.store === 'itunes'
      ? 'APP_STORE'
      : source.store === 'google'
        ? 'GOOGLE_PLAY'
        : invalidResponse();
  const device = text(source.device, 15);
  const sourceCountry = text(source.country_code, 20);
  const sourceLanguage =
    source.language_code == null ? null : text(source.language_code, 30);
  const country = isStorefront(store, sourceCountry.toLowerCase())
    ? sourceCountry.toLowerCase()
    : null;
  const language = sourceLanguage
    ? languageOf(sourceLanguage, sourceCountry.toLowerCase())
    : null;
  return {
    store,
    storeAppId: appId(store, source.application_id),
    device,
    country,
    language,
    sourceCountry,
    sourceLanguage,
    status: !country
      ? 'unmapped_country'
      : !language
        ? 'unmapped_language'
        : 'ready',
  };
}

const idOf = (...parts: string[]) =>
  createHash('sha256').update(JSON.stringify(parts)).digest('hex');
const parentKey = (market: AppMarket) =>
  JSON.stringify([
    market.store,
    market.storeAppId,
    market.sourceCountry,
    market.sourceLanguage,
    market.device,
  ]);
const keywordFields = ({
  status,
  country,
  language,
  sourceCountry,
  sourceLanguage,
}: AppItem) => ({ status, country, language, sourceCountry, sourceLanguage });
