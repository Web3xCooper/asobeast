"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQueryStates } from "nuqs";
import { flexRender, useTable, type ColumnDef } from "@tanstack/react-table";
import type {
  ReportConfig,
  ReportMetric,
  ReportingRow,
} from "@asobeast/shared";
import {
  dataTableFeatures,
  type DataTableFeatures,
} from "@/components/data-table/table-features";
import { SortableHeader } from "@/components/data-table/SortableHeader";
import { GradedNumber } from "@/components/ui/graded";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { grade } from "@/lib/grade";
import { reportingTableParsers } from "@/lib/search-params";
import { isNumericColumn } from "@/lib/table/column-visibility";
import { ariaSort } from "@/lib/table/sorting";
import { dimensionLabels, metricLabels } from "./report-labels";
import { dimensionLabel, valueLabel } from "./report-formats";

export function ReportNumber({
  metric,
  value,
}: {
  metric: ReportMetric;
  value: number | null | undefined;
}) {
  const t = useTranslations("reporting");
  const locale = useLocale();
  if (value == null)
    return (
      <span aria-label={t("missingValue")} className="text-muted-foreground">
        —
      </span>
    );
  const text = valueLabel(metric, value, locale);
  const judged =
    metric === "rating"
      ? grade("rating", value)
      : metric === "metadata"
        ? grade("coverage", 100 * value)
        : null;
  return judged ? (
    <GradedNumber value={text} grade={judged} label={t(metricLabels[metric])} />
  ) : (
    <span>{text}</span>
  );
}

export function ReportResultTable({
  rows,
  config,
  tableId,
  title,
}: {
  rows: ReportingRow[];
  config: ReportConfig;
  tableId: string;
  title: string;
}) {
  const t = useTranslations("reporting");
  const locale = useLocale();
  const [{ reportSort, reportDir }, setSort] = useQueryStates(
    reportingTableParsers,
  );
  const columns = useMemo<ColumnDef<DataTableFeatures, ReportingRow>[]>(
    () => [
      ...config.dimensions.map(
        (dimension): ColumnDef<DataTableFeatures, ReportingRow> => ({
          id: dimension,
          accessorFn: (row) => row.dimensions[dimension],
          header: ({ column }) => (
            <SortableHeader
              column={column}
              label={<span>{t(dimensionLabels[dimension])}</span>}
            />
          ),
          cell: ({ row }) => (
            <span className="wrap-anywhere">
              {dimensionLabel(
                dimension,
                row.original.dimensions[dimension],
                locale,
                t,
              )}
            </span>
          ),
        }),
      ),
      ...config.metrics.map(
        (metric): ColumnDef<DataTableFeatures, ReportingRow> => ({
          id: metric,
          accessorFn: (row) => row.values[metric] ?? undefined,
          sortUndefined: "last",
          meta: { numeric: true },
          header: ({ column }) => (
            <SortableHeader
              column={column}
              label={<span>{t(metricLabels[metric])}</span>}
            />
          ),
          cell: ({ row }) => (
            <ReportNumber metric={metric} value={row.original.values[metric]} />
          ),
        }),
      ),
    ],
    [config.dimensions, config.metrics, locale, t],
  );
  const id = reportSort?.startsWith(`${tableId}:`)
    ? reportSort.slice(tableId.length + 1)
    : undefined;
  const sorting =
    id && columns.some((column) => column.id === id)
      ? [{ id, desc: reportDir === "desc" }]
      : [];
  const table = useTable({
    data: rows,
    columns,
    features: dataTableFeatures,
    state: { sorting },
    enableMultiSort: false,
    onSortingChange: (update) => {
      const [next] = typeof update === "function" ? update(sorting) : update;
      void setSort({
        reportSort: next ? `${tableId}:${next.id}` : null,
        reportDir: next ? (next.desc ? "desc" : "asc") : null,
      });
    },
  });
  return (
    <Table density="compact" scrollFocus="overflow" scrollLabel={title}>
      <TableCaption className="sr-only">{title}</TableCaption>
      <TableHeader>
        {table.getHeaderGroups().map((group) => (
          <TableRow key={group.id}>
            {group.headers.map((header) => (
              <TableHead
                key={header.id}
                numeric={isNumericColumn(header.column.columnDef.meta)}
                aria-sort={ariaSort(header.column.getIsSorted())}
              >
                {flexRender(
                  header.column.columnDef.header,
                  header.getContext(),
                )}
              </TableHead>
            ))}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.map((row) => (
          <TableRow key={row.id}>
            {row.getVisibleCells().map((cell) => (
              <TableCell
                key={cell.id}
                numeric={isNumericColumn(cell.column.columnDef.meta)}
              >
                {flexRender(cell.column.columnDef.cell, cell.getContext())}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
