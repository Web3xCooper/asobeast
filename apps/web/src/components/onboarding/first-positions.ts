import { listsNoApps, type TrackedKeywordItem } from "@asobeast/shared";
import { englishSetup, type SetupTranslate } from "./setup-translate";
import { activeKeywordCount } from "./setup-progress";

export const FIRST_POSITIONS_LIMIT = 8;

export interface FirstPositionRow {
  keywordId: string;
  text: string;
  position: number | null;
  depth: number;
  resultCount: number | null;
}

const byPosition = (a: FirstPositionRow, b: FirstPositionRow): number => {
  if (a.position !== b.position) {
    if (a.position === null) return 1;
    if (b.position === null) return -1;
    return a.position - b.position;
  }
  return a.text.localeCompare(b.text);
};

function checkedRows(
  keywords: readonly TrackedKeywordItem[],
): FirstPositionRow[] {
  return keywords
    .flatMap((keyword) =>
      keyword.active && keyword.latestDepth !== null
        ? [
            {
              keywordId: keyword.keywordId,
              text: keyword.text,
              position: keyword.latestPosition,
              depth: keyword.latestDepth,
              resultCount: keyword.latestResultCount ?? null,
            },
          ]
        : [],
    )
    .sort(byPosition);
}

export interface FirstPositions {
  headline: string;
  rows: FirstPositionRow[];
}

function headlineOf(
  checked: FirstPositionRow[],
  tracked: number,
  t: SetupTranslate,
): string {
  const best = checked[0];
  if (!best) return t("positionsCollecting", { count: tracked });
  if (best.position !== null) {
    return t("bestPosition", { position: best.position, keyword: best.text });
  }
  if (checked.every((row) => listsNoApps(row.resultCount))) {
    return t("positionsNoApps", { checked: checked.length, count: tracked });
  }
  const depth = Math.min(...checked.map((row) => row.depth));
  return t("positionsOutsideTop", {
    checked: checked.length,
    count: tracked,
    depth,
  });
}

export function firstPositions(
  keywords: readonly TrackedKeywordItem[],
  t: SetupTranslate = englishSetup,
): FirstPositions {
  const checked = checkedRows(keywords);
  return {
    headline: headlineOf(checked, activeKeywordCount(keywords), t),
    rows: checked.slice(0, FIRST_POSITIONS_LIMIT),
  };
}

export function positionLabel(
  row: FirstPositionRow,
  t: SetupTranslate = englishSetup,
): string {
  if (row.position !== null) return `#${row.position}`;
  return listsNoApps(row.resultCount)
    ? t("noAppsForSearch")
    : t("notInTop", { depth: row.depth });
}
