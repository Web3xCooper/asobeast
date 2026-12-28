import type {
  DashboardTemplate,
  ReportInput,
  ReportMetric,
  WidgetLayout,
} from '@asobeast/shared';
import type { Prisma } from '@prisma/client';

export const DASHBOARD_NAMES: Record<DashboardTemplate, string> = {
  executive: 'ASO Executive Overview',
  quality: 'Store Conversion & Content Quality',
};

const funnel: ReportMetric[] = ['impressions', 'pageViews', 'downloads'];
const templates = {
  downloadsKpi: { name: 'Downloads', chartType: 'kpi', metrics: ['downloads'] },
  impressionsKpi: {
    name: 'Impressions',
    chartType: 'kpi',
    metrics: ['impressions'],
  },
  pageViewsKpi: {
    name: 'Product page views',
    chartType: 'kpi',
    metrics: ['pageViews'],
  },
  conversionKpi: {
    name: 'Store conversion rate',
    chartType: 'kpi',
    metrics: ['conversion'],
  },
  top10Kpi: { name: 'Top 10 keywords', chartType: 'kpi', metrics: ['top10'] },
  ratingKpi: { name: 'Average rating', chartType: 'kpi', metrics: ['rating'] },
  downloadsTrend: {
    name: 'Download trend',
    chartType: 'line',
    metrics: ['downloads'],
    dimensions: ['date'],
  },
  funnel: {
    name: 'Store conversion funnel',
    chartType: 'funnel',
    metrics: funnel,
  },
  topKeywords: {
    name: 'Keyword and competitor comparison',
    chartType: 'table',
    metrics: ['top3', 'top10', 'competitorTop10', 'visibility'],
    dimensions: ['keyword'],
  },
  apptweakKeywords: {
    name: 'AppTweak keyword visibility',
    chartType: 'table',
    metrics: ['apptweakTop10', 'apptweakVisibility'],
    dimensions: ['keyword'],
  },
  conversionTrend: {
    name: 'Conversion trend',
    chartType: 'line',
    metrics: ['conversion'],
    dimensions: ['date'],
  },
  sourceBreakdown: {
    name: 'Traffic and conversion by source',
    chartType: 'table',
    metrics: ['pageViews', 'downloads', 'conversion'],
    dimensions: ['source'],
  },
  ratingTrend: {
    name: 'Rating trend',
    chartType: 'line',
    metrics: ['rating'],
    dimensions: ['date'],
  },
  contentOps: {
    name: 'Store quality and content operations',
    chartType: 'ops',
    metrics: ['rating', 'negativeUnreplied', 'metadata', 'localizations'],
    dimensions: ['app'],
  },
  reviewThemes: {
    name: 'Unreplied negative review themes',
    chartType: 'table',
    metrics: ['negativeUnreplied'],
    dimensions: ['theme'],
  },
} satisfies Record<
  string,
  Pick<ReportInput, 'name' | 'chartType'> &
    Pick<ReportInput['config'], 'metrics'> &
    Partial<Pick<ReportInput['config'], 'dimensions'>>
>;

type ReportTemplate = keyof typeof templates;

function layout(x: number, y: number, w: number, h: number): WidgetLayout {
  return { x, y, w, h, minW: 2, minH: h === 3 ? 3 : 5 };
}

const executiveKpis: ReportTemplate[] = [
  'downloadsKpi',
  'impressionsKpi',
  'pageViewsKpi',
  'conversionKpi',
  'top10Kpi',
  'ratingKpi',
];
const recipes: Record<DashboardTemplate, [ReportTemplate, WidgetLayout][]> = {
  executive: [
    ...executiveKpis.map((metric, i): [ReportTemplate, WidgetLayout] => [
      metric,
      layout(i * 2, 0, 2, 3),
    ]),
    ['downloadsTrend', layout(0, 3, 8, 8)],
    ['funnel', layout(8, 3, 4, 8)],
    ['topKeywords', layout(0, 11, 6, 8)],
    ['apptweakKeywords', layout(6, 11, 6, 8)],
  ],
  quality: [
    ['conversionTrend', layout(0, 0, 8, 8)],
    ['funnel', layout(8, 0, 4, 8)],
    ['sourceBreakdown', layout(0, 8, 6, 8)],
    ['ratingTrend', layout(6, 8, 6, 8)],
    ['contentOps', layout(0, 16, 6, 8)],
    ['reviewThemes', layout(6, 16, 6, 8)],
  ],
};

export async function templateWidgets(
  tx: Prisma.TransactionClient,
  template: DashboardTemplate,
  workspaceId: string,
) {
  const widgets = [];
  for (const [templateKey, layoutJson] of recipes[template]) {
    const source = templates[templateKey];
    const existing = await tx.report.findFirst({
      where: { templateKey },
      select: { id: true },
    });
    const report =
      existing ??
      (await tx.report.create({
        data: {
          workspaceId,
          templateKey,
          name: source.name,
          chartType: source.chartType,
          configJson: {
            metrics: source.metrics,
            dimensions: 'dimensions' in source ? source.dimensions : [],
            aggregation: 'sum',
            filters: {},
          },
        },
        select: { id: true },
      }));
    widgets.push({
      workspaceId,
      reportId: report.id,
      layoutJson: { ...layoutJson },
    });
  }
  return widgets;
}
