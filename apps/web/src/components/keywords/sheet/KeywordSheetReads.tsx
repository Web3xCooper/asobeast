"use client";

import { useTranslations } from "next-intl";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import {
  listsNoApps,
  SERP_DEPTH,
  type SerpSnapshot,
  type Store,
  type TrackedKeywordItem,
} from "@asobeast/shared";
import { BreakdownAppCard } from "@/components/competitors/BreakdownAppCard";
import {
  failedRead,
  InlineQueryError,
} from "@/components/layout/InlineQueryError";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDay } from "@/lib/format";
import {
  appDetailOptions,
  keywordBreakdownOptions,
  serpOptions,
} from "@/lib/queries";
import { SerpList } from "../serp/SerpList";
import type { SerpViewer } from "../serp/serp-csv";
import { isCaptured, type CapturedSerp } from "../serp/SerpSheet";
import {
  SerpNeverChecked,
  SerpNewerNoApps,
  SerpNoApps,
  SerpSkeleton,
} from "../serp/SerpStates";
import { SerpSummary } from "../serp/SerpSummary";
import { serpSummary } from "../serp/serp-summary";
import { SheetSection } from "@/components/layout/SheetSection";

function CapturedResults({
  snapshot,
  viewer,
  keyword,
  onOpenAll,
}: {
  snapshot: CapturedSerp;
  viewer: SerpViewer;
  keyword: TrackedKeywordItem;
  onOpenAll: () => void;
}) {
  const translateStoreAnalysis = useTranslations("storeAnalysis");
  const translate = useTranslations("keywords.research");
  const comparedTo = snapshot.comparedTo ?? null;
  const topTen = snapshot.entries.filter(
    (entry) => entry.position <= SERP_DEPTH,
  );
  const facts = serpSummary(snapshot, viewer, keyword);
  return (
    <>
      <div className="-mx-4 flex flex-col">
        {snapshot.entries.length === 0 ? (
          <SerpNoApps date={snapshot.date} />
        ) : (
          <>
            {facts.newerNoApps ? (
              <SerpNewerNoApps
                checkedOn={facts.newerNoApps}
                shownOn={snapshot.date}
              />
            ) : null}
            <SerpSummary
              facts={facts}
              comparedTo={comparedTo}
              store={viewer.store}
            />
            {topTen.length > 0 ? (
              <SerpList
                heading={translateStoreAnalysis("rankings.figureTop10")}
                entries={topTen}
                viewer={viewer}
                comparedTo={comparedTo}
              />
            ) : null}
          </>
        )}
      </div>
      <div>
        <Button
          variant="outline"
          size="sm"
          data-serp-keyword={keyword.keywordId}
          onClick={onOpenAll}
        >
          {translate("allResultsAndEarlierDays")}
        </Button>
      </div>
    </>
  );
}

export function KeywordSheetResults({
  appId,
  store,
  keyword,
  onOpenAll,
}: {
  appId: string;
  store: Store;
  keyword: TrackedKeywordItem;
  onOpenAll: () => void;
}) {
  const translate = useTranslations("keywords.research");
  const serp = useQuery(serpOptions(keyword.keywordId, null));
  const { data: app } = useQuery(appDetailOptions(appId));
  const viewer: SerpViewer = { appId, storeAppId: app?.storeAppId, store };
  const snapshot = serp.data;
  const captured = isCaptured(snapshot) ? snapshot : null;

  return (
    <SheetSection
      title={translate("searchResults")}
      aside={captured ? `Captured ${formatDay(captured.date)}` : undefined}
    >
      <ResultsBody
        read={serp}
        captured={captured}
        viewer={viewer}
        keyword={keyword}
        onOpenAll={onOpenAll}
      />
    </SheetSection>
  );
}

function ResultsBody({
  read,
  captured,
  viewer,
  keyword,
  onOpenAll,
}: {
  read: UseQueryResult<SerpSnapshot>;
  captured: CapturedSerp | null;
  viewer: SerpViewer;
  keyword: TrackedKeywordItem;
  onOpenAll: () => void;
}) {
  const translateKeywords = useTranslations("keywords");
  const translate = useTranslations("keywords.research");
  if (failedRead(read)) {
    return (
      <InlineQueryError
        message={translateKeywords("theSearchResultsCouldNotBe")}
        read={read}
      />
    );
  }
  if (!read.data) {
    return (
      <div role="status" className="-mx-4">
        <span className="sr-only">{translate("loadingSearchResults")}</span>
        <SerpSkeleton store={viewer.store} />
      </div>
    );
  }
  if (!captured) {
    return (
      <div className="-mx-4">
        {listsNoApps(keyword.latestResultCount) ? (
          <SerpNoApps />
        ) : (
          <SerpNeverChecked />
        )}
      </div>
    );
  }
  return (
    <CapturedResults
      snapshot={captured}
      viewer={viewer}
      keyword={keyword}
      onOpenAll={onOpenAll}
    />
  );
}

export function KeywordSheetListing({
  appId,
  keywordId,
}: {
  appId: string;
  keywordId: string;
}) {
  const translateKeywords = useTranslations("keywords");
  const translate = useTranslations("keywords.research");
  const read = useQuery(keywordBreakdownOptions(appId, keywordId));
  const own = read.data?.apps.find((app) => app.isYou);
  if (read.data && !own) return null;

  return (
    <SheetSection title={translate("inYourListing")}>
      {failedRead(read) ? (
        <InlineQueryError
          message={translateKeywords("yourListingFieldsCouldNotBe")}
          read={read}
        />
      ) : null}
      {!read.data && !failedRead(read) ? (
        <Skeleton className="h-40 w-full rounded-lg" />
      ) : null}
      {read.data && own ? (
        <ul className="flex flex-col">
          <BreakdownAppCard appId={appId} app={own} breakdown={read.data} />
        </ul>
      ) : null}
    </SheetSection>
  );
}
