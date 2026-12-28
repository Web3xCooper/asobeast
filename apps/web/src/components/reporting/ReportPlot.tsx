"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  ReportChart,
  ReportConfig,
  ReportingAnnotation,
  ReportingResult,
} from "@asobeast/shared";
import {
  ANNOTATION_LINE_PROPS,
  BAR_PROPS,
  CHART_MARGIN,
  GRID_PROPS,
  LINE_PROPS,
  TIME_AXIS_PROPS,
  VALUE_AXIS_PROPS,
  seriesColor,
} from "@/components/charts/theme";
import { Button } from "@/components/ui/button";
import { formatDayMonth } from "@/lib/format";
import { dimensionLabel, valueLabel } from "./report-formats";
import { metricLabels, type StudioTranslation } from "./report-labels";
import { ReportResultTable } from "./ReportResultTable";

const noteLabels = {
  version: "annotationVersion",
  metadata: "annotationMetadata",
  note: "annotationNote",
} as const;
const fields = {
  title: "fieldTitle",
  subtitle: "fieldSubtitle",
  summary: "fieldSummary",
  description: "fieldDescription",
  whatsNew: "fieldWhatsNew",
  screenshots: "fieldScreenshots",
  icon: "fieldIcon",
} as const;

function annotationText(mark: ReportingAnnotation, t: StudioTranslation) {
  const label =
    mark.kind === "metadata" && Object.hasOwn(fields, mark.label)
      ? t(fields[mark.label as keyof typeof fields])
      : mark.label;
  return t("annotationDetail", {
    kind: t(noteLabels[mark.kind]),
    app: mark.app,
    label,
  });
}

export function ReportPlot({
  result,
  config,
  chart,
  title,
  tableId,
}: {
  result: ReportingResult;
  config: ReportConfig;
  chart: ReportChart;
  title: string;
  tableId: string;
}) {
  const t = useTranslations("reporting");
  const locale = useLocale();
  const [selected, setSelected] = useState(config.metrics[0]);
  const [table, setTable] = useState(false);
  const metric = config.metrics.includes(selected)
    ? selected
    : config.metrics[0];
  const byDate =
    config.dimensions[0] === "date" && config.dimensions.length === 1;
  const markers = useMemo(() => {
    const marks = new Map<string, ReportingAnnotation[]>();
    for (const annotation of result.annotations)
      marks.set(annotation.date, [
        ...(marks.get(annotation.date) ?? []),
        annotation,
      ]);
    return marks;
  }, [result.annotations]);
  const points = useMemo(() => {
    const rows = result.rows.map((row) => ({
      date: byDate
        ? (row.dimensions.date ?? "")
        : config.dimensions
            .map((key) => dimensionLabel(key, row.dimensions[key], locale, t))
            .join(" · ") || t("value"),
      value: row.values[metric] ?? null,
    }));
    if (!byDate) return rows.slice(0, 24);
    const values = new Map(rows.map((row) => [row.date, row.value]));
    const start = Date.parse(result.range.from);
    const end = Date.parse(result.range.to);
    return Array.from(
      { length: (end - start) / 86_400_000 + 1 },
      (_, index) => {
        const date = new Date(start + index * 86_400_000)
          .toISOString()
          .slice(0, 10);
        return { date, value: values.get(date) ?? null };
      },
    );
  }, [byDate, config.dimensions, locale, metric, result.range, result.rows, t]);
  const AxisChart = chart === "bar" ? BarChart : LineChart;
  const showPlot =
    !table &&
    points.filter(({ value }) => value !== null).length >=
      (chart === "line" ? 4 : 1);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <div className="flex flex-wrap gap-1">
          {config.metrics.length > 1 &&
            config.metrics.map((item) => (
              <Button
                key={item}
                size="sm"
                variant={item === metric ? "secondary" : "ghost"}
                aria-pressed={item === metric}
                onClick={() => setSelected(item)}
              >
                {t(metricLabels[item])}
              </Button>
            ))}
        </div>
        <Button
          size="sm"
          variant="ghost"
          aria-pressed={table}
          onClick={() => setTable(!table)}
        >
          {t(table ? "hideTable" : "viewTable")}
        </Button>
      </div>
      {showPlot ? (
        <div className="h-44 min-w-0 sm:h-52">
          <ResponsiveContainer width="100%" height="100%" minWidth={1}>
            <AxisChart data={points} margin={CHART_MARGIN} accessibilityLayer>
              <CartesianGrid {...GRID_PROPS} />
              <XAxis
                {...TIME_AXIS_PROPS}
                tickFormatter={(value: string) =>
                  byDate
                    ? formatDayMonth(value, locale)
                    : value.length > 15
                      ? `${value.slice(0, 14)}…`
                      : value
                }
              />
              <YAxis
                {...VALUE_AXIS_PROPS}
                tickFormatter={(value: number) =>
                  valueLabel(metric, value, locale)
                }
              />
              <Tooltip
                labelFormatter={(value) =>
                  byDate ? formatDayMonth(String(value), locale) : value
                }
                formatter={(value) => valueLabel(metric, Number(value), locale)}
              />
              {byDate &&
                [...markers.keys()].map((date) => (
                  <ReferenceLine
                    key={date}
                    x={date}
                    {...ANNOTATION_LINE_PROPS}
                  />
                ))}
              {chart === "bar" ? (
                <Bar
                  {...BAR_PROPS}
                  name={t(metricLabels[metric])}
                  dataKey="value"
                  fill={seriesColor(0)}
                />
              ) : (
                <Line
                  {...LINE_PROPS}
                  name={t(metricLabels[metric])}
                  dataKey="value"
                  stroke={seriesColor(0)}
                />
              )}
            </AxisChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <ReportResultTable
          rows={result.rows}
          config={config}
          tableId={tableId}
          title={title}
        />
      )}
      {result.annotations.length > 0 && (
        <details className="border-t pt-1 text-label text-muted-foreground">
          <summary>
            <span>
              {t("annotationCount", {
                count: String(result.annotations.length),
              })}
            </span>
          </summary>
          <ul className="space-y-1 pt-2">
            {result.annotations.map((mark, i) => (
              <li key={`${mark.date}-${i}`} className="flex flex-wrap gap-2">
                <span className="shrink-0">
                  {formatDayMonth(mark.date, locale)}
                </span>
                <span className="wrap-anywhere">{annotationText(mark, t)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
