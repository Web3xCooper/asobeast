"use client";

import { useAdminText } from "@/lib/admin-text";
import { useMemo, useDeferredValue, useTransition } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useQueryStates } from "nuqs";
import { STORES } from "@asobeast/shared";
import { FacetFilter } from "@/components/data-table/FacetFilter";
import { appMatches } from "@/lib/admin-search";
import { storeLabel } from "@/lib/format";
import { adminAppsOptions, authStatusOptions } from "@/lib/queries";
import { adminAppListParsers, adminAppSortParser } from "@/lib/search-params";
import { countBy, oneOf } from "@/lib/table/facets";
import { Button } from "@/components/ui/button";
import { AppBulkActions } from "./AppBulkActions";
import { AppSelection, useAppSelection } from "./AppSelection";
import { appPage } from "./app-bulk";
import { AdminList } from "./AdminList";
import { appColumns } from "./app-columns";
import { useAdminTable } from "./useAdminTable";
import { workspaceChip } from "./workspace-chip";

const STORE_OPTIONS = STORES.map((store) => ({
  value: store,
  label: storeLabel(store),
}));

export function AdminApps() {
  const text = useAdminText();
  const { t, n } = text;
  const columns = useMemo(() => appColumns(text), [text]);

  const [, startTransition] = useTransition();
  const [{ q, workspace, store, sort, dir, page }, setList] = useQueryStates(
    adminAppListParsers,
    {
      startTransition,
    },
  );
  const { data: apps } = useSuspenseQuery(
    adminAppsOptions(workspace ?? undefined),
  );
  const { data: status } = useSuspenseQuery(authStatusOptions);
  const query = useDeferredValue(q);
  const searched = apps.items.filter((app) => appMatches(app, query));

  const table = useAdminTable({
    name: "admin-apps",
    data: searched.filter(
      (app) => store.length === 0 || oneOf(app.store, store),
    ),
    columns,
    getRowId: (app) => app.id,
    sort: { sort, dir },
    onSort: (next) =>
      void setList({
        page: null,
        sort: next.sort === null ? null : adminAppSortParser.parse(next.sort),
        dir: next.dir,
      }),
    billing: status.billing,
  });

  const rows = table.getRowModel().rows;
  const range = appPage(rows.length, page);
  const visible = rows.slice(range.start, range.end).map((row) => row.original);
  const view = JSON.stringify([
    q,
    query,
    workspace,
    store,
    sort,
    dir,
    range.page,
    visible.map((app) => app.id),
  ]);
  const selection = useAppSelection(view, visible);

  return (
    <AppSelection.Provider value={selection}>
      <AdminList
        actions={
          <AppBulkActions apps={selection.selected} clear={selection.clear} />
        }
        pagination={{
          ...range,
          controls: range.pages > 1 && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                aria-disabled={range.page === 1}
                onClick={() => {
                  if (range.page > 1) void setList({ page: range.page - 1 });
                }}
              >
                {t("bulk.previous")}
              </Button>
              <span className="numeric">
                {t("bulk.page", { page: n(range.page), pages: n(range.pages) })}
              </span>
              <Button
                variant="outline"
                size="sm"
                aria-disabled={range.page === range.pages}
                onClick={() => {
                  if (range.page < range.pages)
                    void setList({ page: range.page + 1 });
                }}
              >
                {t("bulk.next")}
              </Button>
            </div>
          ),
        }}
        table={table}
        caption={t("table.appTable")}
        noun="app"
        loaded={apps.items.length}
        total={apps.total}
        billing={status.billing}
        search={q}
        onSearch={(next, options) =>
          void setList({ page: null, q: next }, options)
        }
        filters={
          <FacetFilter
            title={t("table.store")}
            options={STORE_OPTIONS}
            selected={store}
            counts={countBy(searched, (app) => app.store)}
            onChange={(next) => void setList({ page: null, store: next })}
          />
        }
        chips={[
          ...store.map((value) => ({
            key: `store-${value}`,
            label: t("table.filterStore", { store: storeLabel(value) }),
            onRemove: () =>
              void setList({
                page: null,
                store: store.filter((entry) => entry !== value),
              }),
          })),
          ...workspaceChip(
            text,
            workspace,
            apps.items,
            () => void setList({ page: null, workspace: null }),
          ),
        ]}
        reads={t("table.appReads")}
        onClearFilters={() =>
          void setList({ page: null, q: null, store: null, workspace: null })
        }
      />
    </AppSelection.Provider>
  );
}
