import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/PageHeader";
import { StudioSkeleton } from "@/components/reporting/StudioSkeleton";

export default async function Loading() {
  const t = await getTranslations("reporting");
  return (
    <div className="page-wide flex flex-col gap-4">
      <PageHeader title={t("title")} lede={<span>{t("subtitle")}</span>} />
      <StudioSkeleton />
    </div>
  );
}
