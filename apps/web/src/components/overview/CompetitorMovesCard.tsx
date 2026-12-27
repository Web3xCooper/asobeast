"use client";

import { useLocale, useTranslations } from "next-intl";
import { Children, useId, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { utcDayOf } from "@asobeast/shared";
import { AppIcon } from "@/components/AppIcon";
import { useKeywordScope } from "@/components/app-detail/use-market";
import {
  FEED_LINK,
  FEED_ROW,
  FeedDay,
  feedDayLabel,
  useDayLabels,
} from "@/components/layout/feed-row";
import {
  failedRead,
  InlineQueryError,
} from "@/components/layout/InlineQueryError";
import { PANEL_COUNT, PANEL_HEADER } from "@/components/layout/panel-classes";
import { UtcDaysNote } from "@/components/layout/UtcDaysNote";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useRemovalFocusRecovery } from "@/lib/focus-handoff";
import { formatNumber } from "@/lib/format";
import { MAIN_CONTENT_ID } from "@/lib/main-content";
import { competitorsSinceYesterdayOptions } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { moveEventKey, moveSentence } from "./competitor-move-copy";
import {
  COMPETITOR_MOVES_SHOWN,
  moveLine,
  movesInScope,
  type MoveLine,
} from "./competitor-moves";

function MoveRow({ line, today }: { line: MoveLine; today: string }) {
  const days = useDayLabels();
  const t = useTranslations("appManagement.overview");
  const locale = useLocale();
  return (
    <Link
      href={line.href}
      title={line.emptySearch ? t("moveNoAppsTitle") : undefined}
      className={cn(FEED_ROW, FEED_LINK)}
    >
      <FeedDay>{feedDayLabel(line.date, today, days)}</FeedDay>
      <span className="flex min-w-0 items-center gap-2">
        <AppIcon src={line.iconUrl} size={16} />
        <span className="min-w-0 wrap-anywhere">
          <span className="sr-only">
            {t("moveEvent", { event: t(moveEventKey[line.move.kind]) })}
          </span>
          {Children.map(
            moveSentence(line.move, t, locale, {
              app: (name) => <bdi className="font-medium">{name}</bdi>,
              keyword: (word) => (
                <span translate="no" className="font-medium">
                  {word}
                </span>
              ),
            }),
            (part) => (typeof part === "string" ? <span>{part}</span> : part),
          )}
          {line.emptySearch ? (
            <span className="sr-only">{t("moveNoAppsNote")}</span>
          ) : null}
        </span>
      </span>
    </Link>
  );
}

function ShowAllToggle({
  expanded,
  count,
  listId,
  onToggle,
}: {
  expanded: boolean;
  count: number;
  listId: string;
  onToggle: () => void;
}) {
  const t = useTranslations("appManagement.overview");
  const locale = useLocale();
  const recover = useRemovalFocusRecovery<HTMLButtonElement>(MAIN_CONTENT_ID);
  return (
    <Button
      ref={recover}
      variant="link"
      size="sm"
      className="h-auto px-0 print:hidden"
      aria-expanded={expanded}
      aria-controls={listId}
      onClick={onToggle}
    >
      {expanded
        ? t("movesFewer")
        : t("movesAll", { count: formatNumber(count, locale) })}
    </Button>
  );
}

export function CompetitorMovesCard({ id }: { id: string }) {
  const t = useTranslations("appManagement.overview");
  const locale = useLocale();
  const read = useQuery(competitorsSinceYesterdayOptions(id));
  const { country } = useKeywordScope(id);
  const [expanded, setExpanded] = useState(false);
  const listId = useId();

  if (failedRead(read)) {
    return (
      <Card>
        <CardHeader className={PANEL_HEADER}>
          <CardTitle asChild>
            <h2>{t("movesTitle")}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <InlineQueryError
            message={t("movesLoad")}
            read={read}
            fallbackId={MAIN_CONTENT_ID}
          />
        </CardContent>
      </Card>
    );
  }
  if (read.data === undefined) return null;

  const lines = movesInScope(read.data.moves, country)
    .map((move) => moveLine(move, id))
    .filter((line): line is MoveLine => line !== null);
  if (lines.length === 0) return null;

  const today = utcDayOf(read.dataUpdatedAt);
  const cut = lines.length > COMPETITOR_MOVES_SHOWN;
  const shown = expanded ? lines : lines.slice(0, COMPETITOR_MOVES_SHOWN);

  return (
    <Card>
      <CardHeader className={PANEL_HEADER}>
        <CardTitle asChild>
          <h2>{t("movesTitle")}</h2>
        </CardTitle>
        <CardAction className={PANEL_COUNT}>
          {t("movesCount", {
            count: lines.length,
            value: formatNumber(lines.length, locale),
          })}
        </CardAction>
      </CardHeader>
      <CardContent className="px-2">
        <ul id={listId} className="flex flex-col">
          {shown.map((line) => (
            <li key={line.key}>
              <MoveRow line={line} today={today} />
            </li>
          ))}
        </ul>
      </CardContent>
      <CardFooter className="flex-wrap justify-between gap-y-1">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span>{t("movesNote")}</span>
          <UtcDaysNote />
        </span>
        {cut ? (
          <ShowAllToggle
            expanded={expanded}
            count={lines.length}
            listId={listId}
            onToggle={() => setExpanded((open) => !open)}
          />
        ) : null}
      </CardFooter>
    </Card>
  );
}
