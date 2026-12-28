"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ApiError } from "@/lib/api/client";
import { invalidateReporting } from "@/lib/queries";

export function useStudioSave<T>() {
  const client = useQueryClient();
  const t = useTranslations("reporting");
  return useMutation({
    mutationFn: (operation: () => Promise<T>) => operation(),
    onSuccess: () => invalidateReporting(client),
    onError: (error) =>
      toast.error(
        t(
          error instanceof ApiError && error.envelope.statusCode === 409
            ? "layoutConflict"
            : "saveFailed",
        ),
      ),
  });
}
