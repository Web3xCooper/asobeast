"use client";

import { useTranslations } from "next-intl";

import { useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSingleFlight } from "@/lib/single-flight";
import { unsubscribeEmailAlert } from "@/lib/api";
import {
  AlertLinkCard,
  hasStatus,
  INVALID_LINK_STATUSES,
  useResultFocus,
} from "./AlertLinkCard";

export function UnsubscribeContent() {
  const t = useTranslations("workspace.alerts");
  const params = useSearchParams();
  const alertId = params.get("alert") ?? "";
  const token = params.get("token") ?? "";
  const resultFocus = useResultFocus();
  const mutation = useMutation({
    mutationFn: () => unsubscribeEmailAlert(alertId, token),
    onSettled: resultFocus.hand,
  });
  const sendOnce = useSingleFlight(mutation);

  if (alertId === "" || token === "") {
    return (
      <AlertLinkCard
        title={t("unsubscribeIncomplete")}
        description={t("unsubscribeOpenEmail")}
        settingsLink={t("manageSettings")}
      />
    );
  }

  if (mutation.isSuccess) {
    return (
      <AlertLinkCard
        title={t("unsubscribed")}
        description={t("unsubscribedBody")}
        settingsLink={t("linkOpenSettings")}
      />
    );
  }

  if (mutation.isError && hasStatus(mutation.error, INVALID_LINK_STATUSES)) {
    return (
      <AlertLinkCard
        title={t("unsubscribeInvalid")}
        description={t("unsubscribeInvalidBody")}
        settingsLink={t("manageSettings")}
      />
    );
  }

  return (
    <AlertLinkCard
      key="ask"
      title={mutation.isError ? t("unsubscribeFailed") : t("unsubscribePrompt")}
      description={
        mutation.isError ? t("linkRetry") : t("unsubscribePromptBody")
      }
    >
      <Button
        aria-disabled={mutation.isPending || undefined}
        onClick={() => {
          if (mutation.isPending) return;
          resultFocus.hold();
          sendOnce();
        }}
      >
        {mutation.isPending ? <Loader2 className="animate-spin" /> : null}
        <span>{t("unsubscribeAction")}</span>
      </Button>
    </AlertLinkCard>
  );
}
