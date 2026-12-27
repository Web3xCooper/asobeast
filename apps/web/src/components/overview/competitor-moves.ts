import {
  listsNoApps,
  type CompetitorMove,
  type CompetitorMoveCheck,
  type CompetitorMoveKeyword,
  type CompetitorMoveKind,
} from "@asobeast/shared";
import { sectionLink } from "@/lib/app-sections";
import { pluralize } from "@/lib/format";

export const COMPETITOR_MOVES_SHOWN = 8;

export interface MoveLine {
  key: string;
  date: string;
  iconUrl: string | null;
  move: CompetitorMove;
  emptySearch: boolean;
  href: string;
}

const HOME_FACTS: ReadonlySet<CompetitorMoveKind> = new Set([
  "delisted",
  "version",
  "ratingSpike",
]);

const listsNoAppsIn = (checks: readonly CompetitorMoveCheck[]): boolean =>
  checks.some(
    (check) => check.position === null && listsNoApps(check.resultCount),
  );

const keywordHref = (appId: string, keyword: CompetitorMoveKeyword) =>
  sectionLink(appId, "competitors", {
    country: keyword.country,
    keyword: keyword.id,
  });

function moveDestination(move: CompetitorMove, appId: string) {
  const competitorId = move.competitor.id;
  switch (move.kind) {
    case "delisted":
      return { href: sectionLink(competitorId, ""), emptySearch: false };
    case "version":
      return { href: sectionLink(competitorId, "changes"), emptySearch: false };
    case "ratingSpike":
      return {
        href: sectionLink(competitorId, "", { visView: "rating" }),
        emptySearch: false,
      };
    case "overtook":
      return {
        href: keywordHref(appId, move.keyword),
        emptySearch: listsNoAppsIn([move.them, move.you]),
      };
    case "enteredTopTen":
    case "leftTopTen":
      return {
        href: keywordHref(appId, move.keyword),
        emptySearch: listsNoAppsIn([move.from, move.to]),
      };
    default:
      return null;
  }
}

const keywordIdOf = (move: CompetitorMove): string =>
  "keyword" in move ? move.keyword.id : "";

export function moveLine(move: CompetitorMove, appId: string): MoveLine | null {
  const destination = moveDestination(move, appId);
  if (destination === null) return null;
  return {
    ...destination,
    move,
    key: [move.kind, move.competitor.id, move.date, keywordIdOf(move)].join(
      ":",
    ),
    date: move.date,
    iconUrl: move.competitor.iconUrl,
  };
}

export function movesInScope(
  moves: readonly CompetitorMove[],
  country: string | undefined,
): CompetitorMove[] {
  if (country === undefined) return [...moves];
  return moves.filter(
    (move) =>
      HOME_FACTS.has(move.kind) ||
      ("keyword" in move && move.keyword.country === country),
  );
}

export function moveCount(count: number): string {
  return pluralize(count, "move");
}
