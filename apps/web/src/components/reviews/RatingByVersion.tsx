"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useQueryState } from "nuqs";
import { LIST_HEAD, PANEL_HEADER } from "@/components/layout/panel-classes";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { GradedNumber } from "@/components/ui/graded";
import { formatNumber, formatRating, pluralize } from "@/lib/format";
import { grade, gradeLabel } from "@/lib/grade";
import { reviewsOptions } from "@/lib/queries";
import { reviewVersionParser } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import { BREAKDOWN_BUTTON_ROW, BreakdownBar } from "./breakdown";
import { versionRatings, type VersionRating } from "./version-ratings";

const SHOWN_VERSIONS = 6;
const COLUMNS = "grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] gap-3 px-2";

function versionName(row: VersionRating): string {
  const judged = grade("rating", row.average);
  return [
    `v${row.version}`,
    pluralize(row.reviews, "review"),
    `average rating ${formatRating(row.average)}`,
    judged ? gradeLabel(judged) : null,
  ]
    .filter((part) => part !== null)
    .join(", ");
}

export function RatingByVersion({ id }: { id: string }) {
  const translateCopy = useTranslations("storeAnalysis.ratingByVersionCopy");
  const translate = useTranslations("storeAnalysis.reviews");
  const headingId = useId();
  const [version, setVersion] = useQueryState("version", reviewVersionParser);
  const { data } = useSuspenseQuery(reviewsOptions(id, {}));
  const rows = versionRatings(data.reviews, data.versions);

  if (rows.length === 0) return null;
  const shown = rows.slice(0, SHOWN_VERSIONS);
  const hidden = rows.length - shown.length;
  const largest = Math.max(...rows.map((row) => row.reviews));
  const loaded = data.reviews.length;

  return (
    <section aria-labelledby={headingId}>
      <Card>
        <CardHeader className={PANEL_HEADER}>
          <CardTitle asChild>
            <h2 id={headingId}>{translate("ratingByVersion")}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-1 px-2">
          <div aria-hidden className={cn(COLUMNS, LIST_HEAD)}>
            <span>{translate("version")}</span>
            <span className="text-right">{translateCopy("reviews")}</span>
            <span className="text-right">{translateCopy("average")}</span>
          </div>
          <ul className="flex list-none flex-col p-0">
            {shown.map((row) => {
              const selected = version === row.version;
              return (
                <li key={row.version}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    aria-label={versionName(row)}
                    onClick={() =>
                      void setVersion(selected ? null : row.version)
                    }
                    className={cn(COLUMNS, BREAKDOWN_BUTTON_ROW)}
                  >
                    <BreakdownBar share={row.reviews / largest} />
                    <span className="relative truncate font-medium">
                      {`v${row.version}`}
                    </span>
                    <span className="numeric relative text-right">
                      {formatNumber(row.reviews)}
                    </span>
                    <GradedNumber
                      value={formatRating(row.average)}
                      grade={grade("rating", row.average)}
                      label={translate("averageRating")}
                      aligned
                      className="relative justify-end"
                    />
                  </button>
                </li>
              );
            })}
          </ul>
          {hidden > 0 ? (
            <p className="px-2 text-caption text-muted-foreground">
              {translateCopy("moreVersions", { count: formatNumber(hidden) })}
            </p>
          ) : null}
        </CardContent>
        <CardFooter>
          <span>
            {data.total > loaded
              ? translateCopy("latestReviews", {
                  loaded: formatNumber(loaded),
                  total: data.total,
                  formatted: formatNumber(data.total),
                })
              : translateCopy("allReviews", {
                  total: data.total,
                  formatted: formatNumber(data.total),
                })}
          </span>
        </CardFooter>
      </Card>
    </section>
  );
}
