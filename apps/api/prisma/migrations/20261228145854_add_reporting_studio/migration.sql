CREATE TYPE "ReportChartType" AS ENUM ('kpi', 'line', 'bar', 'funnel', 'table', 'ops');

CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "chartType" "ReportChartType" NOT NULL,
    "configJson" JSONB NOT NULL,
    "templateKey" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Dashboard" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "templateKey" TEXT,
    "globalFiltersJson" JSONB NOT NULL DEFAULT '{}',
    "layoutVersion" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Dashboard_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DashboardWidget" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "dashboardId" TEXT NOT NULL,
    "reportId" TEXT,
    "titleOverride" TEXT,
    "noteContent" TEXT,
    "layoutJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DashboardWidget_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Report_createdById_idx" ON "Report"("createdById");

CREATE UNIQUE INDEX "Report_id_workspaceId_key" ON "Report"("id", "workspaceId");

CREATE UNIQUE INDEX "Report_workspaceId_templateKey_key" ON "Report"("workspaceId", "templateKey");

CREATE INDEX "Dashboard_workspaceId_createdAt_idx" ON "Dashboard"("workspaceId", "createdAt");

CREATE INDEX "Dashboard_createdById_idx" ON "Dashboard"("createdById");

CREATE UNIQUE INDEX "Dashboard_id_workspaceId_key" ON "Dashboard"("id", "workspaceId");

CREATE INDEX "DashboardWidget_dashboardId_workspaceId_idx" ON "DashboardWidget"("dashboardId", "workspaceId");

CREATE INDEX "DashboardWidget_reportId_workspaceId_idx" ON "DashboardWidget"("reportId", "workspaceId");

CREATE INDEX "DashboardWidget_workspaceId_idx" ON "DashboardWidget"("workspaceId");

ALTER TABLE "Report" ADD CONSTRAINT "Report_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Report" ADD CONSTRAINT "Report_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Dashboard" ADD CONSTRAINT "Dashboard_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Dashboard" ADD CONSTRAINT "Dashboard_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "DashboardWidget" ADD CONSTRAINT "DashboardWidget_dashboardId_workspaceId_fkey" FOREIGN KEY ("dashboardId", "workspaceId") REFERENCES "Dashboard"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DashboardWidget" ADD CONSTRAINT "DashboardWidget_reportId_workspaceId_fkey" FOREIGN KEY ("reportId", "workspaceId") REFERENCES "Report"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

GRANT SELECT, INSERT, UPDATE, DELETE ON "Report" TO asobeast_app;
ALTER TABLE "Report" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Report" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "Report" TO asobeast_app
  USING ("workspaceId" = app_current_workspace());
CREATE POLICY cross_tenant ON "Report" TO asobeast_cross_tenant
  USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON "Dashboard" TO asobeast_app;
ALTER TABLE "Dashboard" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Dashboard" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "Dashboard" TO asobeast_app
  USING ("workspaceId" = app_current_workspace());
CREATE POLICY cross_tenant ON "Dashboard" TO asobeast_cross_tenant
  USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON "DashboardWidget" TO asobeast_app;
ALTER TABLE "DashboardWidget" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DashboardWidget" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "DashboardWidget" TO asobeast_app
  USING ("workspaceId" = app_current_workspace());
CREATE POLICY cross_tenant ON "DashboardWidget" TO asobeast_cross_tenant
  USING (true);
