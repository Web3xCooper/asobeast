"use client";

import type { KeywordTranslations } from "./keyword-columns";
import { SOURCE_LOCALE } from "@asobeast/shared";
import { createTranslator } from "next-intl";
import englishCatalog from "../../../messages/en/keywords.json";
import { InfoTip } from "@/components/ui/info-tip";
import { SortableHeader } from "@/components/data-table/SortableHeader";
import { nullsLast } from "@/lib/table/sorting";
import { insightsOf } from "@/lib/keyword-insights";
import { InsightsCell } from "./InsightsCell";
import { InsightsTip } from "./InsightsTip";
import { AddedCell } from "./AddedCell";
import {
  CompetitorsInTop10Cell,
  RevealCell,
  VolatilityCell,
} from "./keyword-cells";
import { revealLabel, revealRank } from "./score-signals";
import { TopAppsCell } from "./TopAppsCell";
import {
  keywordColumnHelper as columnHelper,
  SORTABLE,
} from "./keyword-column-helper";

const englishKeywords = createTranslator({
  locale: SOURCE_LOCALE,
  messages: { keywords: englishCatalog },
  namespace: "keywords",
});

export function addedColumn(translateKeywords: KeywordTranslations) {
  return columnHelper.accessor((row) => nullsLast(row.trackedAt ?? null), {
    id: "added",
    meta: { label: translateKeywords("added"), hiddenByDefault: true },
    ...SORTABLE,
    sortDescFirst: true,
    header: ({ column }) => (
      <SortableHeader column={column} label={translateKeywords("added")} />
    ),
    cell: ({ row }) => <AddedCell trackedAt={row.original.trackedAt ?? null} />,
  });
}

export function revealColumn(
  translateKeywords: KeywordTranslations = englishKeywords,
) {
  return columnHelper.accessor(
    (row) => nullsLast(revealRank(row.scoreSignals ?? null)),
    {
      id: "reveal",
      meta: { label: translateKeywords("reveal"), hiddenByDefault: true },
      ...SORTABLE,
      sortDescFirst: false,
      header: ({ column }) => (
        <span className="inline-flex items-center gap-1">
          <SortableHeader column={column} label={translateKeywords("reveal")} />
          <InfoTip
            label={translateKeywords("aboutTheReveal")}
            title={translateKeywords("whenTheStoreSuggestsTheKeyword")}
            summary={translateKeywords("howManyLettersAShopperTypes", {
              full: translateKeywords("revealFullPhrase"),
              absent: translateKeywords("revealNotSuggested"),
              dash: translateKeywords("revealDash"),
            })}
          />
        </span>
      ),
      cell: ({ row }) => (
        <RevealCell label={revealLabel(row.original.scoreSignals ?? null)} />
      ),
    },
  );
}

export function competitorsColumn(translateKeywords: KeywordTranslations) {
  return columnHelper.accessor(
    (row) => nullsLast(row.competitorsInTop10 ?? null),
    {
      id: "competitors",
      meta: {
        label: translateKeywords("competitorsInTop10"),
        hiddenByDefault: true,
        numeric: true,
      },
      ...SORTABLE,
      sortDescFirst: true,
      header: ({ column }) => (
        <span className="inline-flex items-center gap-1">
          <SortableHeader
            column={column}
            label={translateKeywords("competitorsInTop10")}
          />
          <InfoTip
            label={translateKeywords("aboutCompetitorsInTheTop10")}
            title={translateKeywords("competitorsInTheTop10")}
            summary={translateKeywords("howManyOfYourCompetitorsRank")}
          />
        </span>
      ),
      cell: ({ row }) => (
        <CompetitorsInTop10Cell
          value={row.original.competitorsInTop10 ?? null}
        />
      ),
    },
  );
}

export function insightsColumn(
  translateKeywords: KeywordTranslations,
  today: string,
  multiMarket: boolean,
) {
  return columnHelper.accessor((row) => insightsOf(row, today).length, {
    id: "insights",
    meta: { label: translateKeywords("insights") },
    enableSorting: false,
    header: () => (
      <span className="inline-flex items-center gap-1">
        <span>{translateKeywords("insights")}</span>
        <InsightsTip />
      </span>
    ),
    cell: ({ row }) => (
      <InsightsCell
        keyword={row.original}
        today={today}
        multiMarket={multiMarket}
      />
    ),
  });
}

export function volatilityColumn(translateKeywords: KeywordTranslations) {
  return columnHelper.accessor((row) => nullsLast(row.serpVolatility7d), {
    id: "volatility",
    meta: {
      label: translateKeywords("volatility"),
      numeric: true,
      hiddenByDefault: true,
    },
    ...SORTABLE,
    sortDescFirst: true,
    header: ({ column }) => (
      <span className="inline-flex items-center gap-1">
        <SortableHeader
          column={column}
          label={translateKeywords("volatility")}
        />
        <InfoTip
          label={translateKeywords("aboutVolatility")}
          title={translateKeywords("volatility")}
          summary={translateKeywords("howMuchTheTop10Changed")}
        />
      </span>
    ),
    cell: ({ row }) => <VolatilityCell value={row.original.serpVolatility7d} />,
  });
}

export function topAppsColumn(
  translateKeywords: KeywordTranslations,
  onOpenSerp: (keywordId: string) => void,
) {
  return columnHelper.accessor((row) => row.topApps ?? null, {
    id: "topApps",
    meta: { label: translateKeywords("columnTopApps") },
    enableSorting: false,
    header: "Top apps",
    cell: ({ row }) => (
      <TopAppsCell
        keyword={row.original}
        onOpen={() => onOpenSerp(row.original.keywordId)}
      />
    ),
  });
}
