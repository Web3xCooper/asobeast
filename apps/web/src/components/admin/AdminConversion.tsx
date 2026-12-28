"use client";

import { useAdminText } from "@/lib/admin-text";
import { Suspense, useMemo } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useTable } from "@tanstack/react-table";
import { ADMIN_COHORT_WEEKS } from "@asobeast/shared";
import { dataTableFeatures } from "@/components/data-table/table-features";
import { PANEL_BLEED } from "@/components/layout/panel-classes";
import { EmptyState } from "@/components/ui/empty-state";
import { CONVERSION_TAB_WINDOW } from "@/lib/admin-conversion";
import { formatDay } from "@/lib/format";
import { adminConversionOptions, adminDeparturesOptions } from "@/lib/queries";
import { AdminPanel } from "./AdminPanel";
import { AdminTable } from "./AdminTable";
import { cohortColumns, departureColumns } from "./conversion-columns";
import { ListPanelSkeleton } from "./skeletons";

function CohortsPanel() {
  const text = useAdminText();
  const { t, n, count } = text;
  const { data: conversion } = useSuspenseQuery(
    adminConversionOptions(CONVERSION_TAB_WINDOW),
  );
  const columns = useMemo(
    () => cohortColumns(conversion.billing, text),
    [conversion.billing, text],
  );
  const table = useTable({
    features: dataTableFeatures,
    data: conversion.cohorts,
    columns,
    getRowId: (week) => week.weekStart,
  });
  const signups = conversion.cohorts.reduce(
    (total, week) => total + week.signedUp,
    0,
  );

  return (
    <AdminPanel
      title={t("table.cohorts")}
      contentClassName={PANEL_BLEED}
      footer={t("table.weeks", {
        ...count(signups),
        weeks: n(ADMIN_COHORT_WEEKS),
      })}
    >
      {signups > 0 ? (
        <AdminTable
          table={table}
          caption={t("table.progress")}
          scrollLabel={t("table.cohorts")}
        />
      ) : (
        <EmptyState
          title={t("table.noWeeks", { weeks: n(ADMIN_COHORT_WEEKS) })}
        />
      )}
    </AdminPanel>
  );
}

function DeparturesListPanel() {
  const text = useAdminText();
  const { t, n, count, locale } = text;
  const { data: conversion } = useSuspenseQuery(
    adminConversionOptions(CONVERSION_TAB_WINDOW),
  );
  const { data: departures } = useSuspenseQuery(adminDeparturesOptions);
  const columns = useMemo(
    () => departureColumns(conversion.billing, text),
    [conversion.billing, text],
  );
  const table = useTable({
    features: dataTableFeatures,
    data: departures.items,
    columns,
    getRowId: (departure) => departure.id,
  });
  const since = conversion.departuresRecordedSince;

  return (
    <AdminPanel
      title={t("table.departures")}
      contentClassName={PANEL_BLEED}
      footer={[
        departures.total > departures.items.length
          ? t("table.newestOf", {
              shown: n(departures.items.length),
              total: n(departures.total),
            })
          : t("table.erasedCount", count(departures.total)),
        since ? t("table.since", { day: formatDay(since, locale) }) : null,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {departures.items.length > 0 ? (
        <AdminTable
          table={table}
          caption={t("table.newest")}
          scrollLabel={t("table.departures")}
        />
      ) : (
        <EmptyState
          title={
            since
              ? t("table.noSince", { day: formatDay(since, locale) })
              : t("table.noErased")
          }
        />
      )}
    </AdminPanel>
  );
}

export function AdminConversion() {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<ListPanelSkeleton rows={8} />}>
        <CohortsPanel />
      </Suspense>
      <Suspense fallback={<ListPanelSkeleton rows={3} />}>
        <DeparturesListPanel />
      </Suspense>
    </div>
  );
}
