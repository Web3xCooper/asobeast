"use client";

import { useLocale, useTranslations } from "next-intl";
import { useDeferredValue } from "react";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import type {
  PortfolioAppInsight,
  PortfolioGroup,
  Store,
} from "@asobeast/shared";
import { useQueryStates } from "nuqs";
import { ColumnMenu } from "@/components/data-table/ColumnMenu";
import { FilteredEmpty } from "@/components/data-table/FilteredEmpty";
import {
  failedRead,
  InlineQueryError,
} from "@/components/layout/InlineQueryError";
import { formatNumber, storeLabel } from "@/lib/format";
import {
  appFoldersOptions,
  portfolioInsightsOptions,
  portfolioOptions,
} from "@/lib/queries";
import { appListParsers, FOLDER_FILTER_NONE } from "@/lib/search-params";
import { isWideOnlyColumn } from "@/lib/table/column-visibility";
import { useIsMobile } from "@/lib/use-is-mobile";
import { useNarrowerThan } from "@/lib/use-narrower-than";
import { AppsToolbar } from "./AppsToolbar";
import { PortfolioGrid } from "./PortfolioGrid";
import {
  PortfolioTable,
  usePortfolioTable,
  WIDE_COLUMNS_FROM_REM,
} from "./PortfolioTable";
import {
  filterRows,
  matchesQuery,
  sortRows,
  toRows,
  type PortfolioRow,
} from "./portfolio-rows";
import { useRangeHistory } from "./use-range-history";
import {
  APPS_HEADING_ID,
  APPS_PANEL,
  APPS_SECTION,
  PANEL_FOOTER,
} from "./layout-classes";

function AppsBody({
  table,
  rows,
  groups,
  insights,
  days,
}: {
  table: ReturnType<typeof usePortfolioTable> | null;
  rows: PortfolioRow[];
  groups: PortfolioGroup[];
  insights: ReadonlyMap<string, PortfolioAppInsight>;
  days: number;
}) {
  const translate = useTranslations("dashboard.portfolio");
  const locale = useLocale();
  if (table === null) {
    return <PortfolioGrid rows={rows} groups={groups} insights={insights} />;
  }
  const count = formatNumber(days, locale);
  return (
    <>
      <PortfolioTable table={table} />
      <p className={PANEL_FOOTER}>
        {translate("appsTableFootnote", { days: count })}
      </p>
    </>
  );
}

interface EmptyFilterWording {
  noMatch: (query: string) => string;
  noStore: (store: string) => string;
  uncategorized: string;
  folder: string;
}

function emptyFilterTitle(
  q: string,
  store: Store | null,
  folder: string | null,
  wording: EmptyFilterWording,
): string {
  if (q !== "") return wording.noMatch(q);
  if (store !== null) return wording.noStore(storeLabel(store));
  if (folder === FOLDER_FILTER_NONE) return wording.uncategorized;
  if (folder !== null) return wording.folder;
  return wording.noMatch(q);
}

export function AppsDashboard() {
  const translate = useTranslations("dashboard.portfolio");
  const { data } = useSuspenseQuery(portfolioOptions);
  const { data: insights } = useSuspenseQuery(portfolioInsightsOptions);
  const foldersRead = useQuery(appFoldersOptions);
  const folders = foldersRead.data;
  const foldersLoaded = foldersRead.isSuccess;
  const { days, history } = useRangeHistory();
  const [{ q, sort, dir, view, store, folder }, setList] =
    useQueryStates(appListParsers);
  const query = useDeferredValue(q);

  const activeFolder =
    foldersLoaded &&
    folders !== undefined &&
    folder !== null &&
    folder !== FOLDER_FILTER_NONE &&
    !folders.some((item) => item.id === folder)
      ? null
      : folder;

  const insightById = new Map(
    insights.apps.map((insight) => [insight.appId, insight]),
  );
  const rangeById = new Map(
    (history.apps ?? []).map((range) => [range.appId, range]),
  );
  const listed = data.apps.filter((app) => {
    if (store !== null && app.store !== store) return false;
    if (activeFolder === null) return true;
    if (activeFolder === FOLDER_FILTER_NONE) return !app.folderId;
    return app.folderId === activeFolder;
  });
  const tableRows = listed
    .filter((app) => matchesQuery(app, query))
    .map((app) => ({
      app,
      insight: insightById.get(app.id),
      range: rangeById.get(app.id),
      days,
    }));
  const table = usePortfolioTable(tableRows);
  const [section, narrow] = useNarrowerThan(WIDE_COLUMNS_FROM_REM);
  const phone = useIsMobile();
  const dropsWideColumns = narrow && !phone;
  const menuColumns = table
    .getAllLeafColumns()
    .filter(
      (column) =>
        !(dropsWideColumns && isWideOnlyColumn(column.columnDef.meta)),
    );
  const cardRows = sortRows(
    filterRows(toRows(listed), query),
    { sort, dir },
    insightById,
  );

  const tabular = view === "table";
  const frame = tabular ? APPS_PANEL : APPS_SECTION;
  const empty = cardRows.length === 0;
  const emptyTitle = emptyFilterTitle(q, store, activeFolder, {
    noMatch: (query) => translate("noAppsMatchQuery", { query }),
    noStore: (storeName) => translate("noStoreApps", { store: storeName }),
    uncategorized: translate("noUncategorizedApps"),
    folder: translate("noAppsInFolder"),
  });

  return (
    <section
      ref={section}
      aria-labelledby={APPS_HEADING_ID}
      className={frame.section}
    >
      <div className={frame.header}>
        <h2 id={APPS_HEADING_ID} className="text-heading">
          {translate("apps")}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <AppsToolbar
            columns={tabular ? <ColumnMenu columns={menuColumns} /> : null}
          />
        </div>
      </div>
      {failedRead(foldersRead) ? (
        <div className="mb-3">
          <InlineQueryError
            message={translate("foldersLoadFailed")}
            read={foldersRead}
          />
        </div>
      ) : null}
      {empty ? (
        <FilteredEmpty
          title={emptyTitle}
          onClear={() => void setList({ q: null, store: null, folder: null })}
        />
      ) : (
        <AppsBody
          table={tabular ? table : null}
          rows={cardRows}
          groups={data.groups}
          insights={insightById}
          days={days}
        />
      )}
    </section>
  );
}
