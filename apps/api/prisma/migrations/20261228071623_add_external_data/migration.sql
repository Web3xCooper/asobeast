CREATE TYPE "ExternalDataConnectionStatus" AS ENUM ('active', 'rejected', 'disconnected');

CREATE TYPE "ExternalDataSource" AS ENUM ('apptweak');

CREATE TYPE "ExternalDataDevice" AS ENUM ('iphone', 'ipad', 'android');

CREATE TYPE "ExternalDataMetric" AS ENUM ('volume', 'difficulty', 'rank', 'suggested_keywords');

CREATE TYPE "ExternalDataEndpoint" AS ENUM ('balance', 'workspaces', 'followed_apps_and_competitors', 'keyword_lists', 'keyword_metrics', 'keyword_rankings', 'keyword_suggestions');

CREATE TYPE "ExternalDataUsageKind" AS ENUM ('refresh', 'request');

CREATE TYPE "ExternalDataUsageStatus" AS ENUM ('estimated', 'queued', 'running', 'reserved', 'completed', 'partial', 'failed', 'cancelled', 'reconciliation_required');

CREATE TYPE "ExternalDataChargeType" AS ENUM ('free', 'credits', 'thread');

CREATE TABLE "ExternalDataConnection" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "status" "ExternalDataConnectionStatus" NOT NULL DEFAULT 'active',
    "credentialCiphertext" TEXT,
    "credentialFingerprint" TEXT NOT NULL,
    "credentialVersion" INTEGER NOT NULL DEFAULT 1,
    "accountRef" TEXT,
    "balanceMonthlyCredits" DECIMAL(18,6),
    "balanceExtraCredits" DECIMAL(18,6),
    "balanceCheckedAt" TIMESTAMP(3),
    "nextRenewalAt" TIMESTAMP(3),
    "lastSyncedAt" TIMESTAMP(3),
    "lastErrorCode" TEXT,
    "verifiedAt" TIMESTAMP(3) NOT NULL,
    "disconnectedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExternalDataConnection_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExternalDataSnapshot" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "appId" TEXT,
    "store" "Store" NOT NULL,
    "country" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "device" "ExternalDataDevice" NOT NULL,
    "keyword" TEXT,
    "metric" "ExternalDataMetric" NOT NULL,
    "source" "ExternalDataSource" NOT NULL DEFAULT 'apptweak',
    "endpoint" "ExternalDataEndpoint" NOT NULL,
    "cacheKey" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "dataDate" DATE,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "value" JSONB NOT NULL,
    "raw" JSONB,

    CONSTRAINT "ExternalDataSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExternalDataOverride" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "snapshotId" TEXT NOT NULL,
    "adoptedByUserId" TEXT NOT NULL,
    "adoptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExternalDataOverride_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExternalDataUsage" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "credentialVersion" INTEGER NOT NULL,
    "refreshId" TEXT,
    "actorUserId" TEXT NOT NULL,
    "appIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "snapshotIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "kind" "ExternalDataUsageKind" NOT NULL,
    "status" "ExternalDataUsageStatus" NOT NULL,
    "endpoint" "ExternalDataEndpoint",
    "chargeType" "ExternalDataChargeType",
    "cacheHit" BOOLEAN,
    "parameters" JSONB,
    "priceVersion" TEXT,
    "estimatedCredits" DECIMAL(18,6) NOT NULL DEFAULT 0,
    "reservedCredits" DECIMAL(18,6) NOT NULL DEFAULT 0,
    "actualCredits" DECIMAL(18,6),
    "estimateExpiresAt" TIMESTAMP(3),
    "confirmedAt" TIMESTAMP(3),
    "reservedAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "settledAt" TIMESTAMP(3),
    "durationMs" INTEGER,
    "errorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExternalDataUsage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExternalDataBudget" (
    "workspaceId" TEXT NOT NULL,
    "activeConnectionId" TEXT,
    "paidCallsPaused" BOOLEAN NOT NULL DEFAULT false,
    "volumeEnabled" BOOLEAN NOT NULL DEFAULT false,
    "difficultyEnabled" BOOLEAN NOT NULL DEFAULT false,
    "keywordRankingsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "keywordSuggestionsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "downloadEstimatesEnabled" BOOLEAN NOT NULL DEFAULT false,
    "revenueEstimatesEnabled" BOOLEAN NOT NULL DEFAULT false,
    "perRequestCredits" DECIMAL(18,6) NOT NULL DEFAULT 20,
    "dailyCredits" DECIMAL(18,6) NOT NULL DEFAULT 50,
    "monthlyCredits" DECIMAL(18,6) NOT NULL DEFAULT 500,
    "minimumBalanceCredits" DECIMAL(18,6),
    "dailyWarningPercent" INTEGER NOT NULL DEFAULT 80,
    "keywordMetricsTtlSeconds" INTEGER NOT NULL DEFAULT 604800,
    "keywordRankingsTtlSeconds" INTEGER NOT NULL DEFAULT 86400,
    "keywordSuggestionsTtlSeconds" INTEGER NOT NULL DEFAULT 604800,
    "emptyResultTtlSeconds" INTEGER NOT NULL DEFAULT 86400,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExternalDataBudget_pkey" PRIMARY KEY ("workspaceId")
);

CREATE INDEX "ExternalDataConnection_workspaceId_idx" ON "ExternalDataConnection"("workspaceId");

CREATE UNIQUE INDEX "ExternalDataConnection_id_workspaceId_key" ON "ExternalDataConnection"("id", "workspaceId");

CREATE INDEX "ExternalDataSnapshot_cache_idx" ON "ExternalDataSnapshot"("workspaceId", "connectionId", "cacheKey", "fetchedAt" DESC);

CREATE INDEX "ExternalDataSnapshot_market_keyword_idx" ON "ExternalDataSnapshot"("workspaceId", "connectionId", "store", "country", "language", "device", "metric", "keyword", "dataDate" DESC);

CREATE INDEX "ExternalDataSnapshot_app_market_idx" ON "ExternalDataSnapshot"("workspaceId", "connectionId", "appId", "country", "metric", "dataDate" DESC);

CREATE INDEX "ExternalDataSnapshot_appId_workspaceId_idx" ON "ExternalDataSnapshot"("appId", "workspaceId");

CREATE UNIQUE INDEX "ExternalDataSnapshot_override_target_key" ON "ExternalDataSnapshot"("id", "workspaceId", "connectionId", "scopeKey");

CREATE INDEX "ExternalDataOverride_snapshot_idx" ON "ExternalDataOverride"("snapshotId", "workspaceId", "connectionId", "scopeKey");

CREATE UNIQUE INDEX "ExternalDataOverride_workspaceId_connectionId_scopeKey_key" ON "ExternalDataOverride"("workspaceId", "connectionId", "scopeKey");

CREATE INDEX "ExternalDataUsage_workspaceId_createdAt_id_idx" ON "ExternalDataUsage"("workspaceId", "createdAt" DESC, "id");

CREATE INDEX "ExternalDataUsage_workspaceId_kind_reservedAt_idx" ON "ExternalDataUsage"("workspaceId", "kind", "reservedAt");

CREATE INDEX "ExternalDataUsage_connectionId_workspaceId_idx" ON "ExternalDataUsage"("connectionId", "workspaceId");

CREATE INDEX "ExternalDataUsage_refreshId_workspaceId_connectionId_idx" ON "ExternalDataUsage"("refreshId", "workspaceId", "connectionId");

CREATE INDEX "ExternalDataUsage_appIds_idx" ON "ExternalDataUsage" USING GIN ("appIds");

CREATE UNIQUE INDEX "ExternalDataUsage_id_workspaceId_connectionId_key" ON "ExternalDataUsage"("id", "workspaceId", "connectionId");

CREATE UNIQUE INDEX "ExternalDataBudget_activeConnectionId_workspaceId_key" ON "ExternalDataBudget"("activeConnectionId", "workspaceId");

ALTER TABLE "ExternalDataConnection" ADD CONSTRAINT "ExternalDataConnection_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ExternalDataSnapshot" ADD CONSTRAINT "ExternalDataSnapshot_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ExternalDataSnapshot" ADD CONSTRAINT "ExternalDataSnapshot_connectionId_workspaceId_fkey" FOREIGN KEY ("connectionId", "workspaceId") REFERENCES "ExternalDataConnection"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ExternalDataSnapshot" ADD CONSTRAINT "ExternalDataSnapshot_appId_workspaceId_fkey" FOREIGN KEY ("appId", "workspaceId") REFERENCES "App"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ExternalDataOverride" ADD CONSTRAINT "ExternalDataOverride_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ExternalDataOverride" ADD CONSTRAINT "ExternalDataOverride_snapshotId_workspaceId_connectionId_s_fkey" FOREIGN KEY ("snapshotId", "workspaceId", "connectionId", "scopeKey") REFERENCES "ExternalDataSnapshot"("id", "workspaceId", "connectionId", "scopeKey") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ExternalDataUsage" ADD CONSTRAINT "ExternalDataUsage_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ExternalDataUsage" ADD CONSTRAINT "ExternalDataUsage_connectionId_workspaceId_fkey" FOREIGN KEY ("connectionId", "workspaceId") REFERENCES "ExternalDataConnection"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ExternalDataUsage" ADD CONSTRAINT "ExternalDataUsage_refreshId_workspaceId_connectionId_fkey" FOREIGN KEY ("refreshId", "workspaceId", "connectionId") REFERENCES "ExternalDataUsage"("id", "workspaceId", "connectionId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ExternalDataBudget" ADD CONSTRAINT "ExternalDataBudget_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ExternalDataBudget" ADD CONSTRAINT "ExternalDataBudget_activeConnectionId_workspaceId_fkey" FOREIGN KEY ("activeConnectionId", "workspaceId") REFERENCES "ExternalDataConnection"("id", "workspaceId") ON DELETE NO ACTION ON UPDATE CASCADE;

ALTER TABLE "ExternalDataBudget" ADD CONSTRAINT "ExternalDataBudget_mvp_estimates_disabled"
  CHECK (NOT "downloadEstimatesEnabled" AND NOT "revenueEstimatesEnabled");

ALTER TABLE "ExternalDataConnection" ADD CONSTRAINT "ExternalDataConnection_disconnected_credential_removed"
  CHECK (("status" = 'disconnected') = ("credentialCiphertext" IS NULL));

ALTER TABLE "ExternalDataSnapshot" ADD CONSTRAINT "ExternalDataSnapshot_metric_scope"
  CHECK (("metric" IN ('volume', 'difficulty') AND "appId" IS NULL AND "keyword" IS NOT NULL)
      OR ("metric" = 'rank' AND "appId" IS NOT NULL AND "keyword" IS NOT NULL)
      OR ("metric" = 'suggested_keywords' AND "appId" IS NOT NULL AND "keyword" IS NULL));

GRANT SELECT, INSERT, UPDATE, DELETE ON "ExternalDataBudget" TO asobeast_app;
ALTER TABLE "ExternalDataBudget" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ExternalDataBudget" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "ExternalDataBudget" TO asobeast_app
  USING ("workspaceId" = app_current_workspace());
CREATE POLICY cross_tenant ON "ExternalDataBudget" TO asobeast_cross_tenant
  USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON "ExternalDataConnection" TO asobeast_app;
ALTER TABLE "ExternalDataConnection" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ExternalDataConnection" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "ExternalDataConnection" TO asobeast_app
  USING ("workspaceId" = app_current_workspace());
CREATE POLICY cross_tenant ON "ExternalDataConnection" TO asobeast_cross_tenant
  USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON "ExternalDataOverride" TO asobeast_app;
ALTER TABLE "ExternalDataOverride" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ExternalDataOverride" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "ExternalDataOverride" TO asobeast_app
  USING ("workspaceId" = app_current_workspace());
CREATE POLICY cross_tenant ON "ExternalDataOverride" TO asobeast_cross_tenant
  USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON "ExternalDataSnapshot" TO asobeast_app;
ALTER TABLE "ExternalDataSnapshot" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ExternalDataSnapshot" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "ExternalDataSnapshot" TO asobeast_app
  USING ("workspaceId" = app_current_workspace());
CREATE POLICY cross_tenant ON "ExternalDataSnapshot" TO asobeast_cross_tenant
  USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON "ExternalDataUsage" TO asobeast_app;
ALTER TABLE "ExternalDataUsage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ExternalDataUsage" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "ExternalDataUsage" TO asobeast_app
  USING ("workspaceId" = app_current_workspace());
CREATE POLICY cross_tenant ON "ExternalDataUsage" TO asobeast_cross_tenant
  USING (true);
