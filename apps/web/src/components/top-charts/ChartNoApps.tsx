"use client";

import { useTranslations } from "next-intl";
import type { ChartCaptureSummary, ChartPage } from "@asobeast/shared";
import { EmptyState } from "@/components/ui/empty-state";
import { noAppsBody } from "./chart-actions";

export function ChartNoApps({
  page,
  className,
}: {
  page: Pick<ChartPage, "chart"> & { capture: ChartCaptureSummary };
  className?: string;
}) {
  const translate = useTranslations("workspace.topCharts");
  return (
    <EmptyState
      className={className}
      title={translate("noAppsInThisChart")}
      body={noAppsBody(page.chart, page.capture.date)}
    />
  );
}
