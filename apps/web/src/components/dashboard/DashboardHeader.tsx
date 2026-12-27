import { useTranslations } from "next-intl";
import { Suspense, type ReactNode } from "react";
import { ImportAppDialog } from "@/components/apps/ImportAppDialog";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardRange } from "./DashboardRange";

export function DashboardHeader({
  lede,
  children,
}: {
  lede?: ReactNode;
  children?: ReactNode;
}) {
  const translate = useTranslations("dashboard.portfolio");
  const t = useTranslations("navigation");
  return (
    <PageHeader
      title={t("dashboard")}
      controls={
        <>
          <Suspense fallback={<Skeleton className="h-9 w-36" />}>
            <DashboardRange />
          </Suspense>
          <ImportAppDialog>
            <Button>{translate("importApp")}</Button>
          </ImportAppDialog>
        </>
      }
    >
      {lede}
      {children}
    </PageHeader>
  );
}
