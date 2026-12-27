"use client";

import { useLocale, useTranslations } from "next-intl";

import { useDeferredValue, useRef, type ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { presetDays } from "@/lib/ranges";
import type { WorkspaceReviewItem } from "@asobeast/shared";
import { AppIcon } from "@/components/AppIcon";
import { FeedEnd, useLoadMore } from "@/components/layout/LoadMore";
import { PageHeader } from "@/components/layout/PageHeader";
import { PANEL_BLEED, PANEL_HEADER } from "@/components/layout/panel-classes";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useFocusAfterCommit } from "@/lib/focus-handoff";
import { formatNumber, storeLabel } from "@/lib/format";
import { anyStoredReviewOptions, appsOptions } from "@/lib/queries";
import { useHydrated } from "@/lib/use-hydrated";
import { useViewerZone } from "@/lib/use-viewer-zone";
import { cn } from "@/lib/utils";
import { ReviewRow } from "../ReviewRow";
import { reviewTwins } from "../review-subject";
import { ReviewsListSkeleton } from "../skeletons";
import {
  emptyQueue,
  inQueue,
  queueCounts,
  type ReviewQueueView,
} from "./queue-view";
import { QueueReplyStats } from "./QueueReplyStats";
import { ReviewQueueEmpty, type LeaveEmptyQueue } from "./ReviewQueueStates";
import { ReviewQueueTabs } from "./ReviewQueueTabs";
import { ReviewQueueToolbar } from "./ReviewQueueToolbar";
import { UnseenRepliesNote } from "./UnseenRepliesNote";
import { useOpenReply } from "./use-open-reply";
import { useQueueFeed, type QueueFeed } from "./use-queue-feed";
import { useQueueView } from "./use-queue-view";
import { useUnseenReplies } from "./use-unseen-replies";

function QueueHeader({
  waiting,
  since,
}: {
  waiting: number;
  since: ReviewQueueView["since"];
}) {
  const locale = useLocale();
  const t = useTranslations("navigation");
  const queue = useTranslations("workspace.queue");
  return (
    <PageHeader
      title={t("reviews")}
      lede={
        <>
          {queue.rich("needsAnswer", {
            total: waiting,
            number: formatNumber(waiting, locale),
            count: (value) => (
              <span className="numeric font-medium text-foreground">
                {value}
              </span>
            ),
          })}
          <span>
            {since === "any"
              ? queue("anyPeriod")
              : queue("recentPeriod", {
                  days: formatNumber(presetDays(since), locale),
                })}
          </span>
        </>
      }
    />
  );
}

function AppIdentity({ app }: { app: WorkspaceReviewItem["app"] }) {
  const translate = useTranslations("navigation");
  return (
    <div className="flex min-w-0 items-center gap-1.5 text-caption">
      <AppIcon src={app.iconUrl} size={16} />
      <Link
        href={`/apps/${app.id}/reviews`}
        className="min-w-0 truncate rounded-sm font-medium text-foreground link-underline"
      >
        <bdi>{app.name ?? translate("untitledApp")}</bdi>
      </Link>
      <span className="shrink-0 text-faint-foreground">
        {`${storeLabel(app.store)} · ${app.country.toUpperCase()}`}
      </span>
    </div>
  );
}

function EmptyOrWaiting({
  view,
  feed,
  onChange,
}: {
  view: ReviewQueueView;
  feed: QueueFeed;
  onChange: LeaveEmptyQueue;
}) {
  const hydrated = useHydrated();
  const apps = useQuery(appsOptions);
  const reasonIf = (anyStored: boolean) =>
    emptyQueue({
      apps: apps.data?.length ?? 1,
      view,
      counts: feed.counts,
      anyStored,
    });
  const undecided = reasonIf(true) !== reasonIf(false);
  const stored = useQuery({
    ...anyStoredReviewOptions,
    enabled: undecided && !apps.isPending,
  });

  if (!hydrated || apps.isPending || (undecided && stored.isPending)) {
    return <ReviewsListSkeleton />;
  }
  return (
    <ReviewQueueEmpty
      reason={reasonIf(stored.data ?? true)}
      since={view.since}
      onChange={onChange}
    />
  );
}

function QueueFooter({
  feed,
  view,
  end,
  ended,
  action,
}: {
  feed: QueueFeed;
  view: ReviewQueueView;
  end: ReturnType<typeof useLoadMore>["end"];
  ended: boolean;
  action: ReactNode;
}) {
  const locale = useLocale();
  const t = useTranslations("workspace.queue");
  const listed = feed.shown.filter((row) => inQueue(row, view.queue)).length;
  const total = queueCounts(feed.counts)[view.queue];
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border px-4 py-2.5 text-caption text-faint-foreground">
      <FeedEnd
        end={end}
        error={feed.failed && !feed.loading ? t("loadMoreFailed") : null}
      >
        <p role="status">
          {ended ? (
            <span>{`${t("lastReview")}${listed > 0 ? " " : ""}`}</span>
          ) : null}
          {listed > 0 || !ended ? (
            <span>
              {t("showing", {
                listed: formatNumber(listed, locale),
                total: formatNumber(total, locale),
                sort: view.sort,
              })}
            </span>
          ) : null}
        </p>
      </FeedEnd>
      {action}
    </div>
  );
}

export function ReviewQueue() {
  const { view, reply, setView, setReply } = useQueueView();
  const listedView = useDeferredValue(view);
  const feed = useQueueFeed(listedView, reply);
  const zone = useViewerZone();
  const tabs = useRef<HTMLDivElement>(null);
  const handOffFocus = useFocusAfterCommit();
  const queue = useTranslations("workspace.queue");
  const { end, button } = useLoadMore({
    label: queue("loadMore"),
    hasMore: feed.hasMore,
    loading: feed.loading,
    onLoadMore: feed.loadMore,
  });
  const tabOf = (queue: ReviewQueueView["queue"]) =>
    tabs.current?.querySelector<HTMLElement>(`[data-queue="${queue}"]`) ?? null;
  const { list, ended, open, close, goOn } = useOpenReply({
    feed,
    view: listedView,
    reply,
    setReply,
    end,
    fallback: () => tabOf(view.queue),
  });

  const leaveEmpty: LeaveEmptyQueue = (change, pressed) => {
    const queue = change.queue === undefined ? view.queue : change.queue;
    handOffFocus(tabOf(queue ?? "waiting"), pressed);
    setView(change);
  };

  const { shown } = feed;
  const twins = reviewTwins(shown, zone);
  const { unseen, canConnect } = useUnseenReplies(shown.map(({ app }) => app));

  return (
    <>
      <QueueHeader
        waiting={queueCounts(feed.counts).waiting}
        since={listedView.since}
      />
      <Card>
        <CardHeader className={cn(PANEL_HEADER, "flex items-center")}>
          <ReviewQueueTabs
            ref={tabs}
            queue={view.queue}
            counts={feed.counts}
            onSelect={(queue) => setView({ queue })}
          />
        </CardHeader>
        <CardContent className={cn(PANEL_BLEED, "flex flex-col")}>
          <ReviewQueueToolbar view={view} setView={setView} />
          <QueueReplyStats view={listedView} />
          {unseen ? <UnseenRepliesNote canConnect={canConnect} /> : null}
          {shown.length > 0 ? (
            <div ref={list} className="divide-y divide-border-subtle">
              {shown.map((review) => (
                <ReviewRow
                  key={review.id}
                  app={review.app}
                  review={review}
                  twin={twins.get(review.id)}
                  identity={<AppIdentity app={review.app} />}
                  open={feed.open === review.id}
                  onOpen={() => open(review.id)}
                  onClose={() => close(review.id)}
                  onNext={() => goOn(review.id)}
                />
              ))}
            </div>
          ) : feed.loadingOn ? (
            <ReviewsListSkeleton />
          ) : feed.hasMore ? null : (
            <EmptyOrWaiting
              view={listedView}
              feed={feed}
              onChange={leaveEmpty}
            />
          )}
          {shown.length > 0 || feed.hasMore || ended ? (
            <QueueFooter
              feed={feed}
              view={listedView}
              end={end}
              ended={ended}
              action={button}
            />
          ) : null}
        </CardContent>
      </Card>
    </>
  );
}
