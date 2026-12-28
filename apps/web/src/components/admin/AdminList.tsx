"use client";

import { useAdminText } from "@/lib/admin-text";
import type { ReactNode } from "react";
import type { RowData, Table as TableInstance } from "@tanstack/react-table";
import type { Options } from "nuqs";
import { ColumnMenu } from "@/components/data-table/ColumnMenu";
import {
  FilterChips,
  type FilterChip,
} from "@/components/data-table/FilterChips";
import { FilteredEmpty } from "@/components/data-table/FilteredEmpty";
import { SearchInput } from "@/components/data-table/SearchInput";
import type { DataTableFeatures } from "@/components/data-table/table-features";
import { PANEL_BLEED } from "@/components/layout/panel-classes";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import type { AdminNoun } from "./admin-search";
import { EmptyState } from "@/components/ui/empty-state";
import { useTranslations } from "next-intl";
import { AdminTable } from "./AdminTable";
import { ListLimitNote } from "./ListLimitNote";
import { PLAN_COLUMN } from "./useAdminTable";

export function AdminList<TData extends RowData>({
  table,
  caption,
  noun,
  loaded,
  total,
  billing,
  search,
  onSearch,
  chips = [],
  onClearFilters,
  filters,
  actions,
  pagination,
  reads,
  billingColumns = [PLAN_COLUMN],
}: {
  table: TableInstance<DataTableFeatures, TData>;
  caption: string;
  noun: AdminNoun;
  loaded: number;
  total: number;
  billing: boolean;
  search: string;
  onSearch: (value: string, options: Options) => void;
  chips?: readonly FilterChip[];
  onClearFilters: () => void;
  filters?: ReactNode;
  actions?: ReactNode;
  pagination?: { start: number; end: number; controls: ReactNode };
  reads: string;
  billingColumns?: readonly string[];
}) {
  const { t, n } = useAdminText();
  const shared = useTranslations("workspace.topCharts");
  const shown = table.getRowModel().rows.length;
  const filtered = search !== "" || chips.length > 0;
  const hideable = table
    .getAllLeafColumns()
    .filter((column) => billing || !billingColumns.includes(column.id));

  return (
    <div
      data-app-list={noun === "app" ? "" : undefined}
      className="flex min-w-0 flex-col gap-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          label={t(`list.${noun}.search`)}
          clearLabel={shared("clearSearch")}
          value={search}
          onSearch={onSearch}
        />
        {filters}
        <div className="ml-auto flex items-center gap-3">
          <ColumnMenu columns={hideable} triggerLabel={shared("columns")} />
        </div>
      </div>
      <FilterChips chips={chips} onClearAll={onClearFilters} />
      <ListLimitNote shown={loaded} total={total} noun={noun} />
      {actions}
      <Card className="min-w-0">
        <CardContent className={PANEL_BLEED}>
          {shown > 0 ? (
            <AdminTable range={pagination} table={table} caption={caption} />
          ) : filtered ? (
            <FilteredEmpty
              title={t(`list.${noun}.filtered`)}
              body={t("table.filterEmpty")}
              clearLabel={shared("clearFilters")}
              onClear={onClearFilters}
            />
          ) : (
            <EmptyState title={t(`list.${noun}.empty`)} />
          )}
        </CardContent>
        <CardFooter className="flex-wrap justify-between">
          <span aria-live="polite">
            {t(`list.${noun}.rows`, {
              shown: n(shown),
              total: n(loaded),
              count: loaded,
            })}
          </span>
          {pagination?.controls}
          <span>{reads}</span>
        </CardFooter>
      </Card>
    </div>
  );
}
