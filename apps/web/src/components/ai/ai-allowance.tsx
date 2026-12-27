"use client";

import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { UPGRADE_PATH } from "@asobeast/shared";
import { LocalTime } from "@/components/layout/LocalTime";
import { ApiError, apiErrorMessage } from "@/lib/api";
import {
  aiAllowanceRefusal,
  aiAllowanceSpent,
  aiCallsLeftCopy,
  type AiRenewalCopy,
} from "@/lib/ai-allowance";
import { formatMoment, formatNumber } from "@/lib/format";
import { accountPlanOptions } from "@/lib/queries";
import { useClockFormat, useViewerZone } from "@/lib/use-viewer-zone";

function useAiUsage() {
  return useQuery(accountPlanOptions).data?.usage.aiCalls;
}

export function useAiAllowanceSpent(): boolean {
  return aiAllowanceSpent(useAiUsage());
}

export function AiRenewalText({ resetsAt, trial }: AiRenewalCopy) {
  const t = useTranslations("workspace.ai");
  return t.rich(trial ? "renewalTrial" : "renewal", {
    when: () => <LocalTime value={resetsAt} />,
  });
}

export function AiCallsLeft() {
  const t = useTranslations("workspace.ai");
  const locale = useLocale();
  const usage = useAiUsage();
  const copy = usage ? aiCallsLeftCopy(usage) : null;
  if (!copy) return null;
  return (
    <p className="text-caption text-muted-foreground">
      {copy.kind === "none" ? t("noCalls") : null}
      {copy.kind === "left"
        ? t("callsLeft", {
            remaining: formatNumber(copy.remaining, locale),
            limit: formatNumber(copy.limit, locale),
          })
        : null}
      {copy.kind === "spent"
        ? t.rich("callsUsed", {
            when: () => <LocalTime value={copy.resetsAt} />,
          })
        : null}
    </p>
  );
}

export function useAiFailureToast(): (
  error: unknown,
  fallback: string,
) => void {
  const t = useTranslations("workspace.ai");
  const locale = useLocale();
  const router = useRouter();
  const zone = useViewerZone();
  const clock = useClockFormat();
  return (error, fallback) => {
    const detail =
      error instanceof ApiError ? error.envelope.aiAllowance : undefined;
    if (detail) {
      const copy = aiAllowanceRefusal(detail);
      const action = detail.upgradeTo
        ? {
            label: t("seePlans"),
            onClick: () => router.push(UPGRADE_PATH),
          }
        : undefined;
      if (copy.kind === "none") {
        toast.error(t("refusalNoCalls"), { action });
      } else {
        toast.error(
          t("refusal", {
            limit: formatNumber(copy.limit, locale),
            when: formatMoment(copy.resetsAt, zone, clock, locale),
          }),
          { action },
        );
      }
      return;
    }
    toast.error(apiErrorMessage(error, fallback));
  };
}
