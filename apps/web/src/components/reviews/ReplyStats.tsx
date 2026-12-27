"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReviewReplyStats, ReviewScoreReplies } from "@asobeast/shared";
import {
  failedRead,
  InlineQueryError,
} from "@/components/layout/InlineQueryError";
import { InfoTip } from "@/components/ui/info-tip";
import { formatNumber, NO_TIME } from "@/lib/format";
import {
  replyPercent,
  replyRateNote,
  replyTimeNote,
  replyTimeWords,
  starRepliesWords,
} from "./reply-stats-words";
import { REPLY_STATS_FIGURES, REPLY_STATS_ROW } from "./layout-classes";
import { ReplyStatsSkeleton } from "./skeletons";

const percentWords = (
  counts: Pick<ReviewReplyStats, "reviews" | "replied">,
  locale: string,
): string => {
  const percent = replyPercent(counts);
  return percent === null
    ? NO_TIME
    : new Intl.NumberFormat(locale, { style: "percent" }).format(percent / 100);
};

function Figure({
  label,
  info,
  value,
  note,
}: {
  label: string;
  info: ReactNode;
  value: string;
  note: string;
}) {
  return (
    <div className="flex flex-col">
      <dt className="flex items-center gap-1 text-caption text-muted-foreground">
        <span>{label}</span>
        {info}
      </dt>
      <dd className="numeric text-heading text-foreground">{value}</dd>
      <dd className="numeric text-caption text-faint-foreground">{note}</dd>
    </div>
  );
}

function StarReplies({ row }: { row: ReviewScoreReplies }) {
  const translate = useTranslations("workspace.queue.stats");
  const locale = useLocale();
  return (
    <li>
      <span className="sr-only">
        {starRepliesWords(row, translate, locale)}
      </span>
      <span aria-hidden className="inline-flex gap-1">
        <span className="text-faint-foreground">{`${formatNumber(row.score, locale)}★`}</span>
        <span className="text-foreground">{percentWords(row, locale)}</span>
      </span>
    </li>
  );
}

export function ReplyStats({
  read,
  unseenNote,
}: {
  read: UseQueryResult<ReviewReplyStats>;
  unseenNote: string | null;
}) {
  const translate = useTranslations("workspace.queue.stats");
  const locale = useLocale();
  const { data } = read;
  if (failedRead(read)) {
    return (
      <div className={REPLY_STATS_ROW}>
        <InlineQueryError message={translate("loadFailed")} read={read} />
      </div>
    );
  }
  const note = unseenNote ? (
    <p className="text-caption text-muted-foreground">{unseenNote}</p>
  ) : null;
  if (!data) return <ReplyStatsSkeleton>{note}</ReplyStatsSkeleton>;
  if (data.reviews === 0) return null;

  return (
    <div className={REPLY_STATS_ROW}>
      <dl className={REPLY_STATS_FIGURES}>
        <Figure
          label={translate("replyRate")}
          info={
            <InfoTip
              label={translate("aboutRate")}
              title={translate("replyRate")}
              summary={translate("rateSummary")}
            />
          }
          value={percentWords(data, locale)}
          note={replyRateNote(data, translate, locale)}
        />
        <Figure
          label={translate("usualTimeToReply")}
          info={
            <InfoTip
              label={translate("aboutTime")}
              title={translate("usualTimeToReply")}
              summary={translate("timeSummary")}
            />
          }
          value={
            data.medianReplySeconds === null
              ? translate("notEnoughReplies")
              : replyTimeWords(data.medianReplySeconds, translate, locale)
          }
          note={replyTimeNote(data.timedReplies, translate, locale)}
        />
      </dl>
      <ul
        aria-label={translate("byStars")}
        className="numeric flex flex-wrap gap-x-4 gap-y-1 text-caption"
      >
        {data.byScore.map((row) => (
          <StarReplies key={row.score} row={row} />
        ))}
      </ul>
      {note}
    </div>
  );
}
