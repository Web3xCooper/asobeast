import type {
  CompetitorSuggestion,
  CompetitorSuggestions,
  SimilarLookupState,
  Store,
} from "@asobeast/shared";
import { englishSetup, type SetupTranslate } from "./setup-translate";

export function discoveredRows(
  suggestions: CompetitorSuggestions | undefined,
): CompetitorSuggestion[] {
  return suggestions?.items ?? [];
}

export function suggestionMeta(
  row: CompetitorSuggestion,
  store: Store,
  t: SetupTranslate = englishSetup,
): string {
  if (row.source === "similar") {
    return t(store === "APP_STORE" ? "similarAppStore" : "similarGooglePlay");
  }
  return t("suggestionAppearances", {
    count: row.appearances ?? 0,
    position: row.bestPosition ?? "—",
  });
}

export function addButtonLabel(
  count: number,
  t: SetupTranslate = englishSetup,
): string {
  return count === 0 ? t("addSelected") : t("addSelectedCount", { count });
}

export function discoveredEmptyText(
  collecting: boolean,
  similar: SimilarLookupState,
  t: SetupTranslate = englishSetup,
): string {
  if (collecting) return t("discoveringCompetitors");
  return similar === "unavailable"
    ? t("similarUnavailable")
    : t("noSuggestions");
}
