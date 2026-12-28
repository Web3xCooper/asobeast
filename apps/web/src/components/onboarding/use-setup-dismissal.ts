"use client";

import { useSetupTranslations } from "@/components/onboarding/setup-translate";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateAppSetup } from "@/lib/api";
import { invalidateSetupMutation } from "@/lib/queries";
import { setupSaveQueue, toastSetupError } from "./use-setup";

export function useSetupDismissal(appId: string) {
  const client = useQueryClient();
  const t = useSetupTranslations();
  return useMutation({
    ...setupSaveQueue(appId),
    mutationFn: () => updateAppSetup(appId, { status: "dismissed" }),
    onError: (error) => toastSetupError(error, t("saveSetupFailed")),
    onSettled: () => invalidateSetupMutation(client, appId),
  });
}
