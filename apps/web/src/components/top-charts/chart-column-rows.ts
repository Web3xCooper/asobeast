import type {
  ChartCaptureSummary,
  ChartEntryItem,
  ChartPage,
} from "@asobeast/shared";
import { formatDayMonth } from "@/lib/format";
import { momentPart, type Phrase } from "@/lib/moment-phrase";

import { chartCopy, type ChartCopy } from "./chart-copy";

export const CHART_COLUMN_ROWS = 25;

export function columnRows(page: Pick<ChartPage, "entries">): ChartEntryItem[] {
  return [...page.entries]
    .sort((a, b) => a.position - b.position)
    .slice(0, CHART_COLUMN_ROWS);
}

export function columnCount(
  page: Pick<ChartPage, "capture" | "dates" | "entries" | "today">,
  date: string | null,
  { t, locale, number }: ChartCopy = chartCopy,
): string {
  if (page.dates.length === 0) return t("columnPending");
  if (!page.capture)
    return t("columnMissing", {
      day: formatDayMonth(date ?? page.today, locale),
    });
  const total = page.entries.length;
  if (!total)
    return t("columnEmpty", { day: formatDayMonth(page.capture.date, locale) });
  return total > CHART_COLUMN_ROWS
    ? t("columnTop", { shown: number(CHART_COLUMN_ROWS), total: number(total) })
    : t("columnTotal", { count: number(total), total });
}

export function capturedLine(
  capture: ChartCaptureSummary,
  { t }: ChartCopy = chartCopy,
): Phrase {
  return capturePhrase(
    t.markup("columnCapture", { moment: captureMarker }),
    capture.capturedAt,
  );
}

export const captureMarker = () => "\u0000";

export function capturePhrase(sentence: string, capturedAt: string): Phrase {
  return sentence
    .split(captureMarker())
    .flatMap<string | ReturnType<typeof momentPart>>((text, index) => [
      ...(index ? [momentPart(capturedAt)] : []),
      ...(text ? [text] : []),
    ]);
}

export function listsNoApps<P extends Pick<ChartPage, "capture" | "entries">>(
  page: P,
): page is P & { capture: ChartCaptureSummary } {
  return page.capture !== null && page.entries.length === 0;
}

export function capturableToday(
  page: Pick<ChartPage, "dates" | "today">,
): boolean {
  return page.dates[0] !== page.today;
}

export function categoryDates(
  pages: readonly Pick<ChartPage, "dates">[],
): string[] {
  return [...new Set(pages.flatMap((page) => page.dates))].sort().reverse();
}
