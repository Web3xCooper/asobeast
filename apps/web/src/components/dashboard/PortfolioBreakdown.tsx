"use client";

import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useQueryStates } from "nuqs";
import { AppIcon } from "@/components/AppIcon";
import {
  FOOTER_LINK,
  LIST_HEAD,
  LIST_ROW,
} from "@/components/layout/panel-classes";
import { TrendChip } from "@/components/ui/delta-chip";
import { Tabs, TabsList, TabsOption } from "@/components/ui/tabs";
import { formatNumber } from "@/lib/format";
import { portfolioInsightsOptions, portfolioOptions } from "@/lib/queries";
import {
  dashboardBreakdownParsers,
  type DashboardMetric,
} from "@/lib/search-params";
import { cn } from "@/lib/utils";
import {
  BREAKDOWN_MORE_ID,
  breakdownBy,
  breakdownRowId,
  breakdownRows,
  hasSeveralStores,
  isBrokenDown,
  leavesWithScope,
  rowLabel,
  rowSize,
  shownRows,
  sortRows,
  type BreakdownRow,
  type BreakdownRowWording,
} from "./breakdown";
import {
  APPS_HEADING_ID,
  BREAKDOWN_HEADER,
  BREAKDOWN_PANEL,
} from "./layout-classes";
import { MovementValue } from "./MovementValue";
import { focusScopeSurvivor, leavingProps } from "./scope-focus";
import { useRangeHistory } from "./use-range-history";

const BAR_REACH_PERCENT = 60;

const COLUMNS = "grid grid-cols-[minmax(0,1fr)_2.5rem_4rem] gap-2 px-2";

const WIDE = "relative col-span-2 justify-self-end";

function Heads({ metric, unit }: { metric: DashboardMetric; unit: string }) {
  const translate = useTranslations("dashboard.portfolio");
  if (metric === "moved") {
    return (
      <span className="col-span-2 text-right">
        {translate("movedHeader", { unit })}
      </span>
    );
  }
  if (metric === "actions") {
    return (
      <span className="col-span-2 text-right">{translate("openActions")}</span>
    );
  }
  return (
    <>
      <span className="text-right">{translate("now")}</span>
      <span className="text-right">{unit}</span>
    </>
  );
}

function Figures({
  row,
  metric,
  unit,
}: {
  row: BreakdownRow;
  metric: DashboardMetric;
  unit: string;
}) {
  const translate = useTranslations("dashboard.portfolio");
  const locale = useLocale();
  if (metric === "moved") {
    return (
      <span className={cn(WIDE, "numeric")}>
        <MovementValue movement={row.change.movement} />
      </span>
    );
  }
  if (metric === "actions") {
    return (
      <span className={cn(WIDE, "numeric inline-flex gap-1")}>
        <span>{formatNumber(row.open, locale)}</span>
        {row.critical > 0 ? (
          <span className="text-signal-down">
            {"· "}
            {translate("criticalCount", {
              count: formatNumber(row.critical, locale),
            })}
          </span>
        ) : null}
      </span>
    );
  }
  const visible = metric === "visibility";
  return (
    <>
      <span className="numeric relative text-right">
        {formatNumber(
          visible ? Math.round(row.change.visibility) : row.change.top10,
          locale,
        )}
      </span>
      <span className="relative justify-self-end">
        <TrendChip
          label={unit}
          value={visible ? row.change.visibilityDelta : row.change.top10Delta}
          labelled={false}
        />
      </span>
    </>
  );
}

export function PortfolioBreakdown({ metric }: { metric: DashboardMetric }) {
  const translate = useTranslations("dashboard.portfolio");
  const locale = useLocale();
  const format = (value: number) => formatNumber(value, locale);
  const rowWording: BreakdownRowWording = {
    format,
    climbing: (up, down) => translate("rowClimbing", { up, down }),
    open: (open) => translate("rowOpen", { open }),
    openCritical: (open, critical) =>
      translate("rowOpenCritical", { open, critical }),
    noData: (now, unit) => translate("rowNoData", { now, unit }),
    delta: (now, delta, unit) => translate("rowDelta", { now, delta, unit }),
    row: (name, mark, figures) =>
      translate("breakdownRowLabel", { name, mark, figures }),
  };
  const { data: portfolio } = useSuspenseQuery(portfolioOptions);
  const { data: insights } = useSuspenseQuery(portfolioInsightsOptions);
  const { days, history } = useRangeHistory();
  const [{ by, scope }, setBreakdown] = useQueryStates(
    dashboardBreakdownParsers,
  );
  const shownBy = breakdownBy(by, portfolio.apps);
  const switchable = hasSeveralStores(portfolio.apps);
  const sorted = sortRows(
    breakdownRows(
      history,
      portfolio.apps,
      new Map(insights.apps.map((insight) => [insight.appId, insight])),
      shownBy,
      {
        untitledApp: translate("untitledApp"),
        appCount: (count) =>
          translate(count === 1 ? "appCountOne" : "appCountOther", {
            count: format(count),
          }),
      },
    ),
    metric,
  );
  if (!isBrokenDown(history) || sorted.length === 0) return null;

  const rows = shownRows(sorted, scope);
  const largest = Math.max(1, ...sorted.map((row) => rowSize(row, metric)));
  const unit = translate("daysShort", { days: format(days) });
  const order =
    metric === "actions"
      ? translate("sortedByPriority")
      : translate(metric === "moved" ? "sortedByMoved" : "sortedByChange", {
          days: format(days),
        });
  const headingId = "breakdown-heading";

  return (
    <section aria-labelledby={headingId} className={BREAKDOWN_PANEL}>
      <div className={cn(BREAKDOWN_HEADER, "justify-between")}>
        <h2
          id={headingId}
          className="text-label font-medium text-muted-foreground"
        >
          {translate(shownBy === "app" ? "byApp" : "byStore")}
        </h2>
        {switchable ? (
          <Tabs
            value={shownBy}
            onValueChange={(next) =>
              void setBreakdown({
                by: dashboardBreakdownParsers.by.parse(next),
                scope: null,
              })
            }
          >
            <TabsList aria-label={translate("breakTheFigureDownBy")}>
              <TabsOption value="app">
                <span>{translate("apps")}</span>
              </TabsOption>
              <TabsOption value="store">
                <span>{translate("stores")}</span>
              </TabsOption>
            </TabsList>
          </Tabs>
        ) : null}
      </div>
      <div aria-hidden className={cn(COLUMNS, LIST_HEAD, "pt-1")}>
        <span>
          {translate(shownBy === "app" ? "subjectApp" : "subjectStore")}
        </span>
        <Heads metric={metric} unit={unit} />
      </div>
      <ul className="flex flex-col">
        {rows.map((row) => {
          const selected = row.id === scope;
          return (
            <li key={row.id}>
              <button
                type="button"
                id={breakdownRowId(row.id)}
                {...leavingProps(leavesWithScope(sorted, row.id))}
                aria-label={rowLabel(row, metric, unit, rowWording)}
                aria-pressed={selected}
                onClick={() => {
                  if (selected) focusScopeSurvivor(row.id);
                  void setBreakdown({ scope: selected ? null : row.id });
                }}
                className={cn(
                  COLUMNS,
                  LIST_ROW,
                  "group/row w-full text-left aria-pressed:rounded-l-none aria-pressed:bg-muted aria-pressed:shadow-[inset_2px_0_0_var(--foreground)]",
                )}
              >
                <span
                  aria-hidden
                  data-slot="breakdown-bar"
                  className="absolute inset-y-1 left-0 rounded-md bg-chart-tint group-aria-pressed/row:left-0.5"
                  style={{
                    width: `${Math.round((rowSize(row, metric) / largest) * BAR_REACH_PERCENT)}%`,
                  }}
                />
                <span className="relative flex min-w-0 items-center gap-2">
                  {row.iconUrl === undefined ? null : (
                    <AppIcon src={row.iconUrl} size={16} />
                  )}
                  <span
                    title={row.name}
                    className="min-w-0 truncate font-medium"
                  >
                    {row.name}
                  </span>
                  <span
                    title={row.mark}
                    className="shrink-0 text-label whitespace-nowrap text-muted-foreground"
                  >
                    {row.shortMark}
                  </span>
                </span>
                <Figures row={row} metric={metric} unit={unit} />
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-2 pt-2 text-caption text-faint-foreground">
        <span>{order}</span>
        {sorted.length > rows.length ? (
          <Link
            id={BREAKDOWN_MORE_ID}
            href={`#${APPS_HEADING_ID}`}
            className={FOOTER_LINK}
          >
            {translate("moreBelow", {
              count: format(sorted.length - rows.length),
            })}
          </Link>
        ) : null}
      </div>
    </section>
  );
}
