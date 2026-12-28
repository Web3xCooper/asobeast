"use client";

import { useAdminText } from "@/lib/admin-text";
import { useMemo, useDeferredValue, useRef } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useQueryStates } from "nuqs";
import { WORKSPACE_STAGES } from "@asobeast/shared";
import { FacetFilter } from "@/components/data-table/FacetFilter";
import {
  FiltersPopover,
  FiltersSheet,
} from "@/components/data-table/FiltersControl";
import { workspaceMatches } from "@/lib/admin-search";
import {
  flagLabel,
  stageName,
  matchesStanding,
  workspaceFlags,
} from "@/lib/admin-stages";
import { adminWorkspacesOptions, authStatusOptions } from "@/lib/queries";
import {
  ADMIN_WORKSPACE_FLAGS,
  ADMIN_WORKSPACE_SHEET_KEY,
  adminWorkspaceListParsers,
  adminWorkspaceSheetParser,
  adminWorkspaceSortParser,
} from "@/lib/search-params";
import { countBy } from "@/lib/table/facets";
import { useUrlSheet } from "@/lib/use-url-sheet";
import { WORKSPACE_NOUN } from "./admin-search";
import { AdminList } from "./AdminList";
import { useAdminTable } from "./useAdminTable";
import { workspaceColumns } from "./workspace-columns";
import { WorkspaceSheet } from "./workspace-sheet/WorkspaceSheet";
import { WorkspaceSheetContext } from "./workspace-sheet/workspace-sheet-context";

export function AdminWorkspaces() {
  const text = useAdminText();
  const { t } = text;
  const columns = useMemo(() => workspaceColumns(text), [text]);
  const stageOptions = WORKSPACE_STAGES.filter(
    (stage) => stage !== "self-hosted",
  ).map((stage) => ({ value: stage, label: stageName(stage, text) }));

  const flagOptions = ADMIN_WORKSPACE_FLAGS.map((flag) => ({
    value: flag,
    label: flagLabel(flag, text),
  }));

  const filtersDescription = t("table.filterHelp");

  const { data: workspaces, dataUpdatedAt } = useSuspenseQuery(
    adminWorkspacesOptions,
  );
  const { data: status } = useSuspenseQuery(authStatusOptions);
  const [{ q, stage, flag, sort, dir }, setList] = useQueryStates(
    adminWorkspaceListParsers,
  );
  const sheet = useUrlSheet(
    ADMIN_WORKSPACE_SHEET_KEY,
    adminWorkspaceSheetParser,
  );
  const query = useDeferredValue(q);
  const narrowerFilters = useRef<HTMLDivElement>(null);
  const widerFilters = useRef<HTMLDivElement>(null);
  const searched = workspaces.filter((workspace) =>
    workspaceMatches(workspace, query),
  );

  const table = useAdminTable({
    name: "admin-workspaces",
    data: searched.filter((workspace) =>
      matchesStanding(workspace, { stage, flag }, dataUpdatedAt),
    ),
    columns,
    getRowId: (workspace) => workspace.workspaceId,
    sort: { sort, dir },
    onSort: (next) =>
      void setList({
        sort:
          next.sort === null ? null : adminWorkspaceSortParser.parse(next.sort),
        dir: next.dir,
      }),
    billing: status.billing,
    billingColumns: [],
  });

  const facets = (
    <>
      {status.billing ? (
        <FacetFilter
          title={t("table.stage")}
          options={stageOptions}
          selected={stage}
          counts={countBy(searched, (workspace) => workspace.stage ?? null)}
          onChange={(next) => void setList({ stage: next })}
        />
      ) : null}
      <FacetFilter
        title={t("table.attention")}
        options={flagOptions}
        selected={flag}
        counts={countBy(
          searched.flatMap((workspace) =>
            workspaceFlags(workspace, dataUpdatedAt),
          ),
          (value) => value,
        )}
        onChange={(next) => void setList({ flag: next })}
      />
    </>
  );
  const active = stage.length + flag.length;

  return (
    <WorkspaceSheetContext value={sheet.open}>
      <AdminList
        table={table}
        caption={t("table.workspaces")}
        noun={WORKSPACE_NOUN}
        loaded={workspaces.length}
        total={workspaces.length}
        billing={status.billing}
        billingColumns={[]}
        search={q}
        onSearch={(next, options) => void setList({ q: next }, options)}
        filters={
          <>
            <div ref={narrowerFilters} className="contents md:hidden">
              <FiltersSheet
                active={active}
                otherWidth={widerFilters}
                description={filtersDescription}
              >
                {facets}
              </FiltersSheet>
            </div>
            <div ref={widerFilters} className="hidden md:contents">
              <FiltersPopover active={active} otherWidth={narrowerFilters}>
                {facets}
              </FiltersPopover>
            </div>
          </>
        }
        chips={[
          ...stage.map((value) => ({
            key: `stage-${value}`,
            label: t("table.filterStage", { stage: stageName(value, text) }),
            onRemove: () =>
              void setList({ stage: stage.filter((entry) => entry !== value) }),
          })),
          ...flag.map((value) => ({
            key: `flag-${value}`,
            label: flagLabel(value, text),
            onRemove: () =>
              void setList({ flag: flag.filter((entry) => entry !== value) }),
          })),
        ]}
        onClearFilters={() =>
          void setList({ q: null, stage: null, flag: null })
        }
        reads={t("table.reads")}
      />
      <WorkspaceSheet
        shownId={sheet.shownId}
        billing={status.billing}
        onClose={sheet.close}
      />
    </WorkspaceSheetContext>
  );
}
