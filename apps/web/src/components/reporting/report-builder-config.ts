import type {
  ReportChart,
  ReportConfig,
  ReportDimension,
  ReportMetric,
  ReportingCatalog,
} from "@asobeast/shared";

export const DEFAULT_REPORT_CONFIG: ReportConfig = {
  metrics: ["downloads"],
  aggregation: "sum",
  dimensions: [],
  filters: { dateRange: { days: 30 } },
};

export function availableDimensions(
  catalog: ReportingCatalog,
  metrics: ReportMetric[],
) {
  const options = catalog.metrics.filter(({ id }) => metrics.includes(id));
  return (
    options[0]?.dimensions.filter((dimension) =>
      options.every(({ dimensions }) => dimensions.includes(dimension)),
    ) ?? []
  );
}

export function chartDimensions(
  chart: ReportChart,
  available: readonly ReportDimension[],
  current: ReportDimension[],
): ReportDimension[] {
  const kept = current.filter((dimension) => available.includes(dimension));
  if (chart === "kpi" || chart === "funnel") return [];
  if (chart === "line" && available.includes("date")) return ["date"];
  if (kept.length) return kept;
  if (chart === "bar") {
    const candidate = (
      ["date", "country", "keyword", "source", "app", "store"] as const
    ).find((dimension) => available.includes(dimension));
    return candidate ? [candidate] : [];
  }
  return [];
}
