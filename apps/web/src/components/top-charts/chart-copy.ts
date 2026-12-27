import { SOURCE_LOCALE } from "@asobeast/shared";
import { createTranslator, type useTranslations } from "next-intl";
import workspace from "../../../messages/en/workspace.json";
import { formatNumber } from "@/lib/format";

export interface ChartCopy {
  t: ReturnType<typeof useTranslations<"workspace.topCharts">>;
  number: (value: number) => string;
  locale: string;
}

export function chartCopyFor(t: ChartCopy["t"], locale: string): ChartCopy {
  return {
    t,
    locale,
    number: (value: number) => formatNumber(value, locale),
  };
}

export const chartCopy = chartCopyFor(
  createTranslator({
    locale: SOURCE_LOCALE,
    messages: { workspace },
    namespace: "workspace.topCharts",
  }),
  SOURCE_LOCALE,
);
