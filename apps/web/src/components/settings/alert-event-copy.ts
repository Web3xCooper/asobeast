import type { useTranslations } from "next-intl";
import {
  ESSENTIAL_ALERT_EVENTS,
  normalizeReviewScores,
  RATING_DROP_MIN_TENTHS,
  reviewScoresLabel,
  selectedReviewScores,
  type WebhookEvent,
} from "@asobeast/shared";
import { formatList, formatNumber } from "@/lib/format";
import { ALERT_RULE_ORDER, ALERT_RULES } from "./alert-rules";
import { thresholdBadge } from "./alert-thresholds";

export const EVENT_LABELS = Object.fromEntries(
  ALERT_RULE_ORDER.map((event) => [event, ALERT_RULES[event].title]),
) as Record<WebhookEvent, string>;

export const eventLabel = (event: WebhookEvent): string =>
  EVENT_LABELS[event] ?? "Alert";

export const PICKER_EVENTS = ALERT_RULE_ORDER;

export const DEFAULT_ALERT_EVENTS: readonly WebhookEvent[] = [
  ...ESSENTIAL_ALERT_EVENTS,
];

export const DEFAULT_RANK_TEXT = "10";

export interface AlertSubscriptionChange {
  events: WebhookEvent[];
  reviewScores?: number[];
  confirmDrops?: boolean;
  ratingDropTenths?: number;
  rankDropThreshold?: number | null;
}

export function reviewScoresToSend(
  events: readonly WebhookEvent[],
  ticked: readonly number[],
): number[] | undefined {
  return events.includes("review.new")
    ? normalizeReviewScores(ticked)
    : undefined;
}

export function ratingDropTenthsToSend(
  events: readonly WebhookEvent[],
  tenths: number,
): number | undefined {
  return events.includes("rating.dropped") ? tenths : undefined;
}

export function needsAStar(
  events: readonly WebhookEvent[],
  ticked: readonly number[],
): boolean {
  return events.includes("review.new") && ticked.length === 0;
}

export interface ChannelThresholds {
  ratingDropTenths?: number;
  rankDropThreshold?: number | null;
}

export function eventBadgeLabel(
  event: WebhookEvent,
  reviewScores: readonly number[] | undefined,
  thresholds: ChannelThresholds = {},
): string {
  if (event === "review.new" && reviewScores && reviewScores.length > 0) {
    return `${EVENT_LABELS[event]} · ${reviewScoresLabel(reviewScores)}`;
  }
  if (event === "rating.dropped" && thresholds.ratingDropTenths !== undefined) {
    return thresholdBadge(event, thresholds.ratingDropTenths);
  }
  if (
    event === "rank.dropped" &&
    typeof thresholds.rankDropThreshold === "number"
  ) {
    return thresholdBadge(event, thresholds.rankDropThreshold);
  }
  return EVENT_LABELS[event];
}

type SettingsTranslate = ReturnType<
  typeof useTranslations<"workspace.settings">
>;

function localizedReviewScoresLabel(
  reviewScores: readonly number[] | undefined,
  translate: SettingsTranslate,
  locale: string,
): string {
  const selected = selectedReviewScores(reviewScores);
  if (selected.length === 5) return translate("reviewScoresEvery");
  const scores = selected.map((score) => formatNumber(score, locale));
  if (selected.length === 1) {
    const score = selected[0];
    return translate(score === 1 ? "alertStarOne" : "alertStarOther", {
      count: scores[0],
    });
  }
  const first = selected[0];
  const last = selected[selected.length - 1];
  if (selected.length >= 3 && last - first + 1 === selected.length) {
    return translate("reviewScoresRange", {
      first: scores[0],
      last: formatNumber(last, locale),
    });
  }
  return translate("reviewScoresList", {
    scores: formatList(scores, locale, "short"),
  });
}

export interface LocalizedBadgeOptions extends ChannelThresholds {
  translate: SettingsTranslate;
  locale: string;
}

export function localizedEventBadgeLabel(
  event: WebhookEvent,
  reviewScores: readonly number[] | undefined,
  options: LocalizedBadgeOptions,
): string {
  const { translate, locale } = options;
  const title = translate(`alertRuleEvents.${event}.title`);
  let detail: string | null = null;
  if (event === "review.new" && reviewScores && reviewScores.length > 0) {
    detail = localizedReviewScoresLabel(reviewScores, translate, locale);
  } else if (
    event === "rating.dropped" &&
    options.ratingDropTenths !== undefined
  ) {
    const tenths = options.ratingDropTenths;
    detail = translate(
      tenths === RATING_DROP_MIN_TENTHS || tenths === 10
        ? "alertStarOne"
        : "alertStarOther",
      { count: formatNumber(tenths / 10, locale) },
    );
  } else if (
    event === "rank.dropped" &&
    typeof options.rankDropThreshold === "number"
  ) {
    detail = translate("rankDropBadge", {
      value: formatNumber(options.rankDropThreshold, locale),
    });
  }
  return detail === null
    ? title
    : translate("eventWithDetail", { event: title, detail });
}
