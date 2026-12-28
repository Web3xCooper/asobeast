import {
  APPTWEAK_DEFAULT_METRICS,
  APPTWEAK_ERROR_STATUS,
  APPTWEAK_METRICS,
  marketLanguages,
  storefrontLanguage,
  type AppTweakBudgetSettings,
  type AppTweakConnectionState,
  type AppTweakCredits,
  type AppTweakFetchEstimateResponse,
  type AppTweakFetchRequest,
  type AppTweakMarket,
  type AppTweakMetric,
  type Store,
} from "@asobeast/shared";
import { ApiError } from "@/lib/api/client";

export const capability = {
  volume: "volumeEnabled",
  difficulty: "difficultyEnabled",
  rank: "keywordRankingsEnabled",
  suggested_keywords: "keywordSuggestionsEnabled",
} as const;

export function enabledMetrics(
  budget: AppTweakBudgetSettings | undefined,
  allowed: readonly AppTweakMetric[] = APPTWEAK_METRICS,
) {
  return budget ? allowed.filter((metric) => budget[capability[metric]]) : [];
}

export function initialMetrics(enabled: readonly AppTweakMetric[]) {
  const defaults = enabled.filter((metric) =>
    APPTWEAK_DEFAULT_METRICS.some((value) => value === metric),
  );
  return defaults.length ? defaults : enabled.slice(0, 1);
}

export function disabledReason(
  owner: boolean,
  state: AppTweakConnectionState | undefined,
  budget: AppTweakBudgetSettings | undefined,
  metrics: readonly AppTweakMetric[],
  hasTargets: boolean,
) {
  if (!owner) return "owner";
  if (!state) return "loading";
  if (!state.available) return "unavailable";
  if (state.connection?.status !== "active") return "notConnected";
  if (!budget) return "loading";
  if (budget.paidCallsPaused) return "paused";
  if (!metrics.length) return "capabilityOff";
  if (!hasTargets) return "noTargets";
}

export function confirmation(
  estimate: AppTweakFetchEstimateResponse | undefined,
  forceConfirmed: boolean,
  now: number,
): AppTweakFetchRequest | undefined {
  if (
    estimate?.status !== "ready" ||
    !(Date.parse(estimate.expiresAt) > now) ||
    (estimate.forceRefresh && !forceConfirmed)
  )
    return;
  return {
    estimateId: estimate.estimateId,
    confirmCredits: true,
    confirmedCredits: estimate.estimatedCredits,
    ...(estimate.forceRefresh ? { confirmForceRefresh: true } : {}),
  };
}

export function marketsFor(store: Store, country: string): AppTweakMarket[] {
  const primary = storefrontLanguage(country);
  const languages = new Set(
    primary ? [primary, ...marketLanguages(country)] : marketLanguages(country),
  );
  return [...languages].flatMap<AppTweakMarket>((language) =>
    store === "APP_STORE"
      ? [
          { store, country, language, device: "iphone" },
          { store, country, language, device: "ipad" },
        ]
      : [{ store, country, language, device: "android" }],
  );
}

export function errorKey(error: unknown) {
  const code =
    error instanceof ApiError ? error.envelope.appTweak?.code : undefined;
  return code && Object.hasOwn(APPTWEAK_ERROR_STATUS, code)
    ? code
    : "requestError";
}

export function isCredits(value: string): value is AppTweakCredits {
  return /^\d+(?:\.\d{1,6})?$/.test(value);
}
