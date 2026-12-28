import {
  REPORT_METRICS,
  type ReportDimension,
  type ReportMetric,
} from "@asobeast/shared";
import {
  formatCountryForLocale,
  formatDay,
  formatNumber,
  formatRating,
} from "@/lib/format";
import type { StudioTranslation } from "./report-labels";

export function valueLabel(
  metric: ReportMetric,
  value: number,
  locale: string,
) {
  const unit = REPORT_METRICS[metric][1];
  if (unit === "rating") return formatRating(value);
  if (unit === "percent")
    return `${formatNumber(Math.round(value * 1000) / 10, locale)}%`;
  return formatNumber(value, locale);
}

const sourceNames = {
  all: "allSources",
  search: "trafficSearch",
  browse: "trafficBrowse",
  referrer: "trafficReferrer",
  other: "themeOther",
  organic: "metricOrganic",
  paid: "metricPaid",
  ads: "metricPaid",
} as const;
const themes = {
  reliability: "themeReliability",
  payments: "themePayments",
  account: "themeAccount",
  support: "themeSupport",
  other: "themeOther",
} as const;

export function dimensionLabel(
  key: ReportDimension,
  value: string | undefined,
  locale: string,
  t: StudioTranslation,
) {
  if (!value || value === "unknown") return t("missingValue");
  if (key === "date") return formatDay(value, locale);
  if (key === "country") return formatCountryForLocale(value, locale);
  if (key === "store") return t(value === "APP_STORE" ? "ios" : "android");
  if (key === "source" && Object.hasOwn(sourceNames, value))
    return t(sourceNames[value as keyof typeof sourceNames]);
  if (key === "theme" && Object.hasOwn(themes, value))
    return t(themes[value as keyof typeof themes]);
  return value;
}
