"use client";

import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { appsOptions, workspaceReplyStatsOptions } from "@/lib/queries";
import { ReplyStats } from "../ReplyStats";
import {
  appsInView,
  queueStatsFilters,
  type ReviewQueueView,
} from "./queue-view";
import { useUnseenReplies } from "./use-unseen-replies";

export function QueueReplyStats({ view }: { view: ReviewQueueView }) {
  const translate = useTranslations("workspace.queue");
  const read = useQuery(workspaceReplyStatsOptions(queueStatsFilters(view)));
  const { data: apps = [] } = useQuery(appsOptions);
  const { unseen } = useUnseenReplies(appsInView(apps, view));

  return (
    <ReplyStats
      read={read}
      unseenNote={unseen ? translate("unseenStats") : null}
    />
  );
}
