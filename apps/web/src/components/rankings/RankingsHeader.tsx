"use client";

import { useTranslations } from "next-intl";

import { Suspense } from "react";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useQueryState } from "nuqs";
import { utcDayOf } from "@asobeast/shared";
import { PrintReportButton } from "@/components/app-detail/PrintReportButton";
import { marketChoices } from "@/components/keywords/market-choices";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCountry, formatNumber } from "@/lib/format";
import { keywordMoves, movesSentence } from "@/lib/keyword-day-change";
import {
  keywordCountriesOptions,
  keywordsOptions,
  serpMoversOptions,
} from "@/lib/queries";
import { countryParser, moverDaysParser } from "@/lib/search-params";

const ALL_MARKETS = "all";

const COUNT = "numeric text-faint-foreground";

const FIGURE = "numeric font-medium text-foreground";

function MarketSelect({ id }: { id: string }) {
  const workspaceText = useTranslations("workspace");
  const translate = useTranslations("storeAnalysis.rankings");
  const [country, setCountry] = useQueryState("country", countryParser);
  const { data: markets } = useQuery(keywordCountriesOptions(id));
  const choices = country
    ? marketChoices(markets ?? [], country)
    : (markets ?? []).map((entry) => ({
        country: entry.country,
        count: entry.keywordCount,
      }));
  const total = (markets ?? []).reduce(
    (sum, entry) => sum + entry.keywordCount,
    0,
  );
  const current = choices.find((choice) => choice.country === country);

  return (
    <Select
      value={country || ALL_MARKETS}
      onValueChange={(next) =>
        void setCountry(next === ALL_MARKETS ? null : next)
      }
    >
      <SelectTrigger
        aria-label={translate("reportMarkets")}
        className="print:hidden"
      >
        <SelectValue>
          <span className="font-medium">
            {country
              ? formatCountry(country)
              : workspaceText("rankingsHeaderAllMarkets")}
          </span>
          {markets ? (
            <span className={COUNT}>
              {formatNumber(country ? (current?.count ?? 0) : total)}
            </span>
          ) : null}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_MARKETS}>
          <span>{translate("allMarkets")}</span>
          {markets ? (
            <span className={COUNT}>{formatNumber(total)}</span>
          ) : null}
        </SelectItem>
        {choices.map((choice) => (
          <SelectItem key={choice.country} value={choice.country}>
            <span>{formatCountry(choice.country)}</span>
            <span className={COUNT}>{formatNumber(choice.count)}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function EntrantsSentence({ id }: { id: string }) {
  const workspaceText = useTranslations("workspace");
  const [days] = useQueryState("movers", moverDaysParser);
  const [country] = useQueryState("country", countryParser);
  const { data } = useSuspenseQuery(serpMoversOptions(id, days, country));
  const apps = new Set(
    data.items
      .filter((item) => item.appId !== id)
      .map((item) => item.storeAppId),
  ).size;
  if (apps === 0) return null;
  return (
    <span>
      {workspaceText.rich("rankEntrantsCountPluralOneFigureFormattedcountApp", {
        count: apps,
        formattedCount: formatNumber(apps),
        days: String(days),
        figure: (chunks) => <span className={FIGURE}>{chunks}</span>,
      })}
    </span>
  );
}

function RankingsLede({ id }: { id: string }) {
  const workspaceText = useTranslations("workspace");
  const [country] = useQueryState("country", countryParser);
  const { data: tracked, dataUpdatedAt } = useSuspenseQuery(
    keywordsOptions(id),
  );
  const scoped = country
    ? tracked.filter((item) => item.country === country)
    : tracked;
  if (scoped.length === 0) return null;
  const moved = movesSentence(keywordMoves(scoped, utcDayOf(dataUpdatedAt)));

  return (
    <>
      {workspaceText.rich(
        "trackedRankKeywordsScopeSelectMarketCountPluralOne",
        {
          scope: country ? "market" : "all",
          country: country ? formatCountry(country) : "",
          count: scoped.length,
          formattedCount: formatNumber(scoped.length),
          figure: (chunks) => <span className={FIGURE}>{chunks}</span>,
        },
      )}
      {moved === null ? null : <span>{` ${moved}`}</span>}
      <Suspense fallback={null}>
        <EntrantsSentence id={id} />
      </Suspense>
    </>
  );
}

export function RankingsHeader({ id }: { id: string }) {
  const t = useTranslations("navigation");
  return (
    <PageHeader
      title={t("rankings")}
      titleHidden
      controls={
        <>
          <MarketSelect id={id} />
          <span className="ml-auto">
            <PrintReportButton />
          </span>
        </>
      }
      lede={<RankingsLede id={id} />}
    />
  );
}
