import { englishSetup, type SetupTranslate } from "./setup-translate";
import type {
  FirstRunStage,
  FirstRunStageStatus,
  FirstRunStatus,
} from "@asobeast/shared";
import { formatRelativeTime } from "@/lib/format";

export type FirstRunRowState = "ready" | "waiting";

export interface FirstRunRow {
  stage: FirstRunStage;
  label: string;
  state: FirstRunRowState;
  progress: string | null;
  detail: string;
}

const LABELS = {
  metadata: "timelineLabelsMetadata",
  keywords: "timelineLabelsKeywords",
  rankings: "timelineLabelsRankings",
  scores: "timelineLabelsScores",
  reviews: "timelineLabelsReviews",
  history: "timelineLabelsHistory",
} as const;

const READY = {
  metadata: "timelineReadyMetadata",
  keywords: "timelineReadyKeywords",
  rankings: "timelineReadyRankings",
  scores: "timelineReadyScores",
  reviews: "timelineReadyReviews",
  history: "timelineReadyHistory",
} as const;

const NOTHING_EXPECTED = {
  metadata: "timelineNothingMetadata",
  keywords: "timelineNothingKeywords",
  rankings: "timelineNothingRankings",
  scores: "timelineNothingScores",
  reviews: "timelineNothingReviews",
  history: "timelineNothingHistory",
} as const;

function waitingDetail(
  row: FirstRunStageStatus,
  now: number,
  t: SetupTranslate,
  locale?: string,
): string {
  const when = row.expectedBy
    ? formatRelativeTime(row.expectedBy, now, locale)
    : null;

  switch (row.stage) {
    case "metadata":
      return t("timelineWaitingMetadata");
    case "keywords":
      return t("timelineWaitingKeywords");
    case "rankings":
      return when
        ? t("timelineWaitingRankingsAt", { when })
        : t("timelineWaitingRankings");
    case "scores":
      return when
        ? t("timelineWaitingScoresAt", { when })
        : t("timelineWaitingScores");
    case "reviews":
      return t("timelineWaitingReviews");
    case "history":
      return t("timelineWaitingHistory");
  }
}

function detailOf(
  row: FirstRunStageStatus,
  now: number,
  t: SetupTranslate,
  locale?: string,
): string {
  if (row.total === 0) return t(NOTHING_EXPECTED[row.stage]);
  return row.complete
    ? t(READY[row.stage])
    : waitingDetail(row, now, t, locale);
}

export function firstRunRows(
  status: FirstRunStatus,
  now: number,
  t: SetupTranslate = englishSetup,
  locale?: string,
): FirstRunRow[] {
  return status.stages.map((row) => ({
    stage: row.stage,
    label: t(LABELS[row.stage]),
    state: row.complete ? "ready" : "waiting",
    progress:
      row.total > 1
        ? t("timelineProgress", { ready: row.ready, total: row.total })
        : null,
    detail: detailOf(row, now, t, locale),
  }));
}

export function firstRunHeadline(
  status: FirstRunStatus,
  t: SetupTranslate = englishSetup,
): string {
  const waiting = status.stages.filter((row) => !row.complete).length;

  if (waiting === 0) return t("timelineComplete");
  return waiting === 1
    ? t("timelineOneWaiting")
    : t("timelineManyWaiting", { count: waiting });
}

const listingWaiting = (status: FirstRunStatus): boolean =>
  status.stages.some((row) => row.stage === "metadata" && !row.complete);

export function listingSettled(
  previous: FirstRunStatus | undefined,
  next: FirstRunStatus | undefined,
): boolean {
  return (
    previous !== undefined &&
    next !== undefined &&
    listingWaiting(previous) &&
    !listingWaiting(next)
  );
}

const rankingsStage = (status: FirstRunStatus) =>
  status.stages.find((row) => row.stage === "rankings");

export const rankingsTracked = (status: FirstRunStatus): boolean =>
  (rankingsStage(status)?.total ?? 0) > 0;

export const rankingsCollecting = (status: FirstRunStatus | undefined) =>
  status ? rankingsStage(status)?.complete === false : false;

export function rankingsFinished(
  previous: FirstRunStatus | undefined,
  next: FirstRunStatus | undefined,
): boolean {
  return (
    rankingsCollecting(previous) &&
    next !== undefined &&
    !rankingsCollecting(next)
  );
}

export function rankingsAdvanced(
  previous: FirstRunStatus | undefined,
  next: FirstRunStatus | undefined,
): boolean {
  return (
    previous !== undefined &&
    next !== undefined &&
    (rankingsStage(next)?.ready ?? 0) > (rankingsStage(previous)?.ready ?? 0)
  );
}
