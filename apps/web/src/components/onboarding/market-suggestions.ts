import {
  APP_STORE_LOCALIZATION_IDS,
  localizationLanguage,
  MARKET_SEED_LIMIT,
  type AppStoreLocalization,
  type MarketSuggestion,
  type MarketSuggestionsResult,
  type Store,
} from "@asobeast/shared";
import { SIMPLIFIED_CHINESE_LOCALE } from "@asobeast/shared";
import { CHINESE_LANGUAGE_NAMES } from "@/lib/language-names-zh";
import { englishSetup, type SetupTranslate } from "./setup-translate";
import { LANGUAGE_NAMES } from "@/lib/language-names";
import { localizationName } from "@/lib/localizations";

export const MARKET_COST_GUIDE =
  "https://docs.asobeast.com/concepts/countries#what-does-a-market-cost";

const ENGLISH = "en";

export interface SuggestionGroup {
  localization: AppStoreLocalization;
  name: string;
  markets: MarketSuggestion[];
}

function localizedMarketLanguage(tag: string, locale?: string): string {
  return locale === SIMPLIFIED_CHINESE_LOCALE
    ? (CHINESE_LANGUAGE_NAMES[tag] ?? localizationName(tag))
    : localizationName(tag);
}

export function groupSuggestions(
  result: MarketSuggestionsResult,
  locale?: string,
): SuggestionGroup[] {
  const groups = new Map<AppStoreLocalization, MarketSuggestion[]>();
  for (const suggestion of result.suggestions) {
    groups.set(suggestion.localization, [
      ...(groups.get(suggestion.localization) ?? []),
      suggestion,
    ]);
  }
  return [...groups].map(([localization, markets]) => ({
    localization,
    name: localizedMarketLanguage(localization, locale),
    markets,
  }));
}

const languageName = (language: string, locale?: string): string => {
  const localization = APP_STORE_LOCALIZATION_IDS.find(
    (tag) => localizationLanguage(tag) === language,
  );
  if (locale === SIMPLIFIED_CHINESE_LOCALE) {
    const translated =
      CHINESE_LANGUAGE_NAMES[language] ??
      (localization ? CHINESE_LANGUAGE_NAMES[localization] : undefined);
    if (translated) return translated.replace(/（.*）$/, "");
  }
  return localization
    ? localizationName(localization).replace(/ \(.*\)$/, "")
    : (LANGUAGE_NAMES[language] ?? language.toUpperCase());
};

export function languageNames(
  result: MarketSuggestionsResult,
  locale?: string,
): string[] {
  const english = result.languages.filter((language) => language === ENGLISH);
  const others = result.languages.filter((language) => language !== ENGLISH);
  return [...english, ...others].map((language) =>
    languageName(language, locale),
  );
}

export function marketCostSummary(
  store: Store,
  t: SetupTranslate = englishSetup,
): string {
  return store === "APP_STORE"
    ? t("marketCostAppStore", { limit: MARKET_SEED_LIMIT })
    : t("marketCostGooglePlay");
}

export function marketCostText(
  { dailyRequests }: MarketSuggestion,
  t: SetupTranslate = englishSetup,
): string {
  return t("marketCost", {
    count: dailyRequests.listing,
    perKeyword: dailyRequests.perKeyword,
  });
}
