"use client";

import { useTranslations } from "next-intl";
import { ErrorState } from "@/components/layout/ErrorState";

export default function AlertsError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const t = useTranslations("workspace.alerts");
  return (
    <ErrorState
      error={error}
      retry={retry}
      title={t("loadFailed")}
      retryLabel={t("retry")}
      statusPageNotice={(link) =>
        t.rich("statusPageNotice", {
          link,
          text: (text) => <span>{text}</span>,
        })
      }
    />
  );
}
