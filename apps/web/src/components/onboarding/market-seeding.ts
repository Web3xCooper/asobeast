import type { MarketSeedResult, MarketSuggestion } from "@asobeast/shared";
import { englishSetup, type SetupTranslate } from "./setup-translate";

export type SeedOutcome =
  | { kind: "seeded"; seeded: number; skipped: number }
  | { kind: "unavailable" }
  | { kind: "failed"; message: string };

export interface SeedPlan {
  select: string[];
  seed: string[];
}

export const defaultSeedChoice = (suggestion: MarketSuggestion): boolean =>
  suggestion.role === "default";

export const seedChosen = (
  suggestion: MarketSuggestion,
  choices: ReadonlyMap<string, boolean>,
): boolean => choices.get(suggestion.country) ?? defaultSeedChoice(suggestion);

export function withoutOutcomes(
  outcomes: Readonly<Record<string, SeedOutcome>>,
  markets: readonly string[],
): Record<string, SeedOutcome> {
  return Object.fromEntries(
    Object.entries(outcomes).filter(([market]) => !markets.includes(market)),
  );
}

export function seedButtonLabel(
  markets: number,
  seeds: number,
  t: SetupTranslate = englishSetup,
): string {
  if (markets === 0) return t("addCountriesButton");
  return seeds === 0
    ? t("addCountriesCount", { count: markets })
    : t("addCountriesSeed", { count: markets, seeds });
}

export function seedPlan(
  ticked: readonly string[],
  seeding: ReadonlySet<string>,
): SeedPlan {
  return {
    select: [...ticked],
    seed: ticked.filter((market) => seeding.has(market)),
  };
}

export function outcomeOf(result: MarketSeedResult): SeedOutcome {
  return result.status === "unavailable"
    ? { kind: "unavailable" }
    : { kind: "seeded", seeded: result.seeded, skipped: result.skipped };
}

export function outcomeText(
  outcome: SeedOutcome,
  t: SetupTranslate = englishSetup,
): string {
  if (outcome.kind === "failed") return outcome.message;
  if (outcome.kind === "unavailable") return t("seedUnavailable");
  if (outcome.skipped > 0) {
    return outcome.seeded > 0
      ? t("seededKeywordsSkipped", {
          count: outcome.seeded,
          skipped: outcome.skipped,
        })
      : t("seededNoneSkipped", { skipped: outcome.skipped });
  }
  return outcome.seeded > 0
    ? t("seededKeywords", { count: outcome.seeded })
    : t("seededNone");
}

export function seedStatusText(
  seeding: boolean,
  outcome: SeedOutcome | undefined,
  t: SetupTranslate = englishSetup,
): string | null {
  if (outcome) return outcomeText(outcome, t);
  return seeding ? t("seedingMarket") : null;
}
