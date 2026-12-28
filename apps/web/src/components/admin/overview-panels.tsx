"use client";

import { useAdminText } from "@/lib/admin-text";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  ADMIN_CONVERSION_WINDOWS,
  ADMIN_DEPARTURE_REASONS,
  STORES,
  TRIAL_ENDING_SOON_DAYS,
  WORKSPACE_STAGES,
  type AdminConversion,
  type AdminConversionWindow,
  type AdminOverview,
} from "@asobeast/shared";
import { FOOTER_LINK } from "@/components/layout/panel-classes";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs, TabsList, TabsOption } from "@/components/ui/tabs";
import {
  departuresTitle,
  formatShare,
  funnelRows,
  medianLine,
  unrecordedNote,
} from "@/lib/admin-conversion";
import { adminHref } from "@/lib/admin-sections";
import {
  flagLabel,
  departureReason,
  stageName,
  countOf,
  flagHref,
  payingPlanLabel,
  stageHref,
} from "@/lib/admin-stages";
import { adminConversionWindowParser } from "@/lib/search-params";
import { storeLabel } from "@/lib/format";
import { AdminPanel } from "./AdminPanel";
import { BreakdownList, type BreakdownRow } from "./BreakdownList";

export function WindowSegment({
  days,
  onChange,
}: {
  days: AdminConversionWindow;
  onChange: (days: AdminConversionWindow) => void;
}) {
  const { t, n } = useAdminText();
  return (
    <Tabs
      value={String(days)}
      onValueChange={(next) =>
        onChange(
          adminConversionWindowParser.parse(next) ??
            ADMIN_CONVERSION_WINDOWS[0],
        )
      }
    >
      <TabsList aria-label={t("overview.range")}>
        {ADMIN_CONVERSION_WINDOWS.map((window) => (
          <TabsOption key={window} value={String(window)}>
            {t("overview.window", { days: n(window) })}
          </TabsOption>
        ))}
      </TabsList>
    </Tabs>
  );
}

export function FunnelPanel({
  conversion,
  segment,
}: {
  conversion: AdminConversion;
  segment: ReactNode;
}) {
  const text = useAdminText();
  const { t, n } = text;
  const rows: BreakdownRow[] = funnelRows(conversion.funnel, text).map(
    (row, index) => ({
      key: row.key,
      label: row.label,
      count: row.count,
      share: row.ofFirst ?? 0,
      detail:
        index === 0
          ? undefined
          : row.ofPrevious === null
            ? "—"
            : formatShare(row.ofPrevious),
    }),
  );
  const medians = medianLine(conversion.medianDays, text);
  const note = unrecordedNote(
    conversion.departuresRecordedSince,
    conversion.days,
    conversion.generatedAt,
    text,
  );

  return (
    <AdminPanel
      title={t("overview.funnel")}
      action={segment}
      footer={
        <span className="flex flex-col gap-1">
          <span>
            {medians ?? t("overview.period", { days: n(conversion.days) })}
          </span>
          {note ? <span>{note}</span> : null}
        </span>
      }
    >
      <BreakdownList
        label={t("overview.signupToPaid")}
        rows={rows}
        heads={{
          label: t("overview.step"),
          detail: t("overview.previous"),
          count: t("overview.workspaces"),
        }}
      />
    </AdminPanel>
  );
}

export function NeedsALookPanel({
  overview,
  conversion,
}: {
  overview: AdminOverview;
  conversion: AdminConversion;
}) {
  const text = useAdminText();
  const { t, n } = text;
  const { workspaces } = overview;
  const billingRows: BreakdownRow[] = [
    {
      key: "ending-soon",
      label: flagLabel("ending-soon", text),
      count: conversion.trials?.endingSoon ?? 0,
      href: flagHref("ending-soon"),
    },
    {
      key: "canceling",
      label: flagLabel("canceling", text),
      count: workspaces.canceling ?? 0,
      href: flagHref("canceling"),
    },
    {
      key: "payment-failed",
      label: stageName("payment-failed", text),
      count: countOf(workspaces.byStage, "payment-failed"),
      href: stageHref("payment-failed"),
    },
  ];
  const rows: BreakdownRow[] = [
    ...(overview.billing ? billingRows : []),
    {
      key: "deleting",
      label: flagLabel("deleting", text),
      count: workspaces.pendingDeletion,
      href: flagHref("deleting"),
    },
    {
      key: "suspended",
      label: flagLabel("suspended", text),
      count: workspaces.suspended,
      href: flagHref("suspended"),
    },
  ];

  return (
    <AdminPanel
      title={t("overview.attention")}
      footer={
        overview.billing
          ? t("overview.retention", { days: n(TRIAL_ENDING_SOON_DAYS) })
          : t("overview.inactive")
      }
    >
      <BreakdownList label={t("overview.attentionList")} rows={rows} />
    </AdminPanel>
  );
}

export function StagesPanel({ overview }: { overview: AdminOverview }) {
  const text = useAdminText();
  const { t } = text;
  const total = overview.workspaces.total;
  const rows: BreakdownRow[] = WORKSPACE_STAGES.filter(
    (stage) => stage !== "self-hosted",
  ).map((stage) => {
    const count = countOf(overview.workspaces.byStage, stage);
    return {
      key: stage,
      label: stageName(stage, text),
      count,
      share: total === 0 ? 0 : count / total,
      href: stageHref(stage),
    };
  });

  return (
    <AdminPanel
      title={t("overview.stages")}
      footer={t("overview.billingStatus")}
    >
      <BreakdownList label={t("overview.stages")} rows={rows} />
    </AdminPanel>
  );
}

export function PayingPanel({
  payingByPlan,
}: {
  payingByPlan: NonNullable<AdminOverview["workspaces"]["payingByPlan"]>;
}) {
  const text = useAdminText();
  const { t } = text;
  const paying = payingByPlan.reduce((total, row) => total + row.count, 0);
  const rows: BreakdownRow[] = payingByPlan.map((row) => ({
    key: `${row.plan}-${row.interval ?? "unrecorded"}`,
    label: payingPlanLabel(row.plan, row.interval, text),
    count: row.count,
    share: paying === 0 ? 0 : row.count / paying,
  }));

  return (
    <AdminPanel title={t("overview.plans")} footer={t("overview.planHelp")}>
      {paying > 0 ? (
        <BreakdownList label={t("overview.plans")} rows={rows} />
      ) : (
        <EmptyState title={t("overview.nonePaying")} />
      )}
    </AdminPanel>
  );
}

export function InstancePanel({ overview }: { overview: AdminOverview }) {
  const { t, n, count } = useAdminText();
  const { apps, keywords, activation } = overview;
  const rows: BreakdownRow[] = [
    {
      key: "apps",
      label: t("overview.tracked"),
      count: apps.tracked,
      detail: t("overview.competitors", count(apps.competitors)),
    },
    ...STORES.map((store) => ({
      key: store,
      label: storeLabel(store),
      count: countOf(apps.byStore, store),
    })),
    {
      key: "markets",
      label: t("overview.markets"),
      count: keywords.trackedMarkets,
      detail: t("overview.stores", count(keywords.storefronts)),
    },
    {
      key: "searched",
      label: t("overview.searched"),
      count: keywords.searched,
    },
    {
      key: "ai",
      label: t("overview.ai"),
      count: overview.aiCallsThisMonth,
    },
    ...(overview.billing && activation
      ? [
          {
            key: "activation",
            label: t("overview.ranked"),
            count: activation.rankedWithinADay,
            detail: t("overview.imported", {
              total: n(activation.importedLast30Days),
            }),
          },
        ]
      : []),
  ];

  return (
    <AdminPanel
      title={t("overview.instance")}
      footer={t("overview.instanceHelp")}
    >
      <BreakdownList label={t("overview.totals")} rows={rows} />
    </AdminPanel>
  );
}

export function DeparturesPanel({
  conversion,
}: {
  conversion: AdminConversion;
}) {
  const text = useAdminText();
  const { t, n } = text;
  const { departures } = conversion;
  const reasons: BreakdownRow[] = ADMIN_DEPARTURE_REASONS.map((reason) => {
    const count = countOf(departures.byReason, reason);
    return {
      key: reason,
      label: departureReason(reason, text),
      count,
      share: departures.total === 0 ? 0 : count / departures.total,
    };
  }).filter((row) => row.count > 0);
  const stages = WORKSPACE_STAGES.flatMap((stage) => {
    const count = countOf(departures.byStage, stage);
    return count > 0
      ? [
          t("overview.stageCount", {
            count: n(count),
            stage: stageName(stage, text).toLowerCase(),
          }),
        ]
      : [];
  });

  return (
    <AdminPanel
      title={departuresTitle(conversion.days, text)}
      footer={
        <span className="flex w-full flex-wrap items-center justify-between gap-2">
          <span>
            {departures.total > 0
              ? t("overview.leaving", { stages: stages.join(" · ") })
              : t("overview.reasons")}
          </span>
          <Link href={adminHref("conversion")} className={FOOTER_LINK}>
            {t("overview.seeAll")}
          </Link>
        </span>
      }
    >
      {reasons.length > 0 ? (
        <BreakdownList
          label={t("overview.why")}
          rows={reasons}
          heads={{
            label: t("overview.reason"),
            count: t("overview.workspaces"),
          }}
        />
      ) : (
        <EmptyState
          title={t("overview.noDepartures", { days: n(conversion.days) })}
        />
      )}
    </AdminPanel>
  );
}
