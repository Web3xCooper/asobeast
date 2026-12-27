"use client";

import { useTranslations } from "next-intl";

import { useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSingleFlight } from "@/lib/single-flight";
import { confirmEmailAlert } from "@/lib/api";
import {
  AlertLinkCard,
  hasStatus,
  INVALID_LINK_STATUSES,
  useResultFocus,
} from "./AlertLinkCard";

const EXPIRED_STATUS = 410;

export function ConfirmAlertContent() {
  const t = useTranslations("workspace.alerts");
  const params = useSearchParams();
  const alertId = params.get("alert") ?? "";
  const token = params.get("token") ?? "";
  const resultFocus = useResultFocus();
  const mutation = useMutation({
    mutationFn: () => confirmEmailAlert(alertId, token),
    onSettled: resultFocus.hand,
  });
  const sendOnce = useSingleFlight(mutation);

  if (alertId === "" || token === "") {
    return (
      <AlertLinkCard
        title={t("confirmIncomplete")}
        description={t("confirmOpenEmail")}
        settingsLink={t("manageSettings")}
      />
    );
  }

  if (mutation.isSuccess) {
    return (
      <AlertLinkCard
        title={t("confirmed")}
        description={t("confirmedBody")}
        settingsLink={t("linkOpenSettings")}
      />
    );
  }

  if (mutation.isError && hasStatus(mutation.error, INVALID_LINK_STATUSES)) {
    return (
      <AlertLinkCard
        title={t("confirmInvalid")}
        description={t("confirmInvalidBody")}
        settingsLink={t("manageSettings")}
      />
    );
  }

  if (mutation.isError && hasStatus(mutation.error, [EXPIRED_STATUS])) {
    return (
      <AlertLinkCard
        title={t("confirmExpired")}
        description={t("confirmExpiredBody")}
        settingsLink={t("manageSettings")}
      />
    );
  }

  return (
    <AlertLinkCard
      key="ask"
      title={mutation.isError ? t("confirmFailed") : t("confirmPrompt")}
      description={mutation.isError ? t("linkRetry") : t("confirmPromptBody")}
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
        <span>{t("confirmAction")}</span>
      </Button>
    </AlertLinkCard>
  );
}
