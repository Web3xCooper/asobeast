-- AlterTable
ALTER TABLE "ExternalDataBudget" ADD COLUMN     "csvConnectionId" TEXT;

-- CreateIndex
CREATE INDEX "ExternalDataBudget_csvConnectionId_workspaceId_idx" ON "ExternalDataBudget"("csvConnectionId", "workspaceId");

-- AddForeignKey
ALTER TABLE "ExternalDataBudget" ADD CONSTRAINT "ExternalDataBudget_csvConnectionId_workspaceId_fkey" FOREIGN KEY ("csvConnectionId", "workspaceId") REFERENCES "ExternalDataConnection"("id", "workspaceId") ON DELETE NO ACTION ON UPDATE CASCADE;
