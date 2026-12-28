"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { formatCheckedPosition } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import { CHART_NOTICE } from "./ChartStates";
import { CHART_HEIGHT } from "./theme";
import { formatCountry, formatDay } from "@/lib/format";
import { cn } from "@/lib/utils";
import { lastCheckedIndex, NOT_CHECKED, type RankingChartData } from "./pivot";

function Frame({
  title,
  body,
  action,
  children,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn(CHART_NOTICE, "gap-2", CHART_HEIGHT.hero)}>
      <p className="max-w-prose text-body font-medium">{title}</p>
      <p className="max-w-prose text-body text-muted-foreground">{body}</p>
      {children}
      {action}
    </div>
  );
}

export function NoKeywordsTracked({ id }: { id: string }) {
  const workspaceText = useTranslations("workspace");
  return (
    <Frame
      title={workspaceText("rankingStatesNoKeywordsTrackedYet")}
      body={workspaceText("rankingStatesRankingHistoryIsDrawnFromThe")}
      action={
        <Button asChild size="sm" className="print:hidden">
          <Link href={`/apps/${id}/keywords`}>
            {workspaceText("rankingStatesGoToKeywords")}
          </Link>
        </Button>
      }
    />
  );
}

export function NoKeywordsInMarket({
  id,
  country,
  action,
}: {
  id: string;
  country: string;
  action?: React.ReactNode;
}) {
  const workspaceText = useTranslations("workspace");
  return (
    <Frame
      title={workspaceText("rankingStatesNoKeywordsTrackedInCountryYet", {
        country: formatCountry(country),
      })}
      body={workspaceText("rankingStatesTrackKeywordsForThisMarketTo")}
      action={
        action === undefined ? (
          <Button asChild size="sm" className="print:hidden">
            <Link href={`/apps/${id}/keywords?country=${country}`}>
              {workspaceText("rankingStatesGoToKeywords")}
            </Link>
          </Button>
        ) : (
          action
        )
      }
    />
  );
}

const FIRST_CHECK =
  "The daily pipeline checks each tracked keyword and the first points appear within 24 hours of import.";

export function NoPositionsYet() {
  const workspaceText = useTranslations("workspace");
  return (
    <Frame
      title={workspaceText("rankingStatesNoPositionsCapturedYet")}
      body={FIRST_CHECK}
    />
  );
}

export function NoChecksYet() {
  const workspaceText = useTranslations("workspace");
  return (
    <Frame
      title={workspaceText("rankingStatesNoChecksYet")}
      body={FIRST_CHECK}
    />
  );
}

export function NoCheckUntil({ day }: { day: string }) {
  const workspaceText = useTranslations("workspace");
  return (
    <Frame
      title={workspaceText("rankingStatesNoCheckOnOrBeforeDay", {
        day: formatDay(day),
      })}
      body={workspaceText("rankingStatesChooseALaterDayToCompare")}
    />
  );
}

export function NoDataInRange({ onWiden }: { onWiden?: () => void }) {
  const workspaceText = useTranslations("workspace");
  return (
    <Frame
      title={workspaceText("rankingStatesNothingCapturedInThisRange")}
      body={workspaceText("rankingStatesTheseKeywordsHaveHistoryOutsideThe")}
      action={
        onWiden ? (
          <Button
            size="sm"
            variant="outline"
            className="print:hidden"
            onClick={onWiden}
          >
            {workspaceText("rankingStatesWidenToDays")}
          </Button>
        ) : null
      }
    />
  );
}

export function InsufficientHistory({ data }: { data: RankingChartData }) {
  const workspaceText = useTranslations("workspace");
  const lastIndex = lastCheckedIndex(data);
  const row = data.rows[lastIndex];
  const depths = data.depths[lastIndex];
  const counts = data.resultCounts[lastIndex];

  return (
    <Frame
      title={workspaceText("rankingStatesNotEnoughHistoryForATrend")}
      body={workspaceText("rankingStatesALineNeedsAtLeastFour")}
    >
      <dl className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
        {data.keywordIds.map((keywordId) => {
          const value = row?.[keywordId];
          return (
            <div key={keywordId} className="flex flex-col items-center">
              <dt className="max-w-40 truncate text-caption text-muted-foreground">
                {data.seriesLabels[keywordId] ?? keywordId}
              </dt>
              <dd className="numeric text-title">
                {formatCheckedPosition(
                  typeof value === "number" ? value : null,
                  depths?.[keywordId] ?? null,
                  counts?.[keywordId] ?? null,
                ) ?? NOT_CHECKED}
              </dd>
            </div>
          );
        })}
      </dl>
    </Frame>
  );
}
