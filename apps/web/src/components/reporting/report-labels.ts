import { useTranslations } from "next-intl";
import type {
  DashboardTemplate,
  ReportChart,
  ReportDimension,
  ReportMetric,
  ReportSource,
  StudioDashboard,
  StudioReport,
} from "@asobeast/shared";

export type StudioTranslation = ReturnType<typeof useTranslations<"reporting">>;

export const sourceLabels = {
  store_console: "sourceConsole",
  asobeast: "sourceAso",
  apptweak: "sourceAppTweak",
} as const satisfies Record<ReportSource, string>;
export const chartLabels = {
  kpi: "chartKpi",
  line: "chartLine",
  bar: "chartBar",
  funnel: "chartFunnel",
  table: "chartTable",
  ops: "chartOps",
} as const satisfies Record<ReportChart, string>;
export const dimensionLabels = {
  date: "tableDate",
  app: "dimensionApp",
  store: "dimensionStore",
  country: "dimensionCountry",
  source: "dimensionSource",
  keyword: "dimensionKeyword",
  theme: "dimensionTheme",
} as const satisfies Record<ReportDimension, string>;
export const metricLabels = {
  impressions: "metricImpressions",
  pageViews: "metricPageViews",
  downloads: "metricDownloads",
  conversion: "metricConversion",
  organic: "metricOrganic",
  paid: "metricPaid",
  top3: "metricTop3",
  top10: "metricTop10",
  visibility: "metricVisibility",
  competitorTop10: "metricCompetitorTop10",
  apptweakTop10: "metricApptweakTop10",
  apptweakVisibility: "metricApptweakVisibility",
  rating: "metricRating",
  negativeUnreplied: "metricNegativeUnreplied",
  metadata: "metricMetadata",
  localizations: "metricLocalizations",
} as const satisfies Record<ReportMetric, string>;

const reportTemplateLabels = {
  downloadsKpi: "metricDownloads",
  impressionsKpi: "metricImpressions",
  pageViewsKpi: "metricPageViews",
  conversionKpi: "metricConversion",
  top10Kpi: "metricTop10",
  ratingKpi: "metricRating",
  downloadsTrend: "starterDownloads",
  funnel: "starterFunnel",
  topKeywords: "starterKeywords",
  apptweakKeywords: "starterAppTweak",
  conversionTrend: "starterConversion",
  sourceBreakdown: "starterSources",
  ratingTrend: "starterRating",
  contentOps: "starterQuality",
  reviewThemes: "starterReviews",
} as const;

export const dashboardTemplateLabels = {
  executive: "templateExecutive",
  quality: "templateQuality",
} as const satisfies Record<DashboardTemplate, string>;

export function reportLabel(report: StudioReport, t: StudioTranslation) {
  const key = report.templateKey;
  return key && Object.hasOwn(reportTemplateLabels, key)
    ? t(reportTemplateLabels[key as keyof typeof reportTemplateLabels])
    : report.name;
}

export function dashboardLabel(
  dashboard: StudioDashboard,
  t: StudioTranslation,
) {
  return dashboard.templateKey
    ? t(dashboardTemplateLabels[dashboard.templateKey])
    : dashboard.name;
}

export const metricNotes = {
  impressions: "playImpressionsNote",
  conversion: "cvrNote",
  apptweakTop10: "appTweakNote",
  apptweakVisibility: "appTweakNote",
  rating: "ratingNote",
  negativeUnreplied: "negativeUnrepliedNote",
  metadata: "metadataNote",
  organic: "organicNote",
  paid: "paidNote",
  visibility: "visibilityNote",
  competitorTop10: "competitorNote",
} as const satisfies Partial<Record<ReportMetric, string>>;
