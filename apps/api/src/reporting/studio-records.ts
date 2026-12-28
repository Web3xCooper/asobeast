import type {
  Dashboard,
  DashboardWidget,
  Prisma,
  Report,
} from '@prisma/client';
import type {
  ReportConfig,
  ReportingFilters,
  StudioDashboard,
  StudioReport,
  StudioWidget,
  WidgetLayout,
} from '@asobeast/shared';
import { REPORT_TEMPLATES } from '@asobeast/shared';

export function studioReport(
  report: Report & { widgets: { dashboardId: string }[] },
): StudioReport {
  return {
    id: report.id,
    name: report.name,
    description: report.description ?? undefined,
    templateKey: report.templateKey ?? undefined,
    chartType: report.chartType,
    config: report.configJson as unknown as ReportConfig,
    dashboards: new Set(report.widgets.map(({ dashboardId }) => dashboardId))
      .size,
    updatedAt: report.updatedAt.toISOString(),
  };
}

function studioWidget(widget: DashboardWidget): StudioWidget {
  return {
    id: widget.id,
    reportId: widget.reportId ?? undefined,
    titleOverride: widget.titleOverride ?? undefined,
    noteContent: widget.noteContent ?? undefined,
    layout: widget.layoutJson as unknown as WidgetLayout,
  };
}

export const DASHBOARD_WIDGETS = {
  widgets: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.DashboardInclude;
export const REPORT_USAGE = {
  widgets: { select: { dashboardId: true } },
} as const;

export function studioDashboard(
  dashboard: Dashboard & { widgets: DashboardWidget[] },
): StudioDashboard {
  return {
    id: dashboard.id,
    name: dashboard.name,
    description: dashboard.description ?? undefined,
    templateKey: REPORT_TEMPLATES.find((key) => key === dashboard.templateKey),
    isDefault: dashboard.isDefault,
    globalFilters: dashboard.globalFiltersJson as ReportingFilters,
    layoutVersion: dashboard.layoutVersion,
    widgets: dashboard.widgets.map(studioWidget),
  };
}
