"use client";

import { ErrorState } from "@/components/layout/ErrorState";
import type { AdminSection } from "@/lib/admin-sections";
import { adminRecovery } from "@/lib/admin-recovery";
import { useAdminText } from "@/lib/admin-text";

export interface AdminErrorProps {
  error: Error & { digest?: string };
  retry: () => void;
}

export function AdminError({
  section,
  error,
  retry,
}: AdminErrorProps & { section: AdminSection["label"] }) {
  const text = useAdminText();
  return (
    <ErrorState
      error={error}
      retry={retry}
      recovery={adminRecovery(error, text)}
      title={text.t(`errors.${section}`)}
      retryLabel={text.t("errors.retry")}
    />
  );
}
