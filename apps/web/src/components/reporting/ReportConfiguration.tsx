"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type {
  ReportInput,
  ReportMetric,
  ReportSource,
  ReportingCatalog,
} from "@asobeast/shared";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MetricInfo } from "./ReportView";
import { ReportingScope } from "./ReportingFilters";
import {
  chartLabels,
  dimensionLabels,
  metricLabels,
  sourceLabels,
} from "./report-labels";
import { availableDimensions, chartDimensions } from "./report-builder-config";
import { RangeFields, StudioSelect, type RangeChoice } from "./studio-controls";

export function ReportConfiguration({
  catalog,
  draft,
  change,
  range,
  onRange,
}: {
  catalog: ReportingCatalog;
  draft: ReportInput;
  change: (input: ReportInput) => void;
  range: { choice: RangeChoice; from: string; to: string };
  onRange: (choice: RangeChoice, from: string, to: string) => void;
}) {
  const t = useTranslations("reporting");
  const [source, setSource] = useState<ReportSource | "all">("all");
  const { config } = draft;
  const dimensions = availableDimensions(catalog, config.metrics);
  const sources = [...new Set(catalog.metrics.map((option) => option.source))];
  function toggleMetric(metric: ReportMetric, checked: boolean) {
    const metrics = checked
      ? [...config.metrics, metric]
      : config.metrics.filter((item) => item !== metric);
    change({
      ...draft,
      config: {
        ...config,
        metrics,
        dimensions: chartDimensions(
          draft.chartType,
          availableDimensions(catalog, metrics),
          config.dimensions,
        ),
      },
    });
  }
  return (
    <section className="grid min-w-0 content-start gap-4 rounded-lg border bg-card p-4">
      <h2 className="border-b pb-2 text-label font-semibold">
        <span>{t("configuration")}</span>
      </h2>
      <label className="grid gap-1 text-label">
        <span>{t("reportName")}</span>
        <Input
          value={draft.name}
          maxLength={120}
          placeholder={t("untitledReport")}
          onChange={(e) => change({ ...draft, name: e.target.value })}
        />
      </label>
      <label className="grid gap-1 text-label">
        <span>{t("reportDescription")}</span>
        <Textarea
          value={draft.description ?? ""}
          maxLength={600}
          onChange={(e) => change({ ...draft, description: e.target.value })}
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <StudioSelect
          label={t("chartType")}
          value={draft.chartType}
          options={catalog.charts.map((value) => ({
            value,
            label: t(chartLabels[value]),
          }))}
          onChange={(chartType) =>
            change({
              ...draft,
              chartType,
              config: {
                ...config,
                dimensions: chartDimensions(
                  chartType,
                  dimensions,
                  chartType === "bar" && draft.chartType !== "bar"
                    ? []
                    : config.dimensions,
                ),
              },
            })
          }
        />
        <StudioSelect
          label={t("aggregation")}
          value={config.aggregation}
          options={catalog.aggregations.map((value) => ({
            value,
            label: t(value),
          }))}
          onChange={(aggregation) =>
            change({ ...draft, config: { ...config, aggregation } })
          }
        />
      </div>
      <StudioSelect<ReportSource | "all">
        label={t("dataSource")}
        value={source}
        options={[
          { value: "all", label: t("allSources") },
          ...sources.map((value) => ({ value, label: t(sourceLabels[value]) })),
        ]}
        onChange={setSource}
      />
      <fieldset className="max-h-48 min-w-0 overflow-auto rounded-md border px-2 pb-2">
        <legend className="px-1 text-label font-medium text-muted-foreground">
          {t("metrics")}
        </legend>
        {catalog.metrics
          .filter(
            (option) =>
              source === "all" ||
              option.source === source ||
              config.metrics.includes(option.id),
          )
          .map(({ id }) => {
            const selected = config.metrics.includes(id);
            return (
              <div
                className="flex items-center justify-between gap-1.5 py-1"
                key={id}
              >
                <label className="flex min-w-0 items-center gap-2 text-label">
                  <Checkbox
                    checked={selected}
                    disabled={!selected && config.metrics.length >= 6}
                    onCheckedChange={(checked) =>
                      toggleMetric(id, checked === true)
                    }
                  />
                  <span className="wrap-anywhere">{t(metricLabels[id])}</span>
                </label>
                <MetricInfo metric={id} />
              </div>
            );
          })}
      </fieldset>
      {draft.chartType !== "kpi" && draft.chartType !== "funnel" && (
        <fieldset className="flex flex-wrap gap-x-3 gap-y-2">
          <legend className="mb-1 text-label font-medium text-muted-foreground">
            {t("dimensions")}
          </legend>
          {dimensions.map((dimension) => {
            const selected = config.dimensions.includes(dimension);
            return (
              <label
                key={dimension}
                className="flex items-center gap-1.5 text-label"
              >
                <Checkbox
                  checked={selected}
                  disabled={!selected && config.dimensions.length >= 3}
                  onCheckedChange={(checked) =>
                    change({
                      ...draft,
                      config: {
                        ...config,
                        dimensions: checked
                          ? [...config.dimensions, dimension]
                          : config.dimensions.filter(
                              (value) => value !== dimension,
                            ),
                      },
                    })
                  }
                />
                <span>{t(dimensionLabels[dimension])}</span>
              </label>
            );
          })}
          {!dimensions.length && (
            <span className="text-label text-muted-foreground">
              {t("noMetricDimensions")}
            </span>
          )}
        </fieldset>
      )}
      <div className="grid grid-cols-2 gap-2 border-t pt-3">
        <ReportingScope
          apps={catalog.apps}
          filters={config.filters}
          onChange={(filters) =>
            change({ ...draft, config: { ...config, filters } })
          }
        />
        <RangeFields
          choice={range.choice}
          from={range.from}
          to={range.to}
          onChange={onRange}
          allowReportRange={false}
        />
      </div>
    </section>
  );
}
