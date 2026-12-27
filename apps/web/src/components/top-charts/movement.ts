import type { ChartCaptureSummary, ChartCompareWindow } from "@asobeast/shared";
import type { Moved } from "@/components/movement/movement-text";
import { formatDayMonth } from "@/lib/format";

import { chartCopy, type ChartCopy } from "./chart-copy";

const WINDOW_KEYS = {
  "1d": "compareMissingDay",
  "7d": "compareMissingWeek",
  "30d": "compareMissingMonth",
} as const;

export function movementSortValue({ movement, delta }: Moved): number {
  if (movement === "new") return Number.NEGATIVE_INFINITY;
  if (movement === "none") return Number.POSITIVE_INFINITY;
  return delta ?? 0;
}

export function compareLabel(
  window: ChartCompareWindow,
  comparison: ChartCaptureSummary | null,
  { t, locale }: ChartCopy = chartCopy,
): string {
  return comparison
    ? t("compareDate", { day: formatDayMonth(comparison.date, locale) })
    : t(WINDOW_KEYS[window]);
}
