"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSuspenseQuery } from "@tanstack/react-query";
import type { DailyBudget, WorkspaceRunStatus } from "@asobeast/shared";
import { LocalTime } from "@/components/layout/LocalTime";
import { META_LINE } from "@/components/layout/panel-classes";
import { formatNumber } from "@/lib/format";
import { Separated } from "@/components/ui/separated";
import {
  budgetOptions,
  portfolioOptions,
  runStatusOptions,
} from "@/lib/queries";

function budgetShare(utilization: number): string {
  const percent = Math.round(utilization * 100);
  return percent === 0 ? "<1%" : `${percent}%`;
}

function freshness(
  run: WorkspaceRunStatus,
  budget: DailyBudget | null,
  t: ReturnType<typeof useTranslations<"dashboard.status">>,
): ReactNode[] {
  const state = run.state === "idle" ? null : t(run.state);
  return [
    run.lastCaptureAt ? (
      <span>
        {t.rich("collectedAt", {
          text: (value) => <span>{value}</span>,
          date: () => <LocalTime value={run.lastCaptureAt} form="date" />,
        })}
      </span>
    ) : null,
    state,
    budget && budget.utilization > 0 ? (
      <Link href="/settings" className="underline-offset-4 hover:underline">
        {t("budgetShare", { share: budgetShare(budget.utilization) })}
      </Link>
    ) : null,
  ].filter((part) => part !== null);
}

export function PortfolioStatusLine() {
  return <StatusLine budget={null} />;
}

export function OperatorPortfolioStatusLine() {
  const { data: budget } = useSuspenseQuery(budgetOptions);
  return <StatusLine budget={budget} />;
}

function StatusLine({ budget }: { budget: DailyBudget | null }) {
  const { data: portfolio } = useSuspenseQuery(portfolioOptions);
  const { data: run } = useSuspenseQuery(runStatusOptions);
  const t = useTranslations("dashboard.status");
  const { apps, trackedKeywords, competitors } = portfolio.totals;
  const fresh = freshness(run, budget, t);
  const inventory = [
    t("apps", { total: apps, count: formatNumber(apps) }),
    t("keywords", {
      total: trackedKeywords,
      count: formatNumber(trackedKeywords),
    }),
    t("competitors", { total: competitors, count: formatNumber(competitors) }),
  ];

  return (
    <p data-slot="portfolio-status" className={META_LINE}>
      <Separated parts={[...inventory, ...fresh]} />
    </p>
  );
}
