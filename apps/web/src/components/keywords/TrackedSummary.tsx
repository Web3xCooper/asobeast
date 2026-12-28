"use client";

import { useTranslations } from "next-intl";
import { useSuspenseQuery } from "@tanstack/react-query";
import { utcDayOf } from "@asobeast/shared";
import { LEDE } from "@/components/layout/panel-classes";
import { formatNumber } from "@/lib/format";
import { keywordMoves, movesSentence } from "@/lib/keyword-day-change";
import { keywordCountriesOptions, keywordsOptions } from "@/lib/queries";

const FIGURE = "numeric font-medium text-foreground";

export function TrackedSummary({ id, market }: { id: string; market: string }) {
  const translateKeywords = useTranslations("keywords");
  const { data: markets } = useSuspenseQuery(keywordCountriesOptions(id));
  const { data: keywords, dataUpdatedAt } = useSuspenseQuery(
    keywordsOptions(id, market),
  );
  const total = markets.reduce((sum, entry) => sum + entry.keywordCount, 0);
  const active = keywords.filter((keyword) => keyword.active).length;
  const moved = movesSentence(keywordMoves(keywords, utcDayOf(dataUpdatedAt)));

  return (
    <p className={LEDE} aria-live="polite">
      <span>
        {translateKeywords.rich(
          keywords.length === total
            ? "trackedSummaryAll"
            : "trackedSummaryPart",
          {
            count: keywords.length,
            countText: formatNumber(keywords.length),
            total: formatNumber(total),
            active: formatNumber(active),
            figure: (text) => <span className={FIGURE}>{text}</span>,
          },
        )}
      </span>
      {moved === null ? null : <span>{`. ${moved}`}</span>}
    </p>
  );
}
