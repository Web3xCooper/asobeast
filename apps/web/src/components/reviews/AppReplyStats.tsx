"use client";

import { useTranslations } from "next-intl";

import { useQuery } from "@tanstack/react-query";
import { appDetailOptions, appReplyStatsOptions } from "@/lib/queries";
import type { RatingsRange } from "@/lib/ranges";
import { useUnseenReplies } from "./queue/use-unseen-replies";
import { ReplyStats } from "./ReplyStats";

export function AppReplyStats({
  id,
  since,
}: {
  id: string;
  since: RatingsRange | null;
}) {
  const translate = useTranslations("workspace.queue.stats");
  const { data: app } = useQuery(appDetailOptions(id));
  const own = app && !app.isCompetitor ? [app] : [];
  const read = useQuery({
    ...appReplyStatsOptions(id, since),
    enabled: own.length > 0,
  });
  const { unseen } = useUnseenReplies(own);

  if (own.length === 0) return null;
  return (
    <ReplyStats
      read={read}
      unseenNote={unseen ? translate("unseenApp") : null}
    />
  );
}
