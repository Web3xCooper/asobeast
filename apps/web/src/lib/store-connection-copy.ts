import {
  INTEGRATIONS_PATH,
  type Store,
  type StoreConnectionApp,
  type StoreConnectionItem,
  type StoreReplyAccess,
  type StoreReportState,
} from "@asobeast/shared";
import { useTranslations } from "next-intl";
import english from "../../messages/en/workspace.json";
import { formatDay, formatMomentDate } from "./format";
import { momentPart, type Phrase } from "./moment-phrase";

export const STORE_CONNECTIONS_SECTION_ID = "store-connections";
export const STORE_CONNECTIONS_PATH = `${INTEGRATIONS_PATH}#${STORE_CONNECTIONS_SECTION_ID}`;
export const INTEGRATIONS_GUIDE =
  "https://docs.asobeast.com/integrations/overview";
export const STORE_CONNECT_SETTING_GUIDE =
  "https://docs.asobeast.com/configuration/reference#store-consoles";
export const CONNECT_GUIDES = {
  appStore:
    "https://docs.asobeast.com/integrations/app-store-connect#create-the-key",
  google:
    "https://docs.asobeast.com/integrations/google-play#sign-in-with-google",
  key: "https://docs.asobeast.com/integrations/google-play#use-a-service-account-key",
} as const;

export interface StatusLine {
  tone: "warning" | "muted";
  text: string;
}

export interface StoreConsoleCopy {
  name: string;
  guide: string;
  before: readonly [string, string, string];
  connectLabel: string;
  replaceLabel: string;
  empty: string;
  noApps: string;
  appsLabel: string;
  verified: string;
  refused: string;
  waiting: string;
  disconnect: string;
  states: Record<StoreReportState, string>;
  facts: (item: StoreConnectionItem, zone: string) => [string, string][];
}

type IntegrationMessages = typeof english.integrations;
type IntegrationTextKey = {
  [Key in keyof IntegrationMessages]: IntegrationMessages[Key] extends string
    ? Key
    : never;
}[keyof IntegrationMessages];
export type IntegrationText = (key: IntegrationTextKey) => string;
export const englishIntegrationText: IntegrationText = (key) =>
  english.integrations[key];

export const storeConsoles = (
  translate: IntegrationText,
  locale?: string,
): Record<Store, StoreConsoleCopy> => {
  const connectedOn = (
    item: StoreConnectionItem,
    zone: string,
  ): [string, string] => [
    translate("connectionConnected"),
    formatMomentDate(item.createdAt, zone, locale),
  ];
  return {
    APP_STORE: {
      name: "App Store Connect",
      guide: "https://docs.asobeast.com/integrations/app-store-connect",
      before: [
        translate("appStoreBeforeRole"),
        translate("appStoreBeforeTime"),
        translate("appStoreBeforeReports"),
      ],
      connectLabel: translate("appStoreConnectLabel"),
      replaceLabel: translate("appStoreReplaceLabel"),
      empty: translate("appStoreEmpty"),
      noApps: translate("appStoreNoApps"),
      appsLabel: translate("appStoreAppsLabel"),
      verified: translate("appStoreVerified"),
      refused: translate("appStoreRefused"),
      waiting: translate("appStoreWaiting"),
      disconnect: translate("appStoreDisconnect"),
      states: {
        requested: translate("appStoreReporting"),
        unmatched: translate("appStoreUnmatched"),
        forbidden: translate("appStoreForbidden"),
        stopped: translate("appStoreStopped"),
      },
      facts: (item, zone) => [
        [translate("issuerId"), item.issuerId],
        [translate("keyId"), item.keyId],
        [translate("fingerprint"), item.keyFingerprint],
        connectedOn(item, zone),
      ],
    },
    GOOGLE_PLAY: {
      name: "Google Play Console",
      guide: "https://docs.asobeast.com/integrations/google-play",
      before: [
        translate("playBeforeRole"),
        translate("playBeforeBucket"),
        translate("playBeforeTime"),
      ],
      connectLabel: translate("playConnectLabel"),
      replaceLabel: translate("playReplaceLabel"),
      empty: translate("playEmpty"),
      noApps: translate("playNoApps"),
      appsLabel: translate("playAppsLabel"),
      verified: translate("playVerified"),
      refused: translate("playRefused"),
      waiting: translate("playWaiting"),
      disconnect: translate("playDisconnect"),
      states: {
        requested: translate("playReporting"),
        unmatched: translate("playUnmatched"),
        forbidden: translate("playForbidden"),
        stopped: translate("playStopped"),
      },
      facts: (item, zone) =>
        item.credential === "googleAccount"
          ? [
              [translate("googleAccount"), item.issuerId],
              [translate("bucket"), item.bucket ?? "—"],
              connectedOn(item, zone),
            ]
          : [
              [translate("serviceAccount"), item.issuerId],
              [translate("keyId"), item.keyId],
              [translate("bucket"), item.bucket ?? "—"],
              [translate("fingerprint"), item.keyFingerprint],
              connectedOn(item, zone),
            ],
    },
  };
};

export const STORE_CONSOLES = storeConsoles(englishIntegrationText);

export function useStoreConsole(
  store: Store,
  locale?: string,
): StoreConsoleCopy {
  const translate = useTranslations("workspace.integrations");
  return storeConsoles(translate, locale)[store];
}

export interface ConnectionStatus {
  tone: StatusLine["tone"];
  text: Phrase;
}

export function connectionStatusLine(
  item: StoreConnectionItem,
  copy = STORE_CONSOLES[item.store],
): ConnectionStatus {
  if (item.status === "rejected") {
    return { tone: "warning", text: [item.lastError ?? copy.refused] };
  }
  if (item.lastError) return { tone: "warning", text: [item.lastError] };
  if (!item.lastSyncedAt || item.apps.every((app) => app.lastDate === null)) {
    return { tone: "muted", text: [copy.waiting] };
  }
  return {
    tone: "muted",
    text: ["Last synced ", momentPart(item.lastSyncedAt)],
  };
}

export const verifiedLine = (
  item: StoreConnectionItem,
  zone: string,
): string | null =>
  item.verifiedAt
    ? `Verified ${formatMomentDate(item.verifiedAt, zone)}`
    : null;

const REPLY_ROLE_NEEDED: Record<Store, IntegrationTextKey> = {
  APP_STORE: "appStoreCannotReply",
  GOOGLE_PLAY: "playKeyCannotReply",
};

export function replyAccessLine(
  item: StoreConnectionItem,
  translate = englishIntegrationText,
): StatusLine {
  if (item.replyAccess === "forbidden") {
    return {
      tone: "warning",
      text:
        item.credential === "googleAccount"
          ? translate("googleCannotReply")
          : translate(REPLY_ROLE_NEEDED[item.store]),
    };
  }
  return {
    tone: "muted",
    text:
      item.replyAccess === "allowed"
        ? translate("replyAllowed")
        : translate("replyUntested"),
  };
}

const REVIEW_ACCESS: Record<StoreReplyAccess, IntegrationTextKey> = {
  allowed: "reviewsReadDaily",
  unknown: "reviewsUnread",
  forbidden: "appStoreCannotRead",
};

export function reviewAccessLine(
  item: StoreConnectionItem,
  translate = englishIntegrationText,
): StatusLine | null {
  if (item.store !== "APP_STORE" || item.status === "rejected") return null;
  return {
    tone: "muted",
    text: translate(REVIEW_ACCESS[item.reviewAccess ?? "unknown"]),
  };
}

export const needsAdminKey = (item: StoreConnectionItem): boolean =>
  item.store === "APP_STORE" &&
  item.status !== "rejected" &&
  item.apps.some((app) => app.state === "forbidden");

export function appStateLabel(
  state: StoreReportState | null,
  store: Store = "APP_STORE",
): string {
  return state ? STORE_CONSOLES[store].states[state] : "Waiting";
}

export function historyLine(app: StoreConnectionApp): string {
  if (!app.firstDate || !app.lastDate) return "No data yet";
  return `Data from ${formatDay(app.firstDate)} to ${formatDay(app.lastDate)}`;
}
