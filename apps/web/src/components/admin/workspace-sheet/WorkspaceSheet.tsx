"use client";

import { useAdminText } from "@/lib/admin-text";
import { useState } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { SupportWorkspaceDetail } from "@asobeast/shared";
import {
  failedRead,
  InlineQueryError,
} from "@/components/layout/InlineQueryError";
import { WorkspaceBrandingCard } from "@/components/settings/WorkspaceBrandingCard";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { isNotFound } from "@/lib/api";
import { useFocusClaim } from "@/lib/focus-handoff";
import { adminWorkspaceOptions } from "@/lib/queries";
import { workspaceCloseTarget } from "./close-target";
import { WORKSPACE_GONE_FOCUS_KEY } from "./focus-keys";
import { standingOf } from "./workspace-facts";
import { WorkspaceAccessLog } from "./WorkspaceAccessLog";
import { WorkspaceActions } from "./WorkspaceActions";
import { WorkspaceChecks } from "./WorkspaceChecks";
import { WorkspaceFacts } from "./WorkspaceFacts";
import { WorkspaceFailedJobs } from "./WorkspaceFailedJobs";
import { WorkspaceLimits } from "./WorkspaceLimits";

type WorkspaceRead = UseQueryResult<SupportWorkspaceDetail>;

const SHEET_GUTTER = "px-4 pt-4 pr-12 pb-4";

function SheetSkeleton() {
  const { t } = useAdminText();
  return (
    <div
      role="status"
      aria-label={t("loading")}
      className="flex flex-col gap-3 px-4 py-4"
    >
      {Array.from({ length: 4 }).map((_, index) => (
        <Skeleton key={index} className="h-6 w-full" />
      ))}
    </div>
  );
}

function WorkspaceGone({ onClose }: { onClose: () => void }) {
  const { t } = useAdminText();
  const claimFocus = useFocusClaim(WORKSPACE_GONE_FOCUS_KEY);
  return (
    <div className="flex flex-col items-start gap-3 px-4 py-4 text-dense">
      <p>{t("sheet.gone")}</p>
      <Button ref={claimFocus} variant="outline" size="sm" onClick={onClose}>
        {t("sheet.close")}
      </Button>
    </div>
  );
}

function PendingBody({
  read,
  onClose,
}: {
  read: WorkspaceRead;
  onClose: () => void;
}) {
  const { t } = useAdminText();
  if (isNotFound(read.error)) return <WorkspaceGone onClose={onClose} />;
  if (failedRead(read)) {
    return (
      <div className="px-4 py-4">
        <InlineQueryError message={t("sheet.readError")} read={read} />
      </div>
    );
  }
  if (read.fetchStatus === "paused") {
    return (
      <p role="status" className="px-4 py-4 text-dense text-muted-foreground">
        {t("sheet.offline")}
      </p>
    );
  }
  return <SheetSkeleton />;
}

function WorkspaceDetails({
  workspace,
  billing,
}: {
  workspace: SupportWorkspaceDetail;
  billing: boolean;
}) {
  const text = useAdminText();
  return (
    <>
      <SheetHeader className={SHEET_GUTTER}>
        <SheetTitle dir="auto" className="wrap-anywhere">
          {workspace.name}
        </SheetTitle>
        <SheetDescription className="flex flex-wrap gap-x-1">
          <span translate="no" className="wrap-anywhere">
            {workspace.workspaceId}
          </span>
          <span>{`· ${standingOf(workspace, text)}`}</span>
        </SheetDescription>
      </SheetHeader>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pb-6">
        <WorkspaceFacts workspace={workspace} />
        <div className="px-4 py-3">
          <WorkspaceBrandingCard workspaceId={workspace.workspaceId} />
        </div>
        <WorkspaceLimits workspace={workspace} />
        <WorkspaceChecks days={workspace.runHistory} />
        <WorkspaceFailedJobs
          jobs={workspace.failedJobs}
          unavailable={workspace.failedJobsUnavailable === true}
        />
        <WorkspaceAccessLog entries={workspace.recentAccess} />
        <WorkspaceActions workspace={workspace} billing={billing} />
      </div>
    </>
  );
}

function WorkspaceSheetBody({
  workspaceId,
  billing,
  onClose,
}: {
  workspaceId: string;
  billing: boolean;
  onClose: () => void;
}) {
  const { t } = useAdminText();
  const read = useQuery({
    ...adminWorkspaceOptions(workspaceId),
    enabled: workspaceId !== "",
  });

  if (read.data && !isNotFound(read.error)) {
    return <WorkspaceDetails workspace={read.data} billing={billing} />;
  }
  return (
    <>
      <SheetHeader className={SHEET_GUTTER}>
        <SheetTitle>{t("sheet.workspace")}</SheetTitle>
        <SheetDescription>{t("sheet.details")}</SheetDescription>
      </SheetHeader>
      <PendingBody read={read} onClose={onClose} />
    </>
  );
}

export function WorkspaceSheet({
  shownId,
  billing,
  onClose,
}: {
  shownId: string;
  billing: boolean;
  onClose: () => void;
}) {
  const { t } = useAdminText();
  const [lastId, setLastId] = useState(shownId);
  if (shownId !== "" && shownId !== lastId) setLastId(shownId);

  return (
    <Sheet
      open={shownId !== ""}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent
        side="right"
        className="w-full gap-0 p-0 sm:max-w-xl"
        onCloseAutoFocus={(event) => {
          const target = workspaceCloseTarget(
            document,
            lastId,
            t("list.workspace.search"),
          );
          if (!target) return;
          event.preventDefault();
          target.focus();
        }}
      >
        <WorkspaceSheetBody
          workspaceId={lastId}
          billing={billing}
          onClose={onClose}
        />
      </SheetContent>
    </Sheet>
  );
}
