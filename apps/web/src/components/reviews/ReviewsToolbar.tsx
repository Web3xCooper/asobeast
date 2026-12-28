"use client";

import { useTranslations } from "next-intl";
import { Suspense } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import type { Options } from "nuqs";
import { toast } from "sonner";
import type { ReviewSort } from "@asobeast/shared";
import { SearchInput } from "@/components/data-table/SearchInput";
import { ExportCsvButton } from "@/components/ExportCsvButton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  REVIEWS_EXPORT_LIMIT,
  reviewsExportOptions,
  reviewsOptions,
} from "@/lib/queries";
import type { RatingsRange } from "@/lib/ranges";
import { hasSearchTerms } from "@/lib/search-text";
import { useSingleFlight } from "@/lib/single-flight";
import { exportReviews, truncatedExportNotice } from "./review-csv";
import { reviewFilters, type ReviewView } from "./review-filters";
import { matchesReviewQuery } from "./review-search";
import { ReplyGuidelinesDialog } from "./ReplyGuidelinesDialog";
import {
  ALL,
  ReviewSortSelect,
  SELECT_WIDTH,
  SinceSelect,
  StarFilter,
} from "./ReviewFilterControls";

export interface ReviewsToolbarProps {
  id: string;
  view: ReviewView;
  query: string;
  onScore: (score: number | null) => void;
  onVersion: (version: string) => void;
  onSince: (since: RatingsRange | null) => void;
  onSort: (sort: ReviewSort) => void;
  onQuery: (query: string, options: Options) => void;
}

function VersionSelect({
  id,
  version,
  onChange,
}: {
  id: string;
  version: string;
  onChange: (next: string) => void;
}) {
  const translate = useTranslations("storeAnalysis.reviews");
  const { data } = useSuspenseQuery(reviewsOptions(id, {}));

  return (
    <Select
      value={version || ALL}
      onValueChange={(next) => onChange(next === ALL ? "" : next)}
    >
      <SelectTrigger
        className={SELECT_WIDTH}
        aria-label={translate("filterByVersion")}
      >
        <SelectValue placeholder={translate("allVersions")} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{translate("allVersions")}</SelectItem>
        {data.versions.map((item) => (
          <SelectItem key={item} value={item}>
            v{item}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ExportReviewsButton({
  id,
  view,
  query,
}: {
  id: string;
  view: ReviewView;
  query: string;
}) {
  const translateCopy = useTranslations("storeAnalysis.reviewsToolbarCopy");
  const queryClient = useQueryClient();
  const filters = reviewFilters(view);
  const { data } = useQuery(reviewsOptions(id, filters));
  const exporting = useMutation({
    mutationFn: () => queryClient.fetchQuery(reviewsExportOptions(id, filters)),
    onSuccess: (list) => {
      const rows = list.reviews.filter((review) =>
        matchesReviewQuery(review, query),
      );
      if (rows.length === 0) {
        toast.info(translateCopy("nothingToExportNoReviewMatchesThis"));
        return;
      }
      exportReviews(id, rows);
      const notice = truncatedExportNotice(
        list,
        view.sort,
        hasSearchTerms(query) ? rows.length : null,
      );
      if (notice) toast.info(notice);
    },
    onError: () => {
      toast.error(translateCopy("couldNotExportReviews"));
    },
  });
  const exportOnce = useSingleFlight(exporting);

  return (
    <ExportCsvButton
      subject="reviews"
      disabled={(data?.total ?? 0) === 0 || exporting.isPending}
      onClick={() => exportOnce()}
      title={translateCopy(
        view.sort === "newest" ? "exportNewest" : "exportLowest",
        { limit: String(REVIEWS_EXPORT_LIMIT) },
      )}
    />
  );
}

export function ReviewsToolbar({
  id,
  view,
  query,
  onScore,
  onVersion,
  onSince,
  onSort,
  onQuery,
}: ReviewsToolbarProps) {
  const translate = useTranslations("storeAnalysis.reviews");
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
      <StarFilter score={view.score} onScore={onScore} />
      <Suspense fallback={null}>
        <VersionSelect id={id} version={view.version} onChange={onVersion} />
      </Suspense>
      <SinceSelect since={view.since} onChange={onSince} />
      <ReviewSortSelect sort={view.sort} onSort={onSort} />
      <SearchInput
        label={translate("searchReviews")}
        value={query}
        onSearch={onQuery}
      />
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <ReplyGuidelinesDialog id={id} />
        <ExportReviewsButton id={id} view={view} query={query} />
      </div>
    </div>
  );
}
