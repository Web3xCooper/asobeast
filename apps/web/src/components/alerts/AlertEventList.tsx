"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { CardFooter } from "@/components/ui/card";
import { FeedEnd, useLoadMore } from "@/components/layout/LoadMore";
import { FOOTER_LINK } from "@/components/layout/panel-classes";
import { formatNumber } from "@/lib/format";
import { isNewSince } from "@/lib/alerts-seen";
import { AlertEventRow } from "./AlertEventRow";
import type { DayGroup } from "./alert-feed-view";
import { ALERT_DAY, ALERT_DAY_HEADING, ALERT_ROWS } from "./alert-row-classes";

const ALERTS_GUIDE =
  "https://docs.asobeast.com/guides/alerts#see-what-the-run-detected";

export function AlertEventList({
  groups,
  seenAt,
}: {
  groups: readonly DayGroup[];
  seenAt: string | null;
}) {
  const locale = useLocale();
  return (
    <div>
      {groups.map((group, index) => {
        const headingId = `alerts-day-${index}-${group.key}`;
        return (
          <section
            key={`${index}-${group.key}`}
            aria-labelledby={headingId}
            className={ALERT_DAY}
          >
            <h2 id={headingId} className={ALERT_DAY_HEADING}>
              <span>
                <span>{group.label}</span>
                <span className="text-faint-foreground">{` · ${formatNumber(group.events.length, locale)}`}</span>
              </span>
            </h2>
            <ul className={ALERT_ROWS}>
              {group.events.map((item) => (
                <AlertEventRow
                  key={item.id}
                  item={item}
                  isNew={isNewSince(item.occurredAt, seenAt)}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function AlertFeedFooter({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  const translate = useTranslations("workspace.alerts");
  return (
    <CardFooter className="flex-wrap justify-between gap-x-4 gap-y-2">
      {children}
      <div className="flex items-center gap-4">
        <a
          href={ALERTS_GUIDE}
          target="_blank"
          rel="noreferrer"
          className={FOOTER_LINK}
        >
          {translate("howAlertsWork")}
        </a>
        {action}
      </div>
    </CardFooter>
  );
}

export function AlertFeedEnd({
  hasMore,
  loading,
  failed,
  onLoadMore,
}: {
  hasMore: boolean;
  loading: boolean;
  failed: boolean;
  onLoadMore: () => Promise<unknown>;
}) {
  const t = useTranslations("workspace.alerts");
  const { end, button } = useLoadMore({
    hasMore,
    loading,
    onLoadMore,
    label: t("loadMore"),
  });

  return (
    <AlertFeedFooter action={button}>
      <FeedEnd
        end={end}
        error={failed && !loading ? t("loadMoreFailed") : null}
      >
        <p>{hasMore ? t("feedExplanation") : t("feedEnd")}</p>
      </FeedEnd>
    </AlertFeedFooter>
  );
}
