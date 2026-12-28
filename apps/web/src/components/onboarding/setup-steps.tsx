"use client";

import {
  useSetupTranslations,
  type SetupTranslate,
} from "@/components/onboarding/setup-translate";

import { useLocale } from "next-intl";
import { Suspense, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import Link from "next/link";
import {
  SETUP_KEYWORD_TARGET,
  type CompetitorItem,
  type MarketSuggestionsResult,
  type Store,
  type TrackedKeywordItem,
} from "@asobeast/shared";
import { CountrySelect } from "@/components/CountrySelect";
import { AddCompetitorForm } from "@/components/competitors/AddCompetitorForm";
import { FOOTER_LINK } from "@/components/layout/panel-classes";
import { COUNTRY_OPTIONS, marketError } from "@/lib/countries";
import { formatCountryForLocale, formatList } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { DiscoveredApps } from "./DiscoveredApps";
import { KeywordPicker } from "./KeywordPicker";
import { FirstDiscoveries } from "./FirstDiscoveries";
import {
  SelectedCountries,
  type MarketKeywordCount,
} from "./SelectedCountries";
import { activeKeywordCount, keywordsStepDescription } from "./setup-progress";
import { SetupAppTweak } from "./SetupAppTweak";
import { StepPanel, type StepProps } from "./StepPanel";
import { MarketCostTip, SuggestedMarkets } from "./SuggestedMarkets";

const COUNT_LINE = "numeric text-caption text-muted-foreground";

function competitorsLine(
  competitors: CompetitorItem[] | null,
  error: boolean,
  translate: SetupTranslate,
  locale: string,
): string {
  if (error) return translate("competitorCountUnavailable");
  if (competitors === null) return translate("loadingCompetitors");
  if (competitors.length === 0) return translate("noCompetitors");
  const names = competitors.map(
    (competitor) =>
      competitor.name ??
      competitor.latestSnapshot?.title ??
      translate("unnamedApp"),
  );
  return translate("competitorsTracked", {
    count: competitors.length,
    names: formatList(names, locale),
  });
}

export function CompetitorsStep({
  appId,
  competitors,
  error,
  collecting,
  ...step
}: StepProps & {
  appId: string;
  competitors: CompetitorItem[] | null;
  error: boolean;
  collecting: boolean;
}) {
  const translate = useSetupTranslations();
  const locale = useLocale();
  return (
    <StepPanel
      step="competitors"
      description={translate(
        "trackAtLeastOneAppYouCompeteWithSoEveryKeywordSearchComparesYouAgainstItTwoOrThreeIsTypical",
      )}
      footer={
        <>
          <span>
            {translate("aNewCompetitorGetsPositionsOnTheNextKeywordCheck")}
          </span>
          <Link href={`/apps/${appId}/competitors`} className={FOOTER_LINK}>
            {translate("manageCompetitors")}
          </Link>
        </>
      }
      {...step}
    >
      <SetupAppTweak appId={appId} step="competitors" />
      <Suspense fallback={<Skeleton className="h-9 w-full" />}>
        <AddCompetitorForm
          id={appId}
          submitVariant="outline"
          showDisabledReason
        />
      </Suspense>
      <p className={COUNT_LINE}>
        {competitorsLine(competitors, error, translate, locale)}
      </p>
      <DiscoveredApps appId={appId} collecting={collecting} />
    </StepPanel>
  );
}

function homeKeywordsLine(
  tracked: TrackedKeywordItem[] | null,
  error: boolean,
  homeMarket: string,
  translate: SetupTranslate,
): string {
  if (error) return translate("keywordsUnavailable");
  if (tracked === null) return translate("loadingKeywords");
  const active = activeKeywordCount(tracked);
  return active > SETUP_KEYWORD_TARGET
    ? translate("keywordsTracked", { count: active, market: homeMarket })
    : translate("keywordsTrackedTarget", {
        count: active,
        target: SETUP_KEYWORD_TARGET,
        market: homeMarket,
      });
}

export function KeywordsStep({
  appId,
  store,
  homeMarket,
  tracked,
  error,
  ...step
}: StepProps & {
  appId: string;
  store: Store;
  homeMarket: string;
  tracked: TrackedKeywordItem[] | null;
  error: boolean;
}) {
  const translate = useSetupTranslations();
  const locale = useLocale();
  return (
    <StepPanel
      step="keywords"
      description={keywordsStepDescription(store, translate)}
      footer={
        <>
          <span>{translate("aTrackedKeywordIsCheckedOnEveryDailyRun")}</span>
          <Link
            href={`/apps/${appId}/keywords?country=${homeMarket}`}
            className={FOOTER_LINK}
          >
            {translate("reviewKeywords")}
          </Link>
        </>
      }
      {...step}
    >
      <SetupAppTweak
        appId={appId}
        step="keywords"
        store={store}
        country={homeMarket}
        tracked={tracked ?? undefined}
      />
      <p className={COUNT_LINE}>
        {homeKeywordsLine(
          tracked,
          error,
          formatCountryForLocale(homeMarket, locale),
          translate,
        )}
      </p>
      <FirstDiscoveries id={appId} country={homeMarket} />
      {tracked ? (
        <KeywordPicker appId={appId} country={homeMarket} tracked={tracked} />
      ) : null}
    </StepPanel>
  );
}

const nextCountry = (markets: readonly string[]): string =>
  COUNTRY_OPTIONS.find((code) => !markets.includes(code)) ?? "";

export function CountriesStep({
  appId,
  store,
  homeMarket,
  counts,
  suggestions,
  onSelect,
  ...step
}: StepProps & {
  appId: string;
  store: Store;
  homeMarket: string;
  counts: MarketKeywordCount[];
  suggestions: MarketSuggestionsResult | null;
  onSelect: (market: string, selected: boolean) => void;
}) {
  const translate = useSetupTranslations();
  const markets = counts.map((count) => count.market);
  const suggested =
    suggestions !== null && suggestions.suggestions.length > 0
      ? suggestions
      : null;
  const [picked, setPicked] = useState(() => nextCountry(markets));
  const value = markets.includes(picked) ? nextCountry(markets) : picked;
  const addable = value !== "" && marketError(store, value) === null;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!addable) return;
    onSelect(value, true);
    setPicked(nextCountry([...markets, value]));
  };

  return (
    <StepPanel
      step="countries"
      description={translate(
        "yourHomeCountryIsSelectedAddTheCountriesYouSellIn",
      )}
      footer={
        <span className="flex items-center gap-1">
          <span>{translate("eachCountryAddsRequestsADayToTheDailyRun")}</span>
          <MarketCostTip store={store} />
        </span>
      }
      {...step}
    >
      <SelectedCountries
        appId={appId}
        homeMarket={homeMarket}
        counts={counts}
        onRemove={(market) => onSelect(market, false)}
      />
      <form onSubmit={submit} className="flex flex-col gap-1">
        <Label htmlFor="setup-country">
          {suggested ? translate("addAnotherCountry") : translate("addCountry")}
        </Label>
        <div className="flex flex-wrap items-start gap-2">
          <CountrySelect
            id="setup-country"
            store={store}
            value={value}
            onChange={setPicked}
            ariaLabel={translate("countryToAdd")}
          />
          <Button type="submit" variant="outline" disabled={!addable}>
            <Plus />
            {translate("add")}
          </Button>
        </div>
        {!addable && (value === "" || value.length < 2) ? (
          <p className="text-caption text-muted-foreground">
            {translate("noCountryToAdd")}
          </p>
        ) : null}
      </form>
      {suggested ? (
        <SuggestedMarkets
          appId={appId}
          result={suggested}
          selected={markets}
          onSelect={onSelect}
        />
      ) : null}
    </StepPanel>
  );
}
