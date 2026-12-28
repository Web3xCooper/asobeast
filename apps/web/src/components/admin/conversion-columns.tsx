"use client";

import type { AdminText } from "@/lib/admin-text";
import { createColumnHelper } from "@tanstack/react-table";
import { type AdminCohortWeek, type AdminDeparture } from "@asobeast/shared";
import type { DataTableFeatures } from "@/components/data-table/table-features";
import { departureReason, stageName, planLabel } from "@/lib/admin-stages";
import { formatDay, formatDayMonth } from "@/lib/format";

const cohortHelper = createColumnHelper<DataTableFeatures, AdminCohortWeek>();

export function cohortColumns(billing: boolean, text: AdminText) {
  const { t, n, locale } = text;
  const count = (id: keyof Omit<AdminCohortWeek, "weekStart">, label: string) =>
    cohortHelper.accessor((week) => week[id] ?? 0, {
      id,
      meta: { label, numeric: true },
      header: () => label,
      cell: ({ getValue }) => <span className="numeric">{n(getValue())}</span>,
    });

  return cohortHelper.columns([
    cohortHelper.accessor("weekStart", {
      id: "week",
      meta: { label: t("table.week") },
      header: () => t("table.week"),
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap">
          {formatDayMonth(getValue(), locale)}
        </span>
      ),
    }),
    count("signedUp", t("table.registered")),
    count("confirmedEmail", t("table.confirmed")),
    ...(billing ? [count("trialStarted", t("table.trial"))] : []),
    count("firstApp", t("table.first")),
    ...(billing
      ? [
          count("paid", t("table.paid")),
          count("stillPaying", t("table.stillPaying")),
        ]
      : []),
  ]);
}

const departureHelper = createColumnHelper<DataTableFeatures, AdminDeparture>();

export function departureColumns(billing: boolean, text: AdminText) {
  const { t, n, locale } = text;
  const day = (id: "erasedOn" | "createdOn" | "requestedOn", label: string) =>
    departureHelper.accessor(id, {
      id,
      meta: { label },
      header: () => label,
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap">
          {formatDay(getValue(), locale)}
        </span>
      ),
    });

  const size = (id: "apps" | "keywordMarkets" | "members", label: string) =>
    departureHelper.accessor(id, {
      id,
      meta: { label, numeric: true },
      header: () => label,
      cell: ({ getValue }) => <span className="numeric">{n(getValue())}</span>,
    });

  return departureHelper.columns([
    day("erasedOn", t("table.erased")),
    day("requestedOn", t("table.asked")),
    day("createdOn", t("table.created")),
    ...(billing
      ? [
          departureHelper.accessor("stage", {
            id: "stage",
            meta: { label: t("table.stage") },
            header: () => t("table.stage"),
            cell: ({ row }) => (
              <div className="flex flex-col">
                <span>{stageName(row.original.stage, text)}</span>
                <span className="text-caption text-muted-foreground">
                  {row.original.everPaid
                    ? t("table.everPaid", {
                        plan: planLabel(row.original.plan, text),
                      })
                    : planLabel(row.original.plan, text)}
                </span>
              </div>
            ),
          }),
        ]
      : []),
    size("apps", t("table.apps")),
    size("keywordMarkets", t("table.markets")),
    size("members", t("table.members")),
    departureHelper.accessor("reason", {
      id: "reason",
      meta: { label: t("table.reason") },
      header: () => t("table.reason"),
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap">
          {departureReason(getValue() ?? "unanswered", text)}
        </span>
      ),
    }),
  ]);
}
