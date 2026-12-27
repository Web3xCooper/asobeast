import { createTranslator, type useTranslations } from "next-intl";
import { SOURCE_LOCALE, type ReviewItem } from "@asobeast/shared";
import workspace from "../../../messages/en/workspace.json";
import { formatMomentDate, formatNumber } from "@/lib/format";

type ReviewSubjectFields = Pick<
  ReviewItem,
  "score" | "userName" | "reviewedAt"
>;

export interface ReviewTwin {
  rank: number;
  of: number;
}

type Translate = ReturnType<typeof useTranslations<"workspace.queue.row">>;

export type ReviewAction =
  | "selectReviewLabel"
  | "replyLabel"
  | "editReplyLabel"
  | "showLessLabel"
  | "showMoreLabel"
  | "showOriginalLabel"
  | "showTranslationLabel"
  | "translateLabel";

const source = createTranslator({
  locale: SOURCE_LOCALE,
  messages: { workspace },
  namespace: "workspace.queue.row",
});

export function reviewSubject(
  t: Translate,
  locale: string,
  review: ReviewSubjectFields,
  zone: string,
  twin?: ReviewTwin,
): string {
  const fields = {
    score: formatNumber(review.score, locale),
    author: review.userName ?? t("anonymous"),
  };
  const day = review.reviewedAt
    ? formatMomentDate(review.reviewedAt, zone, locale)
    : null;
  if (!twin) {
    return day ? t("datedSubject", { ...fields, day }) : t("subject", fields);
  }
  const position = {
    ...fields,
    rank: formatNumber(twin.rank, locale),
    total: formatNumber(twin.of, locale),
  };
  return day
    ? t("datedTwinSubject", { ...position, day })
    : t("twinSubject", position);
}

export function reviewActionLabel(
  t: Translate,
  action: ReviewAction,
  subject: string,
): string {
  return t(action, { subject });
}

export function reviewTwins(
  reviews: readonly (ReviewSubjectFields & Pick<ReviewItem, "id">)[],
  zone: string,
): Map<string, ReviewTwin> {
  const idsBySubject = new Map<string, string[]>();
  for (const review of reviews) {
    const subject = reviewSubject(source, SOURCE_LOCALE, review, zone);
    const ids = idsBySubject.get(subject);
    if (ids) ids.push(review.id);
    else idsBySubject.set(subject, [review.id]);
  }
  const twins = new Map<string, ReviewTwin>();
  for (const ids of idsBySubject.values()) {
    if (ids.length < 2) continue;
    ids.forEach((id, index) =>
      twins.set(id, { rank: index + 1, of: ids.length }),
    );
  }
  return twins;
}
