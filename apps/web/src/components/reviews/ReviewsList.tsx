"use client";

import { useLocale, useTranslations } from "next-intl";
import { Suspense, startTransition, useDeferredValue, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import type { ReviewSort } from "@asobeast/shared";
import {
  PANEL_ACTION,
  PANEL_BLEED,
  PANEL_HEADER,
} from "@/components/layout/panel-classes";
import { SelectionStatus } from "@/components/layout/SelectionStatus";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { InfoTip } from "@/components/ui/info-tip";
import { formatNumber } from "@/lib/format";
import { appDetailOptions, reviewsOptions } from "@/lib/queries";
import { useViewerZone } from "@/lib/use-viewer-zone";
import { cn } from "@/lib/utils";
import { AppReplyStats } from "./AppReplyStats";
import { ReplyStateSwitch } from "./ReplyStateSwitch";
import { ReviewRow } from "./ReviewRow";
import { ReviewsBulkBar } from "./ReviewsBulkBar";
import { ReviewsToolbar } from "./ReviewsToolbar";
import { SelectAllReviews } from "./SelectAllReviews";
import { REPLY_STATES_GUIDE } from "./reply-state";
import {
  narrowsReviews,
  REVIEWS_SHOW_ALL_LIMIT,
  reviewFilters,
  type ReviewView,
} from "./review-filters";
import { matchesReviewQuery, quotedPhrase } from "./review-search";
import { reviewTwins } from "./review-subject";
import { ReplySwitchSkeleton, ReviewsListSkeleton } from "./skeletons";
import { useBulkSelection } from "./use-bulk-selection";
import {
  type ReviewSelection,
  useReviewSelection,
} from "./use-review-selection";
import { useReviewView } from "./use-review-view";

const EMPTY_STATE = "px-4 py-12";

function ListFooter({
  shown,
  matches,
  total,
  sort,
  searching,
  expanded,
  onShowAll,
}: {
  shown: number;
  matches: number;
  total: number;
  sort: ReviewSort;
  searching: boolean;
  expanded: boolean;
  onShowAll: () => void;
}) {
  const translate = useTranslations("storeAnalysis.reviews");
  const queue = useTranslations("workspace.queue");
  const locale = useLocale();
  const partial = total > shown;
  const counts = {
    shown: formatNumber(shown, locale),
    total: formatNumber(total, locale),
  };
  const matched = formatNumber(matches, locale);
  const counted = searching
    ? partial
      ? queue("partialSearchCount", { ...counts, matches: matched })
      : queue("searchCount", { shown: counts.shown, matches: matched })
    : queue("appListCount", { ...counts, sort });
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border px-4 py-2.5 text-caption text-faint-foreground">
      <p role="status">{counted}</p>
      {partial && expanded ? (
        <p>
          {queue("appListLimit", {
            limit: formatNumber(REVIEWS_SHOW_ALL_LIMIT, locale),
          })}
        </p>
      ) : null}
      {partial && !expanded ? (
        <Button variant="outline" size="sm" onClick={onShowAll}>
          {translate("showAll")}
        </Button>
      ) : null}
    </div>
  );
}

function ReviewCards({
  id,
  view,
  query,
  reply,
  selection,
  onReply,
  onClearFilters,
  onResetSearch,
}: {
  id: string;
  view: ReviewView;
  query: string;
  reply: string | null;
  selection: ReviewSelection;
  onReply: (reviewId: string | null) => void;
  onClearFilters: () => void;
  onResetSearch: () => void;
}) {
  const translate = useTranslations("storeAnalysis.reviews");
  const queue = useTranslations("workspace.queue");
  const { data: app } = useSuspenseQuery(appDetailOptions(id));
  const zone = useViewerZone();
  const viewKey = JSON.stringify(view);
  const [expandedView, setExpandedView] = useState<string | null>(null);
  const [closed, setClosed] = useState<string | null>(null);
  const searching = useDeferredValue(query.trim() !== "");
  const expanded = expandedView === viewKey || searching;
  const { data } = useSuspenseQuery(
    reviewsOptions(
      id,
      reviewFilters(view, expanded ? REVIEWS_SHOW_ALL_LIMIT : undefined),
    ),
  );

  const shown = data.reviews.filter((review) =>
    matchesReviewQuery(review, query),
  );
  const { bar, selected, marking, mark, selectAll, clear } = useBulkSelection({
    appId: id,
    replyState: view.replyState,
    shown,
    selection,
  });

  const narrowed = narrowsReviews(view);
  const filtered = narrowed || view.replyState !== null;
  const queueCleared = view.replyState === "needs_reply" && !narrowed;

  if (data.total === 0) {
    return filtered ? (
      <EmptyState
        className={EMPTY_STATE}
        title={
          queueCleared ? queue("nothingNeedsReply") : queue("noFilterMatches")
        }
        body={
          queueCleared
            ? queue("everyReviewHandled")
            : queue("noFilterMatchesBody")
        }
        action={
          <Button variant="outline" onClick={onClearFilters}>
            {queueCleared ? queue("showAllReviews") : queue("clearFilters")}
          </Button>
        }
      />
    ) : (
      <EmptyState
        className={EMPTY_STATE}
        title={translate("noReviewsStoredYet")}
        body={queue("reviewsAfterSync")}
      />
    );
  }

  const twins = reviewTwins(shown, zone);

  return (
    <div className="flex flex-col">
      {shown.length === 0 ? (
        <EmptyState
          className={EMPTY_STATE}
          title={translate("noReviewsMatchThisSearch")}
          body={
            quotedPhrase(query) === null
              ? queue("plainSearchHelp")
              : queue("quotedSearchHelp")
          }
          action={
            <Button variant="outline" onClick={onResetSearch}>
              {translate("resetSearch")}
            </Button>
          }
        />
      ) : (
        <div className="divide-y divide-border-subtle">
          <SelectAllReviews
            selected={selected.length}
            shown={shown.length}
            onChange={selectAll}
          />
          {shown.map((review) => (
            <ReviewRow
              key={review.id}
              app={app}
              review={review}
              twin={twins.get(review.id)}
              open={reply === review.id}
              focusReply={closed === review.id}
              selection={{
                selected: selection.has(review.id),
                onChange: (ticked) => selection.setMany([review.id], ticked),
              }}
              onOpen={() => {
                setClosed(null);
                onReply(review.id);
              }}
              onClose={() => {
                setClosed(review.id);
                onReply(null);
              }}
            />
          ))}
        </div>
      )}
      <ListFooter
        shown={data.reviews.length}
        matches={shown.length}
        total={data.total}
        sort={view.sort}
        searching={query.trim() !== ""}
        expanded={expanded}
        onShowAll={() => startTransition(() => setExpandedView(viewKey))}
      />
      <SelectionStatus count={selected.length} />
      {selected.length > 0 ? (
        <ReviewsBulkBar
          ref={bar}
          count={selected.length}
          busy={marking}
          onMark={mark}
          onClear={clear}
        />
      ) : null}
    </div>
  );
}

export function ReviewsList({ id }: { id: string }) {
  const translate = useTranslations("storeAnalysis.reviews");
  const queue = useTranslations("workspace.queue");
  const {
    view,
    query,
    reply,
    setScore,
    setVersion,
    setSince,
    setReplyState,
    setSort,
    setQuery,
    setReply,
  } = useReviewView();
  const selection = useReviewSelection(JSON.stringify([view, query.trim()]));

  return (
    <Card className="overflow-clip">
      <CardHeader
        className={`${PANEL_HEADER} flex flex-wrap items-center justify-between gap-x-4 gap-y-2`}
      >
        <CardTitle asChild>
          <h2>
            <span>{queue("appListTitle")}</span>
          </h2>
        </CardTitle>
        <CardAction
          className={`${PANEL_ACTION} flex items-center gap-1 max-sm:w-full`}
        >
          <Suspense fallback={<ReplySwitchSkeleton />}>
            <ReplyStateSwitch
              id={id}
              view={view}
              onSelect={(next) => {
                void setReplyState(next);
                if (next === "needs_reply") void setSort("lowest");
              }}
            />
          </Suspense>
          <InfoTip
            label={queue("aboutReplyStatus")}
            title={translate("replyStatus")}
            summary={queue("replyStatusHelp")}
          >
            <a
              href={REPLY_STATES_GUIDE}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-foreground link-underline"
            >
              <span>{queue("readReplyGuide")}</span>
            </a>
          </InfoTip>
        </CardAction>
      </CardHeader>
      <CardContent className={cn(PANEL_BLEED, "flex flex-col")}>
        <ReviewsToolbar
          id={id}
          view={view}
          query={query}
          onScore={(next) => void setScore(next)}
          onVersion={(next) => void setVersion(next || null)}
          onSince={(next) => void setSince(next)}
          onSort={(next) => void setSort(next === "newest" ? null : next)}
          onQuery={(next, options) => void setQuery(next || null, options)}
        />
        <AppReplyStats id={id} since={view.since} />
        <Suspense fallback={<ReviewsListSkeleton selectable />}>
          <ReviewCards
            id={id}
            view={view}
            query={query}
            reply={reply}
            selection={selection}
            onReply={(next) => void setReply(next)}
            onClearFilters={() => {
              void setScore(null);
              void setVersion(null);
              void setSince(null);
              void setReplyState(null);
              void setSort(null);
              void setQuery(null);
              void setReply(null);
            }}
            onResetSearch={() => {
              void setQuery(null);
              void setReply(null);
            }}
          />
        </Suspense>
      </CardContent>
    </Card>
  );
}
