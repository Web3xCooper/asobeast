"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useSuspenseQuery } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { budgetOptions } from "@/lib/queries";
import { utilizationLevel } from "@/lib/utilization";

export function BudgetBanner() {
  const translate = useTranslations("workspace.settings");
  const { data: budget } = useSuspenseQuery(budgetOptions);
  if (utilizationLevel(budget.utilization) !== "danger") {
    return null;
  }

  return (
    <Alert variant="destructive">
      <TriangleAlert />
      <AlertDescription>
        <span>
          {translate.rich("budgetBanner", {
            link: (chunks) => (
              <Link href="/settings" className="font-medium underline">
                {chunks}
              </Link>
            ),
          })}
        </span>
      </AlertDescription>
    </Alert>
  );
}
