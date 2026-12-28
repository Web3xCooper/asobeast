"use client";

import { useAdminText, type AdminText } from "@/lib/admin-text";
import { createColumnHelper } from "@tanstack/react-table";
import type { AdminApp } from "@asobeast/shared";
import { AppIcon } from "@/components/AppIcon";
import { SortableHeader } from "@/components/data-table/SortableHeader";
import type { DataTableFeatures } from "@/components/data-table/table-features";
import { workspaceListHref } from "@/lib/admin-sections";
import { formatCountryForLocale, storeLabel } from "@/lib/format";
import { AppCheckbox } from "./AppSelection";
import { NUMBER_SORT, WorkspaceName } from "./cells";

const columnHelper = createColumnHelper<DataTableFeatures, AdminApp>();

function AppName({ app }: { app: AdminApp }) {
  const { t } = useAdminText();
  return (
    <div className="flex max-w-64 min-w-0 items-center gap-3">
      <AppIcon src={app.iconUrl} size={32} />
      <div className="flex min-w-0 flex-col">
        <span className="truncate font-medium">
          {app.name ?? t("table.untitled")}
        </span>
        <span
          className="truncate text-caption text-muted-foreground"
          translate="no"
        >
          {app.storeAppId}
        </span>
      </div>
    </div>
  );
}

export const appColumns = (text: AdminText) => {
  const { t, n, date, locale } = text;
  return columnHelper.columns([
    columnHelper.display({
      id: "select",
      enableHiding: false,
      enableSorting: false,
      header: () => <AppCheckbox />,
      cell: ({ row }) => <AppCheckbox app={row.original} />,
    }),
    columnHelper.accessor((app) => app.name ?? "", {
      id: "name",
      sortFn: "text",
      sortDescFirst: false,
      enableHiding: false,
      header: ({ column }) => (
        <SortableHeader column={column} label={t("table.app")} />
      ),
      cell: ({ row }) => <AppName app={row.original} />,
    }),
    columnHelper.accessor((app) => storeLabel(app.store), {
      id: "store",
      sortFn: "text",
      sortDescFirst: false,
      meta: { label: t("table.store"), phone: true },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("table.store")} />
      ),
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap">{getValue()}</span>
      ),
    }),
    columnHelper.accessor(
      (app) => formatCountryForLocale(app.country, locale),
      {
        id: "market",
        sortFn: "text",
        sortDescFirst: false,
        meta: { label: t("table.home") },
        header: ({ column }) => (
          <SortableHeader column={column} label={t("table.home")} />
        ),
        cell: ({ getValue }) => (
          <span className="whitespace-nowrap">{getValue()}</span>
        ),
      },
    ),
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
          href={workspaceListHref("users", row.original.workspaceId)}
          title={t("table.accountsIn", { name: row.original.workspaceName })}
        />
      ),
    }),
    columnHelper.accessor("competitors", {
      id: "competitors",
      ...NUMBER_SORT,
      meta: { label: t("table.competitors"), numeric: true },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("table.competitors")} />
      ),
      cell: ({ getValue }) => <span className="numeric">{n(getValue())}</span>,
    }),
    columnHelper.accessor("keywordMarkets", {
      id: "keywordMarkets",
      ...NUMBER_SORT,
      meta: { label: t("table.markets"), numeric: true },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("table.markets")} />
      ),
      cell: ({ getValue }) => <span className="numeric">{n(getValue())}</span>,
    }),
    columnHelper.accessor("createdAt", {
      id: "added",
      sortFn: "text",
      sortDescFirst: true,
      meta: { label: t("table.added") },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("table.added")} />
      ),
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap">{date(getValue())}</span>
      ),
    }),
  ]);
};
