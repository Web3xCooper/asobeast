import { useLocale, useTranslations } from "next-intl";
import type { ChartKey } from "@asobeast/shared";
import { PendingPill } from "@/components/layout/PendingPill";
import { formatCountryForLocale, storeLabel } from "@/lib/format";

export function ChartPending({
  chart,
}: {
  chart: Pick<ChartKey, "store" | "country"> | null;
}) {
  const t = useTranslations("workspace.topCharts");
  const locale = useLocale();
  return (
    <PendingPill
      text={
        chart &&
        t("loadingChart", {
          store: storeLabel(chart.store),
          country: formatCountryForLocale(chart.country, locale),
        })
      }
      className="animate-in delay-300 duration-150 fade-in-0 fill-mode-backwards"
    />
  );
}
