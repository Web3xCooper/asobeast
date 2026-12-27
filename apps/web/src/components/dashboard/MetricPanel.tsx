"use client";

import { useLocale, useTranslations } from "next-intl";
import { Suspense, useDeferredValue, type ReactNode } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useQueryStates } from "nuqs";
import { X } from "lucide-react";
import type {
  ActionActivity,
  PortfolioHistoryDays,
  PortfolioHistoryScope,
} from "@asobeast/shared";
import { activeDays, activityRows } from "@/components/actions/activity-chart";
import { newestMissed, NoDailyRunNote } from "@/components/charts/daily-runs";
import { ACTION_COLORS, MOVEMENT_COLORS } from "@/components/charts/theme";
import { useMissedDays } from "@/components/charts/use-missed-days";
import { Button } from "@/components/ui/button";
import { formatNumber, storeLabel } from "@/lib/format";
import { presetToRange } from "@/lib/ranges";
import {
  actionActivityOptions,
  portfolioHistoryOptions,
  portfolioOptions,
  runStatusOptions,
} from "@/lib/queries";
import {
  dashboardBreakdownParsers,
  type DashboardMetric,
} from "@/lib/search-params";
import {
  DivergingBars,
  DivergingKey,
  type DivergingNotes,
  type DivergingSubject,
} from "@/components/charts/DivergingBars";
import {
  type DailyPair,
  type DivergingTrend,
  divergingTrend,
} from "@/components/charts/diverging-trend";
import { appLabel, scopeId } from "./breakdown";
import { DayNotes, markedDays, type NotedMetric } from "./DayNotes";
import { historyTrend, movementPairs, unfinishedSince } from "./history-trend";
import { BandsLegend, PortfolioBandsChart } from "./PortfolioBandsChart";
import {
  PortfolioTrendChart,
  TrendLegend,
  type DayNoter,
  type TrendSubject,
} from "./PortfolioTrendChart";
import { focusScopeSurvivor } from "./scope-focus";
import { MetricPanelSkeleton } from "./skeletons";
import { useDashboardRange, useDashboardScope } from "./use-range-history";

type HistoryMetric = Exclude<DashboardMetric, "actions">;

function Frame({
  title,
  scoped,
  legend,
  note,
  children,
}: {
  title: string;
  scoped: ReactNode;
  legend?: ReactNode;
  note?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <p className="text-label font-medium text-muted-foreground">
            {title}
          </p>
          {scoped}
        </div>
        {legend}
      </div>
      {children}
      {note ? (
        <p className="text-caption text-faint-foreground">{note}</p>
      ) : null}
    </div>
  );
}

const actionPairs = (activity: ActionActivity): DailyPair[] =>
  activityRows(activity).map((row) => ({
    date: row.date,
    up: row.opened,
    down: row.closedByYou + row.resolved,
  }));

function useScopeName(scope: PortfolioHistoryScope): string | null {
  const translate = useTranslations("dashboard.portfolio");
  const { data: portfolio } = useSuspenseQuery(portfolioOptions);
  if (scope.store) return storeLabel(scope.store);
  const app = portfolio.apps.find((each) => each.id === scope.appId);
  return app ? appLabel(app, portfolio.apps, translate("untitledApp")) : null;
}

function ScopeChip({ scope }: { scope: PortfolioHistoryScope }) {
  const translate = useTranslations("dashboard.portfolio");
  const [, setBreakdown] = useQueryStates(dashboardBreakdownParsers);
  const name = useScopeName(scope);
  const id = scopeId(scope);
  if (name === null || id === null) return null;
  return (
    <Button
      variant="outline"
      size="xs"
      aria-label={translate("showEveryApp", { name })}
      onClick={() => {
        focusScopeSurvivor(id);
        void setBreakdown({ scope: null });
      }}
    >
      <span>{name}</span>
      <X aria-hidden data-icon="inline-end" />
    </Button>
  );
}

function DivergingPanel({
  trend,
  subject,
  scope,
  note,
  notes,
}: {
  trend: DivergingTrend;
  subject: DivergingSubject;
  scope: PortfolioHistoryScope;
  note?: string;
  notes?: DivergingNotes;
}) {
  return (
    <Frame
      title={subject.region}
      scoped={<ScopeChip scope={scope} />}
      legend={<DivergingKey trend={trend} subject={subject} />}
      note={note}
    >
      <DivergingBars trend={trend} subject={subject} notes={notes} />
    </Frame>
  );
}

function HistoryPanel({
  metric,
  days,
  scope,
}: {
  metric: HistoryMetric;
  days: PortfolioHistoryDays;
  scope: PortfolioHistoryScope;
}) {
  const translate = useTranslations("dashboard.portfolio");
  const locale = useLocale();
  const dayCount = formatNumber(days, locale);
  const { data: history } = useSuspenseQuery(
    portfolioHistoryOptions(days, scope),
  );
  const { data: portfolio } = useSuspenseQuery(portfolioOptions);
  const { data: run } = useSuspenseQuery(runStatusOptions);
  const missed = useMissedDays(presetToRange(`${days}d`));
  const through = newestMissed(missed);
  const noted = (shown: NotedMetric): DayNoter =>
    function notesOf(date) {
      return (
        <>
          <DayNotes
            history={history}
            apps={portfolio.apps}
            metric={shown}
            date={date}
          />
          <NoDailyRunNote day={date} missed={missed} />
        </>
      );
    };
  const named = useScopeName(scope);
  const global = named === null;
  const chip = <ScopeChip scope={scope} />;

  if (metric === "moved") {
    const movement: DivergingSubject = {
      region: translate("movementRegion"),
      waiting: translate("movementWaiting"),
      up: { label: translate("climbed"), color: MOVEMENT_COLORS.climbed },
      down: { label: translate("fell"), color: MOVEMENT_COLORS.fell },
      keyLabel: translate("chartBars"),
      emptyTitle: translate("nothingRecorded"),
      insufficientTitle: translate("notEnoughHistory"),
      accessibilityLabel: translate("movementChartLabel", {
        days: dayCount,
      }),
      locale,
    };
    return (
      <DivergingPanel
        trend={divergingTrend(movementPairs(history), days, undefined, through)}
        subject={movement}
        scope={scope}
        note={translate("movementNote")}
        notes={noted("moved")}
      />
    );
  }

  if (metric === "top10" && history.bands) {
    const markers = markedDays(history, history.bands);
    return (
      <Frame
        title={
          global
            ? translate("keywordsByRankEvery")
            : translate("keywordsByRank")
        }
        scoped={chip}
        legend={
          <BandsLegend points={history.bands} marked={markers.length > 0} />
        }
      >
        <PortfolioBandsChart
          points={history.bands}
          label={translate(
            global ? "rankBandsChartEvery" : "rankBandsChartScoped",
            { days: dayCount, name: named ?? "" },
          )}
          markers={markers}
          notes={noted("top10")}
        />
      </Frame>
    );
  }

  const topTen = metric === "top10";
  const subject: TrendSubject = topTen
    ? {
        label: translate("topTenLabel"),
        region: translate("topTenRegion"),
        counted: true,
        labelSoFar: translate("topTenSoFar"),
        pendingNote: translate("todayChecksRunning"),
        uncheckedNote: translate("notChecked"),
        accessibilityLabel: translate(
          global ? "topTenChartEvery" : "topTenChartScoped",
          { days: dayCount, name: named ?? "" },
        ),
        locale,
      }
    : {
        label: translate("visibility"),
        region: translate("visibility"),
        counted: false,
        labelSoFar: translate("visibilitySoFar"),
        pendingNote: translate("todayChecksRunning"),
        uncheckedNote: translate("notChecked"),
        accessibilityLabel: translate(
          global ? "visibilityChartEvery" : "visibilityChartScoped",
          { days: dayCount, name: named ?? "" },
        ),
        locale,
      };
  const trend = historyTrend(history, metric, unfinishedSince(run), through);
  const shown = markedDays(history, trend.rows);
  return (
    <Frame
      title={
        global
          ? translate(topTen ? "topTenRegionEvery" : "visibilityRegionEvery")
          : subject.region
      }
      scoped={chip}
      legend={<TrendLegend trend={trend} marked={shown.length > 0} />}
    >
      <PortfolioTrendChart
        trend={trend}
        subject={subject}
        markers={shown}
        notes={noted(metric)}
      />
    </Frame>
  );
}

function ActionsPanel({
  days,
  scope,
}: {
  days: PortfolioHistoryDays;
  scope: PortfolioHistoryScope;
}) {
  const translate = useTranslations("dashboard.portfolio");
  const locale = useLocale();
  const { data: activity } = useSuspenseQuery(
    actionActivityOptions({ days, ...scope }),
  );
  const subject: DivergingSubject = {
    region: translate("actionsRegion"),
    waiting: translate("actionsWaiting"),
    up: { label: translate("opened"), color: ACTION_COLORS.opened },
    down: { label: translate("closed"), color: ACTION_COLORS.closed },
    keyLabel: translate("chartBars"),
    emptyTitle: translate("nothingRecorded"),
    insufficientTitle: translate("notEnoughHistory"),
    accessibilityLabel: translate("actionsChartLabel", {
      days: formatNumber(days, locale),
    }),
    locale,
  };
  return (
    <DivergingPanel
      trend={divergingTrend(actionPairs(activity), days, activeDays(activity))}
      subject={subject}
      scope={scope}
    />
  );
}

export function MetricPanel({ metric }: { metric: DashboardMetric }) {
  const range = useDashboardRange();
  const scoped = useDashboardScope();
  const shown = useDeferredValue(metric);
  const { days } = range;
  const waiting = shown !== metric || range.waiting || scoped.waiting;

  return (
    <div
      aria-busy={waiting || undefined}
      className="relative z-1 min-w-0 px-4 pt-3 pb-4"
    >
      <Suspense fallback={<MetricPanelSkeleton />}>
        {shown === "actions" ? (
          <ActionsPanel days={days} scope={scoped.scope} />
        ) : (
          <HistoryPanel metric={shown} days={days} scope={scoped.scope} />
        )}
      </Suspense>
    </div>
  );
}
