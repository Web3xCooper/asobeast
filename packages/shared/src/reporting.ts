import type { Store } from './index';

export const REPORT_CHARTS = [
  'kpi',
  'line',
  'bar',
  'funnel',
  'table',
  'ops',
] as const;
export const REPORT_DIMENSIONS = [
  'date',
  'app',
  'store',
  'country',
  'source',
  'keyword',
  'theme',
] as const;
export const REPORT_AGGREGATIONS = ['sum', 'avg'] as const;
export const REPORT_TEMPLATES = ['executive', 'quality'] as const;
export const REPORT_DAYS = [7, 30, 90] as const;
export const REPORT_WIDGET_LIMIT = 48;

export const REPORT_METRICS = {
  impressions: [
    'store_console',
    'count',
    ['date', 'app', 'store', 'country', 'source'],
  ],
  pageViews: [
    'store_console',
    'count',
    ['date', 'app', 'store', 'country', 'source'],
  ],
  downloads: [
    'store_console',
    'count',
    ['date', 'app', 'store', 'country', 'source'],
  ],
  conversion: [
    'store_console',
    'percent',
    ['date', 'app', 'store', 'country', 'source'],
  ],
  organic: ['store_console', 'count', ['date', 'app', 'store', 'country']],
  paid: ['store_console', 'count', ['date', 'app', 'store', 'country']],
  top3: ['asobeast', 'count', ['date', 'app', 'store', 'country', 'keyword']],
  top10: ['asobeast', 'count', ['date', 'app', 'store', 'country', 'keyword']],
  visibility: [
    'asobeast',
    'percent',
    ['date', 'app', 'store', 'country', 'keyword'],
  ],
  competitorTop10: [
    'asobeast',
    'count',
    ['date', 'app', 'store', 'country', 'keyword'],
  ],
  apptweakTop10: [
    'apptweak',
    'count',
    ['date', 'app', 'store', 'country', 'keyword'],
  ],
  apptweakVisibility: [
    'apptweak',
    'percent',
    ['date', 'app', 'store', 'country', 'keyword'],
  ],
  rating: ['asobeast', 'rating', ['date', 'app', 'store', 'country']],
  negativeUnreplied: [
    'asobeast',
    'count',
    ['date', 'app', 'store', 'country', 'theme'],
  ],
  metadata: ['asobeast', 'percent', ['date', 'app', 'store', 'country']],
  localizations: ['asobeast', 'count', ['date', 'app', 'store', 'country']],
} as const;

export type ReportChart = (typeof REPORT_CHARTS)[number];
export type ReportDimension = (typeof REPORT_DIMENSIONS)[number];
export type ReportAggregation = (typeof REPORT_AGGREGATIONS)[number];
export type DashboardTemplate = (typeof REPORT_TEMPLATES)[number];
export type ReportMetric = keyof typeof REPORT_METRICS;
export type ReportSource = (typeof REPORT_METRICS)[ReportMetric][0];
export interface ReportMetricOption {
  id: ReportMetric;
  source: ReportSource;
  unit: (typeof REPORT_METRICS)[ReportMetric][1];
  dimensions: readonly ReportDimension[];
}
export interface ReportingCatalog {
  metrics: ReportMetricOption[];
  apps: { id: string; name: string; store: Store; country: string }[];
  templates: readonly DashboardTemplate[];
  charts: readonly ReportChart[];
  aggregations: readonly ReportAggregation[];
}
export type ReportingRange =
  { days: (typeof REPORT_DAYS)[number] } | { from: string; to: string };
export interface ReportingFilters {
  appId?: string;
  store?: Store;
  country?: string;
  dateRange?: ReportingRange;
}
export interface ReportConfig {
  metrics: ReportMetric[];
  aggregation: ReportAggregation;
  dimensions: ReportDimension[];
  filters: ReportingFilters;
}
export interface ReportInput {
  name: string;
  description?: string;
  chartType: ReportChart;
  config: ReportConfig;
}
export interface StudioReport extends ReportInput {
  id: string;
  templateKey?: string;
  dashboards: number;
  updatedAt: string;
}
export interface DashboardInput {
  name: string;
  description?: string;
  globalFilters?: ReportingFilters;
  isDefault?: boolean;
}
export interface StudioDashboard extends DashboardInput {
  id: string;
  templateKey?: DashboardTemplate;
  globalFilters: ReportingFilters;
  isDefault: boolean;
  layoutVersion: number;
  widgets: StudioWidget[];
}
export interface WidgetLayout {
  x: number;
  y: number;
  w: number;
  h: number;
  minW: number;
  minH: number;
}
export interface WidgetInput {
  id?: string;
  reportId?: string;
  titleOverride?: string;
  noteContent?: string;
  layout: WidgetLayout;
}
export interface StudioWidget extends WidgetInput {
  id: string;
}
export interface DashboardLayoutInput {
  version: number;
  widgets: WidgetInput[];
}
export interface ReportingQueryInput {
  reportId?: string;
  dashboardId?: string;
  config?: ReportConfig;
  filters?: ReportingFilters;
}
export type ReportingValues = Partial<Record<ReportMetric, number | null>>;
export interface ReportingRow {
  dimensions: Partial<Record<ReportDimension, string>>;
  values: ReportingValues;
}
export interface ReportingAnnotation {
  date: string;
  app: string;
  kind: 'version' | 'metadata' | 'note';
  label: string;
}
export interface ReportingResult {
  range: { from: string; to: string };
  totals: ReportingValues;
  previous: ReportingValues;
  rows: ReportingRow[];
  annotations: ReportingAnnotation[];
  truncated: boolean;
}
