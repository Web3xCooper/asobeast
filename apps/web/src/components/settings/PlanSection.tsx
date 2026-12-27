"use client";

import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { PlanCard } from "@/components/settings/PlanCard";
import { SettingsSection } from "@/components/settings/SettingsSection";
import { PlanCardSkeleton } from "@/components/settings/skeletons";
import { accountPlanOptions } from "@/lib/queries";

export function PlanSection() {
  const t = useTranslations("navigation");
  const { data: plan } = useQuery(accountPlanOptions);

  if (!plan?.billing) return null;

  return (
    <SettingsSection id="plan" title={t("plan")} headed={false}>
      <Suspense fallback={<PlanCardSkeleton />}>
        <PlanCard />
      </Suspense>
    </SettingsSection>
  );
}
