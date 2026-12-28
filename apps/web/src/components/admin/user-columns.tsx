"use client";

import { useAdminText, type AdminText } from "@/lib/admin-text";
import { createColumnHelper } from "@tanstack/react-table";
import { CheckCircle2, CircleDashed } from "lucide-react";
import type { AdminUser } from "@asobeast/shared";
import { SortableHeader } from "@/components/data-table/SortableHeader";
import type { DataTableFeatures } from "@/components/data-table/table-features";
import { Badge } from "@/components/ui/badge";
import { workspaceListHref } from "@/lib/admin-sections";
import { heldPlanLabel, stageLabel } from "@/lib/admin-stages";
import { WorkspaceName } from "./cells";

const columnHelper = createColumnHelper<DataTableFeatures, AdminUser>();

function Account({ user }: { user: AdminUser }) {
  const { t } = useAdminText();
  return (
    <div className="flex max-w-64 min-w-0 flex-col">
      <span className="flex items-center gap-2">
        <span className="truncate font-medium" translate="no">
          {user.email}
        </span>
        {user.platformOperator ? (
          <Badge variant="secondary">{t("table.operator")}</Badge>
        ) : null}
      </span>
      {user.name ? (
        <span className="truncate text-caption text-muted-foreground">
          {user.name}
        </span>
      ) : null}
    </div>
  );
}

function Confirmation({ confirmed }: { confirmed: boolean }) {
  const { t } = useAdminText();
  const Icon = confirmed ? CheckCircle2 : CircleDashed;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Icon
        aria-hidden
        className={
          confirmed ? "size-4 text-success" : "size-4 text-muted-foreground"
        }
      />
      <span className="max-sm:sr-only">
        {confirmed ? t("table.confirmed") : t("table.notConfirmed")}
      </span>
    </span>
  );
}

function UserStage({ user }: { user: AdminUser }) {
  const text = useAdminText();
  const held = user.workspaceStage ? heldPlanLabel(user.workspacePlan) : null;
  return (
    <div className="flex flex-col">
      <span>{stageLabel(user.workspaceStage, user.workspacePlan, text)}</span>
      {held ? (
        <span className="text-caption text-muted-foreground">{held}</span>
      ) : null}
    </div>
  );
}

export const userColumns = (text: AdminText) => {
  const { t, date } = text;
  return columnHelper.columns([
    columnHelper.accessor("email", {
      id: "email",
      sortFn: "text",
      sortDescFirst: false,
      enableHiding: false,
      header: ({ column }) => (
        <SortableHeader column={column} label={t("table.account")} />
      ),
      cell: ({ row }) => <Account user={row.original} />,
    }),
    columnHelper.accessor("role", {
      id: "role",
      sortFn: "text",
      sortDescFirst: false,
      meta: { label: t("table.role") },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("table.role")} />
      ),
      cell: ({ row }) => (
        <span className="capitalize">
          {row.original.role === "owner" || row.original.role === "member"
            ? t(`table.${row.original.role}`)
            : row.original.role}
        </span>
      ),
    }),
    columnHelper.display({
      id: "confirmed",
      meta: { label: t("table.email"), phone: true },
      header: () => t("table.email"),
      cell: ({ row }) => (
        <Confirmation confirmed={row.original.emailVerified} />
      ),
    }),
    columnHelper.accessor("workspaceName", {
      id: "workspace",
      sortFn: "text",
      sortDescFirst: false,
      meta: { label: t("table.workspace") },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("table.workspace")} />
      ),
      cell: ({ row }) => (
        <WorkspaceName
          name={row.original.workspaceName}
          workspaceId={row.original.workspaceId}
          href={workspaceListHref("apps", row.original.workspaceId)}
          title={t("table.appsIn", { name: row.original.workspaceName })}
        />
      ),
    }),
    columnHelper.accessor(
      (user) => stageLabel(user.workspaceStage, user.workspacePlan, text),
      {
        id: "plan",
        sortFn: "text",
        sortDescFirst: false,
        meta: { label: t("table.stage") },
        header: ({ column }) => (
          <SortableHeader column={column} label={t("table.stage")} />
        ),
        cell: ({ row }) => <UserStage user={row.original} />,
      },
    ),
    columnHelper.accessor("createdAt", {
      id: "joined",
      sortFn: "text",
      sortDescFirst: true,
      meta: { label: t("table.joined") },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("table.joined")} />
      ),
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {date(row.original.createdAt)}
        </span>
      ),
    }),
  ]);
};
