import {
  isRanked,
  listsNoApps,
  type CompetitorMove,
  type CompetitorMoveCheck,
} from "@asobeast/shared";
import type { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
  formatCountryForLocale,
  formatMeasure,
  formatNumber,
} from "@/lib/format";

type Translate = ReturnType<typeof useTranslations<"appManagement.overview">>;

export const moveEventKey = {
  delisted: "moveDelisted",
  version: "moveRelease",
  ratingSpike: "moveRatingJump",
  overtook: "movePassed",
  enteredTopTen: "moveEntered",
  leftTopTen: "moveLeft",
} as const;

function positionOf(check: CompetitorMoveCheck, t: Translate, locale: string) {
  if (isRanked(check.position)) return formatNumber(check.position, locale);
  if (listsNoApps(check.resultCount)) return t("moveNoApps");
  return `>${formatNumber(check.depth, locale)}`;
}

export function moveSentence(
  move: CompetitorMove,
  t: Translate,
  locale: string,
  emphasize: {
    app: (name: string) => ReactNode;
    keyword: (word: string) => ReactNode;
  },
) {
  const app = () => emphasize.app(move.competitor.name ?? t("moveUnnamed"));
  switch (move.kind) {
    case "delisted":
      return t.rich("moveDelistedBody", { app });
    case "version":
      return t.rich("moveReleaseBody", { app, version: move.to });
    case "ratingSpike": {
      const added = formatNumber(move.added, locale);
      return move.usual === 0
        ? t.rich("moveRatingNoneBody", { app, added })
        : t.rich("moveRatingBody", {
            app,
            added,
            ratio: formatNumber(Math.round(move.added / move.usual), locale),
            usual: formatMeasure(move.usual),
          });
    }
    case "overtook":
      return t.rich("movePassedBody", {
        app,
        keyword: () => emphasize.keyword(move.keyword.text),
        market: formatCountryForLocale(move.keyword.country, locale),
        them: positionOf(move.them, t, locale),
        you: positionOf(move.you, t, locale),
      });
    case "enteredTopTen":
    case "leftTopTen":
      return t.rich(
        move.kind === "enteredTopTen" ? "moveEnteredBody" : "moveLeftBody",
        {
          app,
          keyword: () => emphasize.keyword(move.keyword.text),
          market: formatCountryForLocale(move.keyword.country, locale),
          from: positionOf(move.from, t, locale),
          to: positionOf(move.to, t, locale),
        },
      );
  }
}
