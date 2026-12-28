"use client";

import { KeywordNativeEmpty } from "@/components/apptweak/BusinessRefresh";
import { SavedData } from "@/components/apptweak/SavedData";

import { useTranslations } from "next-intl";
import { Suspense, type ReactNode, type RefObject } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useQueryState } from "nuqs";
import type { Store } from "@asobeast/shared";
import { keywordsOptions } from "@/lib/queries";
import {
  countryParser,
  keywordChartSelectionParser,
  keywordViewParser,
  type KeywordChartSelection,
} from "@/lib/search-params";
import { resolveChartSelection } from "./dynamics-selection";
import { KeywordDynamicsPanel } from "./KeywordDynamicsPanel";
import { MarketSearchReadsCard } from "./MarketSearchReadsCard";
import { KeywordsTable } from "./KeywordsTable";
import { KeywordMapSkeleton, KeywordsTableSkeleton } from "./skeletons";
import { TrackedSummary } from "./TrackedSummary";
import { useEmptiedListFocus } from "./use-keywords-table-focus";

export function TrackedKeywordsTab({
  id,
  homeCountry,
  store,
  keywordFields,
  clearFocus,
  onFindKeywords,
  children,
}: {
  id: string;
  homeCountry: string;
  store: Store;
  keywordFields: boolean;
  clearFocus: RefObject<HTMLButtonElement | null>;
  onFindKeywords?: (leaving: HTMLElement) => void;
  children?: ReactNode;
}) {
  const translateKeywords = useTranslations("keywords");
  const [country] = useQueryState("country", countryParser);
  const [view] = useQueryState("view", keywordViewParser);
  const [selection] = useQueryState("keywords", keywordChartSelectionParser);
  const market = country || homeCountry;

  return (
    <div className="flex flex-col gap-4">
      <h2 className="sr-only">{translateKeywords("trackedKeywords")}</h2>
      <Suspense
        fallback={
          <div className="flex flex-col gap-3">
            {view === "map" ? <KeywordMapSkeleton /> : null}
            <KeywordsTableSkeleton />
          </div>
        }
      >
        <KeywordsMarketScope
          id={id}
          market={market}
          homeCountry={homeCountry}
          store={store}
          keywordFields={keywordFields}
          selection={selection}
          clearFocus={clearFocus}
          onFindKeywords={onFindKeywords}
        />
      </Suspense>
      {children}
      {keywordFields ? (
        <MarketSearchReadsCard
          id={id}
          homeCountry={homeCountry}
          market={market}
        />
      ) : null}
    </div>
  );
}

function KeywordsMarketScope({
  id,
  market,
  homeCountry,
  store,
  keywordFields,
  selection,
  clearFocus,
  onFindKeywords,
}: {
  id: string;
  market: string;
  homeCountry: string;
  store: Store;
  keywordFields: boolean;
  selection: KeywordChartSelection;
  clearFocus: RefObject<HTMLButtonElement | null>;
  onFindKeywords?: (leaving: HTMLElement) => void;
}) {
  const { data: tracked } = useSuspenseQuery(keywordsOptions(id, market));
  const chart = resolveChartSelection(selection, tracked);
  const open = selection.mode === "chart";
  useEmptiedListFocus(tracked.length === 0, clearFocus);
  return (
    <>
      <TrackedSummary id={id} market={market} />
      {tracked.length > 0 ? (
        <KeywordNativeEmpty
          appId={id}
          store={store}
          country={market}
          keywords={tracked}
        />
      ) : null}
      <SavedData key={market} appId={id} country={market} keywords={tracked} />
      {open ? (
        <KeywordDynamicsPanel
          id={id}
          market={market}
          homeCountry={homeCountry}
          chart={chart}
          clearFocus={clearFocus}
        />
      ) : null}
      <KeywordsTable
        id={id}
        store={store}
        country={market}
        homeCountry={homeCountry}
        keywordFields={keywordFields}
        chartedIds={open ? chart.charted : []}
        onFindKeywords={onFindKeywords}
      />
    </>
  );
}
