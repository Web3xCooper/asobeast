"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSuspenseQuery } from "@tanstack/react-query";
import { REVIEW_REPLY_STATES, type ReviewReplyState } from "@asobeast/shared";
import { Tabs, TabsList, TabsOption } from "@/components/ui/tabs";
import { formatNumber } from "@/lib/format";
import { literalOf } from "@/lib/literal";
import { reviewsOptions } from "@/lib/queries";
import { COUNT_OF } from "@/lib/review-reply-cache";
import { countsFilters, type ReviewView } from "./review-filters";
import { shownReplyStates } from "./reply-state";

const EVERY = "all";
const COUNT = "numeric text-muted-foreground";
const OPTION = "max-sm:flex-1 max-sm:px-1.5 max-[22.5rem]:h-7";

export function ReplyStateSwitch({
  id,
  view,
  onSelect,
}: {
  id: string;
  view: ReviewView;
  onSelect: (state: ReviewReplyState | null) => void;
}) {
  const translate = useTranslations("storeAnalysis.reviews");
  const copyText = useTranslations("workspace.queue.composer");
  const { data } = useSuspenseQuery(reviewsOptions(id, countsFilters(view)));
  const locale = useLocale();
  const counts = data.counts;
  if (!counts) return null;

  return (
    <Tabs
      activationMode="manual"
      className="max-sm:min-w-0 max-sm:flex-1"
      value={view.replyState ?? EVERY}
      onValueChange={(next) =>
        onSelect(literalOf(REVIEW_REPLY_STATES, next) ?? null)
      }
    >
      <TabsList
        aria-label={translate("replyStatus")}
        className="max-sm:w-full max-[22.5rem]:h-auto max-[22.5rem]:flex-wrap"
      >
        <TabsOption value={EVERY} className={OPTION}>
          <span>{copyText("all")}</span>
          <span className={COUNT}>{formatNumber(data.total, locale)}</span>
        </TabsOption>
        {shownReplyStates(counts, view.replyState).map(({ value }) => (
          <TabsOption key={value} value={value} className={OPTION}>
            <span>{copyText("state", { state: value })}</span>
            <span className={COUNT}>
              {formatNumber(counts[COUNT_OF[value]], locale)}
            </span>
          </TabsOption>
        ))}
      </TabsList>
    </Tabs>
  );
}
