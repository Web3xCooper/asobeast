import type {
  AppTweakFetchMode,
  AppTweakFetchTarget,
  AppTweakMarket,
  AppTweakMetric,
} from "@asobeast/shared";
import type { RefreshScope } from "./RefreshButton";

type TargetSelection = {
  mode: AppTweakFetchMode;
  choices: Record<string, string[]>;
  metrics: readonly AppTweakMetric[];
  market: AppTweakMarket | undefined;
};

export const suggestionsOnly = (metrics: readonly AppTweakMetric[]) =>
  metrics.length === 1 && metrics[0] === "suggested_keywords";

export function refreshTargets(
  scopes: readonly RefreshScope[],
  { market, mode, choices, metrics }: TargetSelection,
): AppTweakFetchTarget[] {
  if (!market || !metrics.length) return [];
  return scopes.flatMap((scope) => {
    if (suggestionsOnly(metrics)) {
      return mode !== "selected" || Object.hasOwn(choices, scope.appId)
        ? [{ appId: scope.appId, market }]
        : [];
    }
    const selected =
      mode === "selected"
        ? (choices[scope.appId] ?? []).filter((keyword) =>
            scope.keywords.includes(keyword),
          )
        : scope.keywords;
    if (!selected.length) return [];
    return [
      {
        appId: scope.appId,
        market,
        ...(mode === "selected" || mode === "verify" || scope.narrowed
          ? { keywords: [...selected] }
          : {}),
      },
    ];
  });
}
