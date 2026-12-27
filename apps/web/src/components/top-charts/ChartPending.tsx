import { useTranslations } from "next-intl";
import type { ChartKey } from "@asobeast/shared";
import { PendingPill } from "@/components/layout/PendingPill";
import { formatCountry, storeLabel } from "@/lib/format";

export function ChartPending({
  chart,
}: {
  chart: Pick<ChartKey, "store" | "country"> | null;
}) {
  const t = useTranslations("workspace.topCharts");
  return (
    <PendingPill
      text={
        chart &&
        t("loadingChart", {
          store: storeLabel(chart.store),
          country: formatCountry(chart.country),
        })
      }
      className="animate-in delay-300 duration-150 fade-in-0 fill-mode-backwards"
    />
  );
}
