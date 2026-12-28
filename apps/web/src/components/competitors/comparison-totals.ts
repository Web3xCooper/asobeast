import type { KeywordComparisonRow } from "@asobeast/shared";
import { effectiveChecked, effectivePosition } from "./comparison-checks";

const TOP_TEN = 10;

export interface HeadToHead {
  lead: number;
  trail: number;
}

export function headToHead(
  rows: readonly KeywordComparisonRow[],
  appId: string,
  competitorId: string,
): HeadToHead {
  const totals = { lead: 0, trail: 0 };
  for (const row of rows) {
    if (!effectiveChecked(row, appId) || !effectiveChecked(row, competitorId))
      continue;
    const yours = effectivePosition(row, appId, row.you);
    const theirs = effectivePosition(
      row,
      competitorId,
      row.positions[competitorId] ?? null,
    );
    if (yours === null && theirs === null) continue;
    if (theirs === null || (yours !== null && yours < theirs)) {
      totals.lead += 1;
    } else if (yours === null || theirs < yours) {
      totals.trail += 1;
    }
  }
  return totals;
}

export function topTenCount(
  rows: readonly KeywordComparisonRow[],
  appId: string,
): number {
  return rows.filter((row) => {
    const position = effectivePosition(row, appId, row.you);
    return (
      effectiveChecked(row, appId) && position !== null && position <= TOP_TEN
    );
  }).length;
}

export function headToHeadText({ lead, trail }: HeadToHead): string {
  return `You lead ${lead}, trail ${trail}`;
}

export function keywordCountText(count: number): string {
  return `${count} ${count === 1 ? "keyword" : "keywords"}`;
}
