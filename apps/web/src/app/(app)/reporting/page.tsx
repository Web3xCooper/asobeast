import { Suspense } from "react";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/PageHeader";
import { ReportingStudio } from "@/components/reporting/ReportingStudio";
import { StudioSkeleton } from "@/components/reporting/StudioSkeleton";
import { getQueryClient } from "@/lib/get-query-client";
import {
  reportingCatalogOptions,
  reportingDashboardsOptions,
  reportingReportsOptions,
} from "@/lib/queries";

export default async function ReportingPage() {
  const t = await getTranslations("reporting");
  const client = getQueryClient();
  const dashboards = client.prefetchQuery(reportingDashboardsOptions);
  await Promise.all([
    client.prefetchQuery(reportingCatalogOptions),
    dashboards,
  ]);
  await client.prefetchQuery(reportingReportsOptions);
  return (
    <HydrationBoundary state={dehydrate(client)}>
      <div className="page-wide @container/studio flex min-w-0 flex-col gap-4">
        <PageHeader title={t("title")} lede={<span>{t("subtitle")}</span>} />
        <Suspense fallback={<StudioSkeleton />}>
          <ReportingStudio />
        </Suspense>
      </div>
    </HydrationBoundary>
  );
}
