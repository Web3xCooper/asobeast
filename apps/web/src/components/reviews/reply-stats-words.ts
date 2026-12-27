import {
  REPLY_TIME_MIN_REPLIES,
  type ReviewReplyStats,
  type ReviewScoreReplies,
} from "@asobeast/shared";
import type { useTranslations } from "next-intl";
import { formatNumber } from "@/lib/format";

type ReplyCounts = Pick<ReviewReplyStats, "reviews" | "replied">;
type Translate = ReturnType<typeof useTranslations<"workspace.queue.stats">>;

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const FIRST_MINUTES_AS_HOURS = 60;
const FIRST_HOURS_AS_DAYS = 48;

export function replyPercent({ reviews, replied }: ReplyCounts): number | null {
  if (reviews === 0) return null;
  if (replied === 0) return 0;
  if (replied === reviews) return 100;
  return Math.min(99, Math.max(1, Math.round((replied / reviews) * 100)));
}

export function replyRateNote(
  { reviews, replied }: ReplyCounts,
  t: Translate,
  locale: string,
): string {
  const unanswered = reviews - replied;
  return t("rateNote", {
    reviews,
    replied: formatNumber(replied, locale),
    total: formatNumber(reviews, locale),
    complete: unanswered === 0 ? "yes" : "no",
    waiting: formatNumber(unanswered, locale),
  });
}

export function replyTimeWords(
  seconds: number,
  t: Translate,
  locale: string,
): string {
  const minutes = Math.round(seconds / MINUTE);
  if (minutes === 0) return t("underMinute");
  if (minutes < FIRST_MINUTES_AS_HOURS)
    return t("minutes", {
      count: minutes,
      value: formatNumber(minutes, locale),
    });
  const hours = Math.round(seconds / HOUR);
  if (hours < FIRST_HOURS_AS_DAYS)
    return t("hours", { count: hours, value: formatNumber(hours, locale) });
  return t("days", {
    value: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(
      seconds / DAY,
    ),
  });
}

export function replyTimeNote(
  timedReplies: number,
  t: Translate,
  locale: string,
): string {
  const count = formatNumber(timedReplies, locale);
  const minimum = formatNumber(REPLY_TIME_MIN_REPLIES, locale);
  if (timedReplies >= REPLY_TIME_MIN_REPLIES) return t("halfFaster", { count });
  return timedReplies === 0
    ? t("needsReplies", { minimum })
    : t("needsMoreReplies", { count, minimum });
}

export function starRepliesWords(
  { score, reviews, replied }: ReviewScoreReplies,
  t: Translate,
  locale: string,
): string {
  return t("starReplies", {
    score,
    stars: formatNumber(score, locale),
    reviews,
    total: formatNumber(reviews, locale),
    replied: formatNumber(replied, locale),
  });
}
