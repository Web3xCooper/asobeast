"use client";

import { useSetupTranslations } from "@/components/onboarding/setup-translate";

import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { toast } from "sonner";
import type { AppSetupState, AppSetupUpdateRequest } from "@asobeast/shared";
import { ApiError, updateAppSetup } from "@/lib/api";
import { invalidateSetupMutation, setupKey, setupOptions } from "@/lib/queries";
import { englishSetup } from "./setup-translate";
import { applySetupPatch, type SetupTransition } from "./setup-transitions";

interface SetupSave {
  patch: AppSetupUpdateRequest;
  previous: AppSetupState;
}

export const setupSaveQueue = (id: string) => ({
  mutationKey: setupKey(id),
  scope: { id: setupKey(id).join(":") },
});

export function toastSetupError(
  error: unknown,
  fallback: string = englishSetup("saveSetupFailed"),
): void {
  toast.error(error instanceof ApiError ? error.envelope.message : fallback);
}

export function useSetup(id: string) {
  const t = useSetupTranslations();
  const client = useQueryClient();
  const queryKey = setupKey(id);
  const { data: setup } = useSuspenseQuery(setupOptions(id));
  const isLastSave = () => client.isMutating({ mutationKey: queryKey }) === 1;
  const mutation = useMutation({
    ...setupSaveQueue(id),
    mutationFn: ({ patch }: SetupSave) => updateAppSetup(id, patch),
    onError: (error, { previous }) => {
      if (isLastSave()) client.setQueryData(queryKey, previous);
      toastSetupError(error, t("saveSetupFailed"));
    },
    onSettled: () =>
      isLastSave() ? invalidateSetupMutation(client, id) : undefined,
  });

  const apply = (
    transition: SetupTransition,
    onSaved?: () => void,
    onFailed?: () => void,
  ) => {
    const current = client.getQueryData<AppSetupState>(queryKey) ?? setup;
    const patch = transition(current);
    if (!patch) return;
    void client.cancelQueries({ queryKey });
    client.setQueryData(queryKey, applySetupPatch(current, patch, new Date()));
    mutation.mutate(
      { patch, previous: current },
      { onSuccess: onSaved, onError: onFailed },
    );
  };

  return { setup, apply };
}
