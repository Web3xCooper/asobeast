"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ReviewReplyVariable } from "@asobeast/shared";
import { formatList } from "@/lib/format";

export function UnfilledVariablesLine({
  id,
  variables,
}: {
  id: string;
  variables: readonly ReviewReplyVariable[];
}) {
  const copyText = useTranslations("workspace.queue.composer");
  const locale = useLocale();
  return (
    <p id={id} aria-live="polite" className="text-caption text-warning">
      {variables.length > 0
        ? copyText("unfilled", {
            variables: formatList(
              variables.map((variable) => `{${variable}}`),
              locale,
            ),
          })
        : null}
    </p>
  );
}
