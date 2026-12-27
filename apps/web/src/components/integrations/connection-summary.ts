import {
  SUPPORTED_STORES,
  type Store,
  type StoreConnectionItem,
  type StoreConnectionState,
} from "@asobeast/shared";
import type { StateTone } from "@/components/settings/StateWord";
import {
  englishIntegrationText,
  needsAdminKey,
} from "@/lib/store-connection-copy";

export interface ConnectionMark {
  tone: StateTone;
  word: string;
}

const waiting = (item: StoreConnectionItem) =>
  !item.lastSyncedAt || item.apps.every((app) => app.lastDate === null);

export function connectionMark(
  item: StoreConnectionItem,
  translate = englishIntegrationText,
): ConnectionMark {
  if (item.status === "rejected") {
    return {
      tone: "warning",
      word:
        item.store === "APP_STORE"
          ? translate("appStoreKeyRefused")
          : translate("playConnectionRefused"),
    };
  }
  if (needsAdminKey(item)) {
    return { tone: "warning", word: translate("appStoreForbidden") };
  }
  if (item.lastError)
    return { tone: "warning", word: translate("connectionNeedsAttention") };
  if (waiting(item))
    return { tone: "off", word: translate("waitingForStoreData") };
  return { tone: "on", word: translate("connectionConnected") };
}

export type SummaryPart =
  | { kind: "empty" }
  | { kind: "stores" | "apps"; count: number; total: number }
  | { kind: "warning"; store: Store; item: StoreConnectionItem }
  | { kind: "newest"; day: string };

export function connectionSummary(
  state: StoreConnectionState,
): SummaryPart[] | null {
  if (!state.available) return null;
  const { connections } = state;
  if (connections.length === 0) return [{ kind: "empty" }];

  const apps = connections.flatMap((item) => item.apps);
  const reporting = connections
    .filter((item) => item.status !== "rejected")
    .flatMap((item) => item.apps)
    .filter((app) => app.state === "requested").length;
  const newest = apps
    .flatMap((app) => (app.lastDate ? [app.lastDate] : []))
    .toSorted()
    .at(-1);
  const troubled = connections.filter(
    (item) => connectionMark(item).tone === "warning",
  );

  return [
    {
      kind: "stores",
      count: connections.length,
      total: SUPPORTED_STORES.length,
    },
    ...troubled.map((item) => ({
      kind: "warning" as const,
      store: item.store,
      item,
    })),
    ...(apps.length > 0
      ? [{ kind: "apps" as const, count: reporting, total: apps.length }]
      : []),
    ...(newest ? [{ kind: "newest" as const, day: newest }] : []),
  ];
}
