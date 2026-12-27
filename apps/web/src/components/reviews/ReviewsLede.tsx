"use client";

import { useTranslations } from "next-intl";

import { useSuspenseQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { RATING_CHANGE_RANGE } from "@/components/overview/rating-trend";
import { ratingsHistoryOptions, reviewsOptions } from "@/lib/queries";
import { presetToRange } from "@/lib/ranges";
import { reviewsLede } from "./review-lede";

export function ReviewsLede({ id }: { id: string }) {
  const t = useTranslations("navigation");
  const { data: list, dataUpdatedAt } = useSuspenseQuery(
    reviewsOptions(id, {}),
  );
  const { data: history } = useSuspenseQuery(
    ratingsHistoryOptions(id, presetToRange(RATING_CHANGE_RANGE)),
  );
  const parts = reviewsLede({
    list,
    points: history.points,
    today: new Date(dataUpdatedAt).toISOString().slice(0, 10),
  });

  return (
    <PageHeader
      title={t("reviews")}
      titleHidden
      lede={parts.map((part, index) => (
        <span
          key={index}
          className={part.strong ? "font-medium text-foreground" : undefined}
        >
          {part.text}
        </span>
      ))}
    />
  );
}
