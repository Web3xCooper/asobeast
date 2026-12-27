"use client";

import { useLocale, useTranslations } from "next-intl";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useSuspenseInfiniteQuery } from "@tanstack/react-query";
import { isAlertFeedEvent } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAlertsSeen } from "@/components/layout/AlertsSeen";
import { PageHeader } from "@/components/layout/PageHeader";
import { FOOTER_LINK } from "@/components/layout/panel-classes";
import {
  alertEventFilters,
  alertEventsOptions,
  alertNewestOnVisitOptions,
} from "@/lib/queries";
import { useViewerZone } from "@/lib/use-viewer-zone";
import { cn } from "@/lib/utils";
import {
  AlertEventList,
  AlertFeedEnd,
  AlertFeedFooter,
} from "./AlertEventList";
import { AlertFeedEmpty } from "./AlertFeedStates";
import {
  AlertFeedToolbar,
  CLEARED_ALERT_FEED,
  useAlertFeedView,
} from "./AlertFeedToolbar";
import {
  dayGroups,
  feedLede,
  searchEvents,
  type FeedLede,
} from "./alert-feed-view";

import { formatNumber } from "@/lib/format";
import { translatedAlertEvent } from "./alert-feed-copy";

const ALERT_SETTINGS = "/settings#alerts";

function AlertFeedHeader({ lede }: { lede: FeedLede | null }) {
  const translate = useTranslations("workspace.alerts");
  const t = useTranslations("navigation");
  const locale = useLocale();
  return (
    <PageHeader
      title={t("alerts")}
      controls={
        <Link href={ALERT_SETTINGS} className={cn(FOOTER_LINK, "text-dense")}>
          {translate("alertSettings")}
        </Link>
      }
      lede={
        lede === null ? null : lede.message === "noNew" ? (
          <span>{translate(lede.message)}</span>
        ) : (
          <span>
            {translate.rich(lede.message, {
              count: formatNumber(lede.count, locale),
              figure: (chunks) => (
                <span className="numeric font-medium text-foreground">
                  {chunks}
                </span>
              ),
            })}
          </span>
        )
      }
    />
  );
}

function useFeedFilters() {
  const [view, setView] = useAlertFeedView();
  const app = useDeferredValue(view.app);
  const types = useDeferredValue(view.type.join(","));
  const query = useDeferredValue(view.q);
  const filters = useMemo(
    () =>
      alertEventFilters({
        app,
        type: types.split(",").filter(isAlertFeedEvent),
      }),
    [app, types],
  );
  return { filters, query, setView };
}

function useVisitMark(): string | null {
  const { seenAt, markSeen } = useAlertsSeen();
  const [seenAtVisit] = useState(seenAt);
  const newest = useQuery(alertNewestOnVisitOptions).data?.events[0]
    ?.occurredAt;
  useEffect(() => {
    if (newest) markSeen(newest);
  }, [newest, markSeen]);
  return seenAtVisit;
}

export function AlertFeed() {
  const locale = useLocale();
  const translate = useTranslations("workspace.alerts");
  const seenAt = useVisitMark();
  const zone = useViewerZone();
  const { filters, query, setView } = useFeedFilters();
  const searchBox = useRef<HTMLDivElement>(null);
  const feed = useSuspenseInfiniteQuery(alertEventsOptions(filters));
  const events = useMemo(
    () => feed.data.pages.flatMap((page) => page.events),
    [feed.data.pages],
  );
  const shown = useMemo(
    () =>
      searchEvents(
        events,
        query,
        (event) => translatedAlertEvent(translate, event),
        locale,
      ),
    [events, query, translate, locale],
  );
  const filtered = Object.keys(filters).length > 0 || query.trim() !== "";
  const clearAll = () => {
    void setView(CLEARED_ALERT_FEED);
    searchBox.current?.querySelector("input")?.focus();
  };

  const recorded = events.length > 0;

  return (
    <>
      <AlertFeedHeader
        lede={
          recorded || filtered
            ? feedLede({ events, seenAt, hasMore: feed.hasNextPage })
            : null
        }
      />
      <AlertFeedToolbar
        shown={shown.length}
        loaded={events.length}
        hasMore={feed.hasNextPage}
        searchBox={searchBox}
        onClearAll={clearAll}
      />
      <Card className="gap-0 py-0">
        {shown.length === 0 ? (
          <AlertFeedEmpty
            filtered={filtered}
            searchedOnly={
              feed.hasNextPage && query.trim() !== "" ? events.length : null
            }
            action={
              <Button variant="outline" onClick={clearAll}>
                {translate("clearFilters")}
              </Button>
            }
          />
        ) : (
          <AlertEventList
            groups={dayGroups(shown, feed.dataUpdatedAt, zone, locale)}
            seenAt={seenAt}
          />
        )}
        {recorded ? (
          <AlertFeedEnd
            hasMore={feed.hasNextPage}
            loading={feed.isFetchingNextPage}
            failed={feed.isFetchNextPageError}
            onLoadMore={() => feed.fetchNextPage({ cancelRefetch: false })}
          />
        ) : (
          <AlertFeedFooter>
            <p>{translate("feedExplanation")}</p>
          </AlertFeedFooter>
        )}
      </Card>
    </>
  );
}
