"use client";

import { Database } from "lucide-react";
import { useTranslations } from "next-intl";
import { REPORT_METRICS, type ReportConfig } from "@asobeast/shared";
import { Badge } from "@/components/ui/badge";
import { sourceLabels } from "./report-labels";

export function ReportBadges({ config }: { config: ReportConfig }) {
  const t = useTranslations("reporting");
  const sources = new Set(
    config.metrics.map((metric) => REPORT_METRICS[metric][0]),
  );
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1">
      {[...sources].map((source) => (
        <Badge
          key={source}
          variant="secondary"
          className="max-w-full gap-1 font-normal"
          title={source === "apptweak" ? t("appTweakNote") : undefined}
        >
          {source === "apptweak" && <Database aria-hidden className="size-3" />}
          <span className="truncate">{t(sourceLabels[source])}</span>
        </Badge>
      ))}
      {sources.has("apptweak") && (
        <span className="text-label text-muted-foreground">
          {t("localZeroCredits")}
        </span>
      )}
    </div>
  );
}
