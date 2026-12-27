"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSuspenseQuery } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LocalTime } from "@/components/layout/LocalTime";
import { formatNumber } from "@/lib/format";
import { budgetOptions } from "@/lib/queries";
import { keywordLimitExceededSince } from "@/lib/quota-usage";

export function KeywordLimitNotice() {
  const translate = useTranslations("workspace.settings");
  const locale = useLocale();
  const { data: budget } = useSuspenseQuery(budgetOptions);
  const quota = budget.quota;
  const since = keywordLimitExceededSince(budget.quota);

  if (!quota || !since) return null;

  const limit = quota.keywordMarkets.limit;
  const limitText =
    limit === null
      ? translate("unlimitedPlanLimit")
      : formatNumber(limit, locale);

  return (
    <Alert variant="destructive">
      <TriangleAlert />
      <AlertDescription>
        <span>
          {translate.rich("keywordLimitNotice", {
            since: () => <LocalTime value={since} form="date" />,
            limit: limitText,
          })}
        </span>
      </AlertDescription>
    </Alert>
  );
}
