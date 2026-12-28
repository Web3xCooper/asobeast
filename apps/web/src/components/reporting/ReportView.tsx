"use client";

import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Database, MoveDownRight, MoveUpRight } from "lucide-react";
import {
  REPORT_METRICS,
  type ReportChart,
  type ReportConfig,
  type ReportMetric,
  type ReportingQueryInput,
  type ReportingResult,
} from "@asobeast/shared";
import {
  InlineQueryError,
  failedRead,
} from "@/components/layout/InlineQueryError";
import { InfoTip } from "@/components/ui/info-tip";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCompact, formatNumber } from "@/lib/format";
import { reportingQueryOptions } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { metricLabels, metricNotes } from "./report-labels";
import { ReportNumber, ReportResultTable } from "./ReportResultTable";

const ReportPlot = dynamic(
  () => import("./ReportPlot").then((module) => module.ReportPlot),
  { ssr: false, loading: () => <Skeleton className="h-52 w-full" /> },
);

export function MetricInfo({ metric }: { metric: ReportMetric }) {
  const t = useTranslations("reporting");
  const note = metricNotes[metric as keyof typeof metricNotes];
  if (!note) return null;
  const title = t(metricLabels[metric]);
  return (
    <InfoTip
      label={t("metricInfo", { metric: title })}
      title={title}
      summary={t(note)}
    />
  );
}

function ReportKpis({
  config,
  result,
  compact,
}: {
  config: ReportConfig;
  result: ReportingResult;
  compact?: boolean;
}) {
  const t = useTranslations("reporting");
  const locale = useLocale();
  return (
    <div
      className={cn(
        "grid min-w-0 gap-2",
        config.metrics.length > 1 &&
          "grid-cols-2 @md/kpis:grid-cols-3 @3xl/kpis:grid-cols-6",
      )}
    >
      {config.metrics.map((metric) => {
        const value = result.totals[metric];
        const previous = result.previous[metric];
        const percent =
          value != null && previous != null && previous > 0
            ? Math.round((value / previous - 1) * 1000) / 10
            : null;
        const trend =
          percent !== null && metric === "negativeUnreplied"
            ? -percent
            : percent;
        return (
          <div key={metric} className="min-w-0 py-0.5">
            {(!compact || config.metrics.length > 1) && (
              <div className="mb-1 flex items-center gap-1 text-label text-muted-foreground">
                <span className="truncate" title={t(metricLabels[metric])}>
                  {t(metricLabels[metric])}
                </span>
                <MetricInfo metric={metric} />
              </div>
            )}
            <div className="truncate text-xl font-semibold tracking-tight tabular-nums @md/kpis:text-2xl">
              {compact &&
              value != null &&
              REPORT_METRICS[metric][1] === "count" &&
              value >= 100_000 ? (
                <span title={formatNumber(value, locale)}>
                  {formatCompact(value)}
                </span>
              ) : (
                <ReportNumber metric={metric} value={value} />
              )}
            </div>
            <div
              className="mt-1 flex min-w-0 items-center gap-1 whitespace-nowrap text-label tabular-nums"
              data-kpi-delta
              title={t(percent === null ? "noComparison" : "previousPeriod")}
            >
              {percent === null ? (
                <span className="truncate text-muted-foreground">
                  {t(value == null ? "missingValue" : "noComparison")}
                </span>
              ) : (
                <>
                  {percent > 0 && (
                    <MoveUpRight aria-hidden className="size-3 shrink-0" />
                  )}
                  {percent < 0 && (
                    <MoveDownRight aria-hidden className="size-3 shrink-0" />
                  )}
                  <span
                    className={cn(
                      "shrink-0",
                      trend && trend > 0
                        ? "text-signal-up"
                        : trend && trend < 0
                          ? "text-signal-down"
                          : "text-muted-foreground",
                    )}
                  >{`${percent > 0 ? "+" : ""}${Math.abs(percent) > 999 ? formatCompact(percent) : formatNumber(percent, locale)}%`}</span>
                  <span className="truncate text-muted-foreground">
                    {t("previousPeriod")}
                  </span>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function FunnelSummary({
  config,
  result,
}: {
  config: ReportConfig;
  result: ReportingResult;
}) {
  const t = useTranslations("reporting");
  const comparable = config.metrics.filter(
    (metric) => REPORT_METRICS[metric][1] === "count",
  );
  const max = Math.max(
    0,
    ...comparable.map((metric) => result.totals[metric] ?? 0),
  );
  return (
    <dl className="space-y-3">
      {config.metrics.map((metric) => {
        const value = result.totals[metric];
        return (
          <div key={metric} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-label">
              <dt className="flex min-w-0 items-center gap-1 text-muted-foreground">
                <span className="wrap-anywhere">{t(metricLabels[metric])}</span>
                <MetricInfo metric={metric} />
              </dt>
              <dd className="shrink-0 font-semibold tabular-nums">
                <ReportNumber metric={metric} value={value} />
              </dd>
            </div>
            {value != null && max > 0 && comparable.includes(metric) && (
              <div
                className="h-2 overflow-hidden rounded-full bg-muted"
                aria-hidden
              >
                <div
                  className="h-full rounded-full bg-chart-1"
                  style={{ width: `${(100 * value) / max}%` }}
                />
              </div>
            )}
          </div>
        );
      })}
    </dl>
  );
}

export function ReportView({
  request,
  revision,
  config,
  chart,
  tableId,
  title,
  compact = false,
  enabled = true,
}: {
  request: ReportingQueryInput;
  revision?: string;
  config: ReportConfig;
  chart: ReportChart;
  tableId: string;
  title: string;
  compact?: boolean;
  enabled?: boolean;
}) {
  const t = useTranslations("reporting");
  const read = useQuery({
    ...reportingQueryOptions(request, revision),
    enabled,
  });
  if (!enabled)
    return (
      <p className="py-4 text-label text-muted-foreground">
        <span>
          {t(config.metrics.length ? "invalidRange" : "selectAtLeastOne")}
        </span>
      </p>
    );
  if (failedRead(read))
    return <InlineQueryError message={t("widgetLoadFailed")} read={read} />;
  if (!read.data)
    return <Skeleton className={compact ? "h-10 w-full" : "h-36 w-full"} />;
  const result = read.data;
  const hasData = config.metrics.some(
    (metric) => result.totals[metric] != null,
  );
  return (
    <div className="@container/kpis min-w-0 space-y-2">
      {chart === "kpi" ? (
        <ReportKpis config={config} result={result} compact={compact} />
      ) : !hasData ? (
        <div className="flex min-h-28 flex-col items-center justify-center gap-2 px-2 text-center">
          <Database aria-hidden className="size-5 text-muted-foreground" />
          <p className="text-label font-medium">
            <span>{t("noDataTitle")}</span>
          </p>
          <p className="max-w-72 text-label text-muted-foreground">
            <span>{t("noDataBody")}</span>
          </p>
        </div>
      ) : chart === "funnel" ? (
        <FunnelSummary config={config} result={result} />
      ) : chart === "line" || chart === "bar" ? (
        <ReportPlot
          result={result}
          config={config}
          chart={chart}
          title={title}
          tableId={tableId}
        />
      ) : (
        <>
          <ReportResultTable
            rows={result.rows}
            config={config}
            tableId={tableId}
            title={title}
          />
          {chart === "ops" && <FunnelSummary config={config} result={result} />}
        </>
      )}
      {result.truncated && (
        <p className="text-label text-muted-foreground">
          <span>{t("truncated", { count: "60,000" })}</span>
        </p>
      )}
    </div>
  );
}
