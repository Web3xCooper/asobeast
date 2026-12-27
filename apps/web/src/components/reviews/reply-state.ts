import { createTranslator, type useTranslations } from "next-intl";
import {
  isPostEdited,
  REVIEW_REPLY_STATES,
  SOURCE_LOCALE,
  replyStateOf,
  type ReviewReplyCounts,
  type ReviewReplyState,
  type Store,
} from "@asobeast/shared";
import { storeLabel } from "@/lib/format";
import workspace from "../../../messages/en/workspace.json";

type ReplyStateTranslate = ReturnType<
  typeof useTranslations<"workspace.queue.replyState">
>;

const englishTranslate = createTranslator({
  locale: SOURCE_LOCALE,
  messages: { workspace },
  namespace: "workspace.queue.replyState",
});

const STATE_VARIANTS = {
  needs_reply: "outline",
  drafted: "secondary",
  replied: "success",
  updated: "warning",
} as const satisfies Record<ReviewReplyState, string>;

export const REPLY_STATES_GUIDE =
  "https://docs.asobeast.com/guides/reviews#reply-to-reviews";

export function replyStateLabel(
  state: ReviewReplyState,
  translate: ReplyStateTranslate = englishTranslate,
): string {
  return translate(state);
}

export function replyStateVariant(
  state: ReviewReplyState,
): (typeof STATE_VARIANTS)[ReviewReplyState] {
  return STATE_VARIANTS[state];
}

export function replyBadgeLabel(
  review: Parameters<typeof replyStateOf>[0],
  store: Store,
  translate: ReplyStateTranslate = englishTranslate,
): string {
  const state = replyStateOf(review);
  if (state !== "replied") return replyStateLabel(state, translate);
  const { reply } = review;
  if (reply?.post) {
    if (isPostEdited(reply)) return translate("editedSincePosting");
    return reply.post.state === "pending"
      ? translate("pendingPublication")
      : translate("posted");
  }
  return review.repliedAt
    ? translate("repliedOn", { store: storeLabel(store) })
    : translate("markedReplied");
}

export function replyBadgeVariant(
  review: Parameters<typeof replyStateOf>[0],
): ReturnType<typeof replyStateVariant> | "info" {
  const { reply } = review;
  if (reply?.post && replyStateOf(review) === "replied") {
    if (isPostEdited(reply)) return "warning";
    if (reply.post.state === "pending") return "info";
  }
  return replyStateVariant(replyStateOf(review));
}

const REPLY_STATE_OPTIONS = REVIEW_REPLY_STATES.map((state) => ({
  value: state,
}));

export function shownReplyStates(
  counts: ReviewReplyCounts | undefined,
  selected: ReviewReplyState | null,
) {
  return REPLY_STATE_OPTIONS.filter(
    ({ value }) =>
      value !== "updated" || value === selected || (counts?.updated ?? 0) > 0,
  );
}
