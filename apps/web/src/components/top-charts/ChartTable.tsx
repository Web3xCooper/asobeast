"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  flexRender,
  useTable,
  type Table as TableInstance,
} from "@tanstack/react-table";
import { useQueryStates } from "nuqs";
import type {
  AppListItem,
  ChartCaptureSummary,
  ChartEntryItem,
  ChartPage,
} from "@asobeast/shared";
import { ColumnMenu } from "@/components/data-table/ColumnMenu";
import { FilteredEmpty } from "@/components/data-table/FilteredEmpty";
import { SearchInput } from "@/components/data-table/SearchInput";
import {
  dataTableFeatures,
  type DataTableFeatures,
} from "@/components/data-table/table-features";
import { useStoredColumnVisibility } from "@/components/data-table/useStoredColumnVisibility";
import { useUrlSorting } from "@/components/data-table/useUrlSorting";
import {
  PANEL_ACTION,
  PANEL_BLEED,
  PANEL_HEADER,
} from "@/components/layout/panel-classes";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsOption } from "@/components/ui/tabs";
import { PhraseText } from "@/components/layout/LocalTime";
import { formatDay, formatDayMonth, formatNumber } from "@/lib/format";
import type { Phrase } from "@/lib/moment-phrase";
import { chartCopyFor, type ChartCopy } from "./chart-copy";
import { captureMarker, capturePhrase } from "./chart-column-rows";
import { chartTableParsers, type ChartTableView } from "@/lib/search-params";
import { numericProps } from "@/lib/table/column-visibility";
import { ariaSort } from "@/lib/table/sorting";
import { cn } from "@/lib/utils";
import { rowContextOf } from "./chart-actions";
import { chartColumns } from "./chart-columns";
import { ChartHistory } from "./ChartHistory";
import { categoryTitle } from "./chart-params";
import { HISTORY_APPS, historyDates, historyReady } from "./chart-summary";
import { compareLabel } from "./movement";
import { OWN_ROW_BAR } from "./RowActions";

const TABLE_VIEWS = [
  { id: "rows", label: "table" },
  { id: "history", label: "history" },
] as const satisfies ReadonlyArray<{ id: ChartTableView; label: string }>;

function footerLine(
  page: ChartPage & { capture: ChartCaptureSummary },
  { t, number, locale }: ChartCopy,
): Phrase {
  return capturePhrase(
    t.markup("tableCapture", {
      total: number(page.entries.length),
      count: page.entries.length,
      moment: captureMarker,
      compared: page.comparison ? "yes" : "no",
      day: page.comparison ? formatDayMonth(page.comparison.date, locale) : "",
    }),
    page.capture.capturedAt,
  );
}

type ChartRowsTable = TableInstance<DataTableFeatures, ChartEntryItem>;

function ChartRows({
  table,
  caption,
  isOwn,
  onClear,
}: {
  table: ChartRowsTable;
  caption: string;
  isOwn: (storeAppId: string) => boolean;
  onClear: () => void;
}) {
  const translate = useTranslations("workspace.topCharts");
  const rows = table.getRowModel().rows;
  return (
    <Table>
      <TableCaption className="sr-only">{caption}</TableCaption>
      <TableHeader>
        {table.getHeaderGroups().map((headerGroup) => (
          <TableRow key={headerGroup.id}>
            {headerGroup.headers.map((header) => (
              <TableHead
                key={header.id}
                aria-sort={ariaSort(header.column.getIsSorted())}
                {...numericProps(header.column)}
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
        {rows.length === 0 ? (
          <TableRow>
            <TableCell colSpan={table.getVisibleLeafColumns().length}>
              <FilteredEmpty
                title={translate("noAppsMatchThisSearch")}
                clearLabel={translate("clearFilters")}
                onClear={onClear}
              />
            </TableCell>
          </TableRow>
        ) : null}
        {rows.map((row) => (
          <TableRow key={row.id}>
            {row.getVisibleCells().map((cell, index) => (
              <TableCell
                key={cell.id}
                className={
                  index === 0 && isOwn(row.id) ? OWN_ROW_BAR : undefined
                }
                {...numericProps(cell.column)}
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

export function ChartTable({
  page,
  apps,
}: {
  page: ChartPage & { capture: ChartCaptureSummary };
  apps: readonly AppListItem[];
}) {
  const locale = useLocale();
  const translate = useTranslations("workspace.topCharts");
  const [params, setParams] = useQueryStates(chartTableParsers);
  const copy = useMemo(
    () => chartCopyFor(translate, locale),
    [translate, locale],
  );
  const period = compareLabel(page.compare, page.comparison, copy);
  const context = useMemo(
    () => rowContextOf({ chart: page.chart, apps: page.apps }, apps),
    [page.chart, page.apps, apps],
  );
  const withGenre = page.entries.some((entry) => entry.genreName !== null);
  const withPrice = page.chart.collection !== "free";
  const columns = useMemo(
    () => chartColumns(period, context, { withGenre, withPrice }, copy),
    [period, context, withGenre, withPrice, copy],
  );
  const [visibility, setVisibility] = useStoredColumnVisibility(
    "top-chart",
    columns,
  );
  const { sorting, onSortingChange } = useUrlSorting(
    params,
    columns,
    (next) =>
      void setParams({
        sort:
          next.sort === null ? null : chartTableParsers.sort.parse(next.sort),
        dir: next.dir,
      }),
  );

  const table = useTable({
    features: dataTableFeatures,
    data: page.entries,
    columns,
    getRowId: (row) => row.storeAppId,
    state: {
      sorting,
      globalFilter: params.q,
      columnVisibility: visibility,
    },
    onSortingChange,
    onColumnVisibilityChange: setVisibility,
    enableSortingRemoval: false,
    enableMultiSort: false,
    globalFilterFn: "includesString",
    getColumnCanGlobalFilter: (column) => column.id === "app",
  });
  const rows = table.getRowModel().rows;

  const own = (storeAppId: string) =>
    context.links.get(storeAppId)?.role === "own";
  const history = params.tableView === "history";

  return (
    <Card className="gap-3">
      <CardHeader className={PANEL_HEADER}>
        <CardTitle asChild>
          <h2>{translate(page.chart.collection)}</h2>
        </CardTitle>
        <CardAction className={PANEL_ACTION}>
          <Tabs
            value={params.tableView}
            onValueChange={(next) => {
              const chosen = TABLE_VIEWS.find(({ id }) => id === next);
              if (chosen) {
                void setParams({ tableView: chosen.id }, { history: "push" });
              }
            }}
          >
            <TabsList aria-label={translate("chartDisplay")}>
              {TABLE_VIEWS.map(({ id, label }) => (
                <TabsOption key={id} value={id}>
                  <span>{translate(label)}</span>
                </TabsOption>
              ))}
            </TabsList>
          </Tabs>
        </CardAction>
      </CardHeader>
      {history ? (
        <CardContent>
          <ChartHistory page={page} />
        </CardContent>
      ) : (
        <>
          <CardContent className="flex flex-wrap items-center gap-2">
            <SearchInput
              label={translate("searchApps")}
              clearLabel={translate("clearSearch")}
              value={params.q}
              onSearch={(q, options) => void setParams({ q }, options)}
            />
            <p className="text-body text-muted-foreground" aria-live="polite">
              <span>
                {translate.rich("filteredCount", {
                  shown: copy.number(rows.length),
                  total: copy.number(page.entries.length),
                  count: page.entries.length,
                  figure: (text) => (
                    <span className="numeric font-medium text-foreground">
                      {text}
                    </span>
                  ),
                })}
              </span>
            </p>
            <div className="ml-auto">
              <ColumnMenu
                columns={table.getAllLeafColumns()}
                triggerLabel={translate("columns")}
              />
            </div>
          </CardContent>
          <CardContent className={cn(PANEL_BLEED, "mt-0 border-t")}>
            <ChartRows
              table={table}
              caption={translate("tableCaption", {
                chart: translate("chartCaptionTitle", {
                  kind: page.chart.collection,
                  category: categoryTitle(page.chart, locale),
                }),
                day: formatDay(page.capture.date, locale),
              })}
              isOwn={own}
              onClear={() => void setParams({ q: null })}
            />
          </CardContent>
        </>
      )}
      {history && !historyReady(page.dates, page.capture.date) ? null : (
        <CardFooter>
          <span>
            {history ? (
              translate("historySummary", {
                top: formatNumber(
                  Math.min(HISTORY_APPS, page.entries.length),
                  locale,
                ),
                day: formatDayMonth(page.capture.date, locale),
                days: formatNumber(
                  historyDates(page.dates, page.capture.date).length,
                  locale,
                ),
                limit: formatNumber(HISTORY_APPS, locale),
              })
            ) : (
              <PhraseText phrase={footerLine(page, copy)} />
            )}
          </span>
        </CardFooter>
      )}
    </Card>
  );
}
