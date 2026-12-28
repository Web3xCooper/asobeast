import { listsNoApps, type KeywordDiscoveryList } from "@asobeast/shared";
import { englishSetup, type SetupTranslate } from "./setup-translate";
import { rankText } from "@/components/keywords/discovery/discovery-rows";

export const FIRST_DISCOVERIES_LIMIT = 5;

export interface FirstDiscoveryRow {
  keywordId: string;
  text: string;
  rank: string;
}

export type FirstDiscoveries =
  | { status: "collecting" }
  | { status: "ready"; headline: string; rows: FirstDiscoveryRow[] };

const rankOf = (
  item: KeywordDiscoveryList["items"][number],
  t: SetupTranslate,
): string => {
  if (item.position !== null) return `#${item.position}`;
  if (listsNoApps(item.resultCount)) return t("noAppsForSearch");
  return rankText(item) ?? t("notCheckedYet");
};

function headlineOf(list: KeywordDiscoveryList, t: SetupTranslate): string {
  const { counts, items } = list;
  if (counts.ranked > 0) {
    return t("foundKeywordsRanked", {
      count: counts.all,
      ranked: counts.ranked,
    });
  }
  if (items.some(({ checkedOn }) => checkedOn !== null)) {
    return t("foundKeywordsNoneRank", { count: counts.all });
  }
  return items.length < counts.all
    ? t("foundKeywordsShownUnchecked", { count: counts.all })
    : t("foundKeywordsUnchecked", { count: counts.all });
}

const isCollecting = ({ checks, counts }: KeywordDiscoveryList): boolean =>
  checks.checkedAt === null && counts.ranked === 0 && checks.pending > 0;

export function firstDiscoveries(
  list: KeywordDiscoveryList | undefined,
  t: SetupTranslate = englishSetup,
): FirstDiscoveries | null {
  if (!list) return null;
  if (isCollecting(list)) return { status: "collecting" };
  if (list.items.length === 0) return null;
  return {
    status: "ready",
    headline: headlineOf(list, t),
    rows: list.items.slice(0, FIRST_DISCOVERIES_LIMIT).map((item) => ({
      keywordId: item.keywordId,
      text: item.text,
      rank: rankOf(item, t),
    })),
  };
}
