BEGIN;

-- CreateTable
CREATE TABLE "WorkspaceBranding" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(80),
    "logo" BYTEA,

    CONSTRAINT "WorkspaceBranding_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "WorkspaceBranding" ADD CONSTRAINT "WorkspaceBranding_id_fkey" FOREIGN KEY ("id") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WorkspaceBranding" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "WorkspaceBranding" TO asobeast_app
  USING ("id" = app_current_workspace());
CREATE POLICY cross_tenant ON "WorkspaceBranding" TO asobeast_cross_tenant
  USING (true);

COMMIT;
