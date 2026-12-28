"use client";

import { useAdminText, type AdminText } from "@/lib/admin-text";
import { useContext } from "react";
import Link from "next/link";
import { createColumnHelper } from "@tanstack/react-table";
import type { SupportWorkspaceSummary } from "@asobeast/shared";
import { SortableHeader } from "@/components/data-table/SortableHeader";
import type { DataTableFeatures } from "@/components/data-table/table-features";
import { Badge } from "@/components/ui/badge";
import { workspaceListHref } from "@/lib/admin-sections";
import { heldPlanLabel, stageLabel } from "@/lib/admin-stages";
import { NUMBER_SORT, WorkspaceName } from "./cells";
import { WorkspaceSheetContext } from "./workspace-sheet/workspace-sheet-context";

const columnHelper = createColumnHelper<
  DataTableFeatures,
  SupportWorkspaceSummary
>();

function StatePills({ workspace }: { workspace: SupportWorkspaceSummary }) {
  const { t, date } = useAdminText();
  const renews =
    workspace.stage === "trialing" ||
    workspace.stage === "paying" ||
    workspace.stage === "payment-failed";
  return (
    <span className="flex flex-wrap gap-1">
      {workspace.stage === "payment-failed" ? (
        <Badge variant="destructive">{t("table.failed")}</Badge>
      ) : null}
      {workspace.stage === "trialing" && workspace.trialEndsAt ? (
        <Badge variant="flat">
          {t("table.trialEnd", { day: date(workspace.trialEndsAt) })}
        </Badge>
      ) : null}
      {renews && workspace.cancelAtPeriodEnd && workspace.planExpiresAt ? (
        <Badge variant="warning">
          {t("table.canceling", { day: date(workspace.planExpiresAt) })}
        </Badge>
      ) : null}
      {workspace.suspendedAt ? (
        <Badge
          variant="destructive"
          title={workspace.suspendedReason ?? undefined}
        >
          {t("table.suspended")}
        </Badge>
      ) : null}
      {workspace.deletionDueAt ? (
        <Badge
          variant="destructive"
          title={
            workspace.deletionRequestedBy && workspace.deletionRequestedAt
              ? t("table.requested", {
                  by: workspace.deletionRequestedBy,
                  day: date(workspace.deletionRequestedAt),
                })
              : undefined
          }
        >
          {t("table.deletes", { day: date(workspace.deletionDueAt) })}
        </Badge>
      ) : null}
    </span>
  );
}

function WorkspaceStanding({
  workspace,
}: {
  workspace: SupportWorkspaceSummary;
}) {
  const text = useAdminText();
  const { t } = text;
  const stage = workspace.stage;
  const named = stage !== "self-hosted" && stage !== "payment-failed";
  const held = stage ? heldPlanLabel(workspace.plan) : null;
  return (
    <div className="flex max-w-64 flex-col items-start gap-1">
      {named ? (
        <span>
          {held
            ? `${stageLabel(stage, workspace.plan, text)} · ${held}`
            : stageLabel(stage, workspace.plan, text)}
        </span>
      ) : null}
      <StatePills workspace={workspace} />
      {workspace.suspendedReason ? (
        <span className="text-caption wrap-anywhere text-muted-foreground">
          {workspace.suspendedReason}
        </span>
      ) : null}
      {workspace.deletionRequestedBy ? (
        <span className="text-caption wrap-anywhere text-muted-foreground">
          {t("table.by", { by: workspace.deletionRequestedBy })}
        </span>
      ) : null}
    </div>
  );
}

function WorkspaceNameCell({
  workspace,
}: {
  workspace: SupportWorkspaceSummary;
}) {
  const openSheet = useContext(WorkspaceSheetContext);
  return openSheet ? (
    <WorkspaceName
      name={workspace.name}
      workspaceId={workspace.workspaceId}
      onOpen={() => openSheet(workspace.workspaceId)}
    />
  ) : (
    <WorkspaceName name={workspace.name} workspaceId={workspace.workspaceId} />
  );
}

export const workspaceColumns = (text: AdminText) => {
  const { t, n, date, count } = text;
  return columnHelper.columns([
    columnHelper.accessor("name", {
      id: "name",
      sortFn: "text",
      sortDescFirst: false,
      enableHiding: false,
      header: ({ column }) => (
        <SortableHeader column={column} label={t("table.workspace")} />
      ),
      cell: ({ row }) => <WorkspaceNameCell workspace={row.original} />,
    }),
    columnHelper.accessor(
      (workspace) => stageLabel(workspace.stage, workspace.plan, text),
      {
        id: "plan",
        sortFn: "text",
        sortDescFirst: false,
        meta: { label: t("table.stage"), phone: true },
        header: ({ column }) => (
          <SortableHeader column={column} label={t("table.stage")} />
        ),
        cell: ({ row }) => <WorkspaceStanding workspace={row.original} />,
      },
    ),
    columnHelper.accessor("members", {
      id: "members",
      ...NUMBER_SORT,
      meta: { label: t("table.members"), numeric: true },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("table.members")} />
      ),
      cell: ({ row }) => (
        <Link
          href={workspaceListHref("users", row.original.workspaceId)}
          aria-label={t("table.membersLink", {
            ...count(row.original.members),
            name: row.original.name,
          })}
          className="numeric link-underline"
        >
          {n(row.original.members)}
        </Link>
      ),
    }),
    columnHelper.accessor("apps", {
      id: "apps",
      ...NUMBER_SORT,
      meta: { label: t("table.apps"), numeric: true },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("table.apps")} />
      ),
      cell: ({ row }) => (
        <div className="flex flex-col">
          <Link
            href={workspaceListHref("apps", row.original.workspaceId)}
            aria-label={t("table.appsLink", {
              ...count(row.original.apps),
              name: row.original.name,
            })}
            className="numeric link-underline"
          >
            {n(row.original.apps)}
          </Link>
          <span className="text-caption whitespace-nowrap text-muted-foreground">
            {t("overview.competitors", count(row.original.competitors))}
          </span>
        </div>
      ),
    }),
    columnHelper.accessor("keywordMarkets", {
      id: "keywordMarkets",
      ...NUMBER_SORT,
      meta: { label: t("table.markets"), numeric: true },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("table.markets")} />
      ),
      cell: ({ row }) => (
        <span className="numeric">{n(row.original.keywordMarkets)}</span>
      ),
    }),
    columnHelper.accessor("createdAt", {
      id: "created",
      sortFn: "text",
      sortDescFirst: true,
      meta: { label: t("table.created") },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("table.created")} />
      ),
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {date(row.original.createdAt)}
        </span>
      ),
    }),
  ]);
};
