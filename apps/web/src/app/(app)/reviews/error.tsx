"use client";

import { useTranslations } from "next-intl";
import { ErrorState } from "@/components/layout/ErrorState";

export default function ReviewsError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const translate = useTranslations("workspace.queue");
  return (
    <ErrorState error={error} retry={retry} title={translate("loadFailed")} />
  );
}
