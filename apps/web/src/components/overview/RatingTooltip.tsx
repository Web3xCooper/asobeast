"use client";

import { useTranslations, useLocale } from "next-intl";

import {
  SeriesTooltip,
  type SeriesTooltipItem,
} from "@/components/charts/SeriesTooltip";
import { formatDayMonth, formatNumber } from "@/lib/format";
import type { RatingRow } from "./rating-trend";

const PRECISE_DIGITS = 2;

type SeriesKey = "ratingAvg" | "newAverage";
type RatingLabels = Record<SeriesKey, string>;

export const RATING_SERIES_ORDER: SeriesKey[] = ["ratingAvg", "newAverage"];

function tooltipItem(
  key: SeriesKey,
  value: number,
  labels: RatingLabels,
): SeriesTooltipItem {
  const index = RATING_SERIES_ORDER.indexOf(key);
  return {
    key,
    index,
    color: `var(--color-${key})`,
    label: labels[key],
    value: value.toFixed(PRECISE_DIGITS),
    sortBy: index,
  };
}

export function RatingTooltip({
  active,
  label,
  rows,
  labels,
}: {
  active?: boolean;
  label?: string | number;
  labels: RatingLabels;
  rows: RatingRow[];
}) {
  const translateCopy = useTranslations("dashboard.ratingTooltipCopy");
  const locale = useLocale();
  if (!active || label === undefined) return null;
  const row = rows.find((candidate) => candidate.date === label);
  if (!row) return null;
  return (
    <SeriesTooltip
      title={formatDayMonth(row.date, locale)}
      items={[
        tooltipItem("ratingAvg", row.ratingAvg, labels),
        ...(row.newAverage === null
          ? []
          : [tooltipItem("newAverage", row.newAverage, labels)]),
      ]}
      footer={
        row.ratingCount === null ? null : (
          <p className="text-muted-foreground">
            {translateCopy("ratingCount", {
              count: row.ratingCount,
              formatted: formatNumber(row.ratingCount),
            })}
          </p>
        )
      }
    />
  );
}
