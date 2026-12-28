"use client";

import { useTranslations } from "next-intl";
import { ErrorState } from "@/components/layout/ErrorState";

export default function ReportingError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const t = useTranslations("reporting");
  return (
    <ErrorState
      error={error}
      retry={retry}
      title={t("loadFailed")}
      retryLabel={t("retry")}
    />
  );
}
