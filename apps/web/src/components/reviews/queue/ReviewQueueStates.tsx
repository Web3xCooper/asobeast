import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { PANEL_HEADER } from "@/components/layout/panel-classes";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { formatNumber } from "@/lib/format";
import { presetDays } from "@/lib/ranges";
import { ANY_TIME } from "@/lib/search-params";
import {
  LedeSkeleton,
  ReplyStatsSkeleton,
  ReviewsListSkeleton,
} from "../skeletons";
import {
  CLEARED_QUEUE,
  type EmptyQueue,
  type ReviewQueueView,
} from "./queue-view";
import type { QueueViewChange } from "./use-queue-view";

export type LeaveEmptyQueue = (
  change: QueueViewChange,
  button: HTMLElement,
) => void;

const EMPTY_STATE = "px-4 py-12";

export function ReviewQueueSkeleton() {
  const translate = useTranslations("workspace.queue");
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={translate("loadingReviews")}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-2">
        <div className="text-title">
          <Skeleton shape="text" className="inline-block w-28 align-middle" />
        </div>
        <LedeSkeleton />
      </div>
      <Card>
        <CardHeader className={PANEL_HEADER}>
          <Skeleton className="h-8 w-80 max-w-full" />
        </CardHeader>
        <CardContent className="px-0">
          <ReplyStatsSkeleton />
          <ReviewsListSkeleton />
        </CardContent>
      </Card>
    </div>
  );
}

export function ReviewQueueEmpty({
  reason,
  since,
  onChange,
}: {
  reason: EmptyQueue;
  since: ReviewQueueView["since"];
  onChange: LeaveEmptyQueue;
}) {
  const locale = useLocale();
  const translate = useTranslations("workspace.queue");
  switch (reason) {
    case "no-apps":
      return (
        <EmptyState
          className={EMPTY_STATE}
          title={translate("noAppsYet")}
          body={translate("afterTracking")}
          action={
            <Button asChild variant="outline">
              <Link href="/">{translate("addAnApp")}</Link>
            </Button>
          }
        />
      );
    case "no-reviews":
      return (
        <EmptyState
          className={EMPTY_STATE}
          title={translate("noReviewsStoredYet")}
          body={translate("afterSync")}
        />
      );
    case "nothing-recent":
      return (
        <EmptyState
          className={EMPTY_STATE}
          title={
            since === ANY_TIME
              ? translate("nothingAnyTime")
              : translate("nothingRecent", {
                  days: formatNumber(presetDays(since), locale),
                })
          }
          body={translate("olderWaiting")}
          action={
            <Button
              variant="outline"
              onClick={(event) =>
                onChange({ since: ANY_TIME }, event.currentTarget)
              }
            >
              {translate("lookAtAnyTime")}
            </Button>
          }
        />
      );
    case "no-match":
      return (
        <EmptyState
          className={EMPTY_STATE}
          title={translate("noReviewsMatchTheseFilters")}
          body={translate("noMatchingStored")}
          action={
            <Button
              variant="outline"
              onClick={(event) => onChange(CLEARED_QUEUE, event.currentTarget)}
            >
              {translate("clearFilters")}
            </Button>
          }
        />
      );
    default:
      return (
        <EmptyState
          className={EMPTY_STATE}
          title={translate(`${reason}.title`)}
          body={translate(`${reason}.body`)}
          action={
            <Button
              variant="outline"
              onClick={(event) =>
                onChange({ queue: "all" }, event.currentTarget)
              }
            >
              {translate("showAllReviews")}
            </Button>
          }
        />
      );
  }
}
