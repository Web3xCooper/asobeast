"use client";

import { useLocale, useTranslations } from "next-intl";
import { chartCopyFor } from "./chart-copy";

import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDay } from "@/lib/format";
import { accountPlanOptions } from "@/lib/queries";
import { emptyChartBody } from "./chart-actions";

export function ChartEmpty({
  captured,
  date,
  action,
  className,
}: {
  captured: boolean;
  date: string | null;
  action?: ReactNode;
  className?: string;
}) {
  const locale = useLocale();
  const t = useTranslations("workspace.topCharts");
  const limits = useQuery(accountPlanOptions).data?.limits;
  return (
    <EmptyState
      className={className}
      title={
        captured
          ? t("noCaptureOn", { day: formatDay(date, locale) })
          : t("neverCaptured")
      }
      body={emptyChartBody(captured, limits, chartCopyFor(t, locale))}
      action={action}
    />
  );
}
