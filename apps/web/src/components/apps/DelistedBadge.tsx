"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { formatMomentDate } from "@/lib/format";
import { useViewerZone } from "@/lib/use-viewer-zone";

export function DelistedBadge({ since }: { since: string }) {
  const translateCopy = useTranslations("appManagement.delistedBadgeCopy");
  const translate = useTranslations("appManagement");
  const zone = useViewerZone();
  return (
    <Badge
      variant="warning"
      className="w-fit"
      title={translateCopy("delistedSince", {
        date: formatMomentDate(since, zone),
      })}
    >
      {translate("delisted")}
    </Badge>
  );
}
