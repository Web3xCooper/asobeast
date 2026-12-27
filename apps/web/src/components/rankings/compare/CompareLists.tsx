"use client";

import { useLocale, useTranslations } from "next-intl";
import { useQueryState } from "nuqs";
import type { ComparedKeyword, RankingsComparison } from "@asobeast/shared";
import { Tabs, TabsList, TabsOption } from "@/components/ui/tabs";
import { formatDay, formatNumber } from "@/lib/format";
import { COMPARE_LISTS, compareListParser } from "@/lib/search-params";
import { betweenPeriod } from "../mover-change";
import { MoverList } from "../MoverList";
import { keywordChartHref, listRows } from "./compare-lists";

function KeywordLead({
  row,
  showMarket,
}: {
  row: ComparedKeyword;
  showMarket: boolean;
}) {
  return (
    <>
      <bdi className="truncate">{row.text}</bdi>
      {showMarket ? (
        <span className="text-label text-muted-foreground">{row.country}</span>
      ) : null}
    </>
  );
}

const moveKeys = {
  entered: { label: "moveEnteredLabel", empty: "moveEnteredEmpty" },
  left: { label: "moveLeftLabel", empty: "moveLeftEmpty" },
  ranked: { label: "moveRankedLabel", empty: "moveRankedEmpty" },
  unranked: { label: "moveUnrankedLabel", empty: "moveUnrankedEmpty" },
} as const;

export function CompareLists({
  id,
  country,
  comparison,
  fromDay,
  toDay,
}: {
  id: string;
  country: string | undefined;
  comparison: RankingsComparison;
  fromDay: string;
  toDay: string;
}) {
  const t = useTranslations("storeAnalysis.rankings");
  const locale = useLocale();
  const [list, setList] = useQueryState("compareList", compareListParser);

  if (fromDay === toDay) {
    return (
      <p className="text-body text-muted-foreground">
        {t("compareSameDay", { day: formatDay(toDay, locale) })}
      </p>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Tabs
        value={list}
        onValueChange={(next) =>
          void setList(compareListParser.parse(next), { history: "replace" })
        }
      >
        <TabsList aria-label={t("compareMovedTabs")} scrollable>
          {COMPARE_LISTS.map((value) => (
            <TabsOption key={value} value={value}>
              {`${t(moveKeys[value].label)} · ${formatNumber(listRows(comparison, value).length, locale)}`}
            </TabsOption>
          ))}
        </TabsList>
      </Tabs>
      <MoverList
        movers={listRows(comparison, list)}
        period={{
          ...betweenPeriod(fromDay, toDay),
          comparedDays: { from: fromDay, to: toDay },
        }}
        empty={t(moveKeys[list].empty)}
        hrefOf={(row) => keywordChartHref(id, row.keywordId, country)}
        lead={(row) => <KeywordLead row={row} showMarket={!country} />}
      />
    </div>
  );
}
