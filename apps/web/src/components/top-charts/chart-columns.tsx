"use client";

import { createColumnHelper } from "@tanstack/react-table";
import type { ChartEntryItem } from "@asobeast/shared";
import { AppIcon } from "@/components/AppIcon";
import { SortableHeader } from "@/components/data-table/SortableHeader";
import type { DataTableFeatures } from "@/components/data-table/table-features";
import { movementSortValue } from "./movement";
import { ChartMovementCell } from "./ChartMovementCell";
import type { ChartRowContext } from "./chart-actions";
import type { ChartCopy } from "./chart-copy";
import { RowActions } from "./RowActions";

const columnHelper = createColumnHelper<DataTableFeatures, ChartEntryItem>();

function PriceCell({ free, t }: { free: boolean | null; t: ChartCopy["t"] }) {
  if (free === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className={free ? "text-muted-foreground" : undefined}>
      {t(free ? "free" : "paid")}
    </span>
  );
}

function genreColumn(label: string) {
  return columnHelper.accessor((row) => row.genreName ?? "", {
    id: "genre",
    sortFn: "text",
    meta: { label },
    header: ({ column }) => <SortableHeader column={column} label={label} />,
    cell: ({ row }) =>
      row.original.genreName ?? (
        <span className="text-muted-foreground">—</span>
      ),
  });
}

function priceColumn(t: ChartCopy["t"]) {
  const label = t("price");
  return columnHelper.display({
    id: "price",
    meta: { label },
    header: () => label,
    cell: ({ row }) => <PriceCell free={row.original.free} t={t} />,
  });
}

export function chartColumns(
  period: string,
  context: ChartRowContext,
  { withGenre, withPrice }: { withGenre: boolean; withPrice: boolean },
  { t, number }: ChartCopy,
) {
  return columnHelper.columns([
    columnHelper.accessor("position", {
      id: "position",
      sortFn: "basic",
      sortDescFirst: false,
      enableHiding: false,
      meta: { phone: true, numeric: true },
      header: ({ column }) => <SortableHeader column={column} label="#" />,
      cell: ({ row }) => (
        <span className="numeric">{number(row.original.position)}</span>
      ),
    }),
    columnHelper.accessor(movementSortValue, {
      id: "movement",
      sortFn: "basic",
      sortDescFirst: false,
      enableHiding: false,
      meta: { label: t("change"), phone: true, numeric: true },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("change")} />
      ),
      cell: ({ row }) => (
        <ChartMovementCell entry={row.original} period={period} />
      ),
    }),
    columnHelper.accessor("title", {
      id: "app",
      sortFn: "text",
      sortDescFirst: false,
      enableHiding: false,
      meta: { phone: true },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("app")} />
      ),
      cell: ({ row }) => (
        <div className="flex min-w-0 items-center gap-3">
          <AppIcon src={row.original.iconUrl} size={24} />
          <div className="flex min-w-0 flex-col">
            <span className="font-medium" translate="no">
              <bdi>{row.original.title}</bdi>
            </span>
            {row.original.developer ? (
              <span className="text-tick text-faint-foreground">
                {row.original.developer}
              </span>
            ) : null}
          </div>
        </div>
      ),
    }),
    ...(withGenre ? [genreColumn(t("category"))] : []),
    ...(withPrice ? [priceColumn(t)] : []),
    columnHelper.display({
      id: "actions",
      enableHiding: false,
      header: () => <span className="sr-only">{t("rowActions")}</span>,
      cell: ({ row }) => <RowActions entry={row.original} context={context} />,
    }),
  ]);
}
