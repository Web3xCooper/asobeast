"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { toast } from "sonner";
import type { ReviewReplyPostResult, Store } from "@asobeast/shared";
import type { ShownReply } from "@/lib/api";
import { useSharedFlight } from "@/lib/single-flight";
import { postedToast } from "./store-reply-access";

export function useStorePosting({
  store,
  post,
  withdraw,
}: {
  store: Store;
  post: (shown: ShownReply) => Promise<ReviewReplyPostResult>;
  withdraw: () => Promise<ReviewReplyPostResult>;
}) {
  const copyText = useTranslations("workspace.queue.composer");
  const postAndTell = useCallback(
    async (shown: ShownReply) => {
      const { review } = await post(shown);
      if (review.reply?.post) {
        toast.success(postedToast(store, review.reply.post, copyText));
      }
    },
    [post, store, copyText],
  );
  const withdrawAndTell = useCallback(async () => {
    await withdraw();
    toast.success(copyText("withdrawn"));
  }, [withdraw, copyText]);
  const publish = useSharedFlight(postAndTell);
  const withdrawOnce = useSharedFlight(withdrawAndTell);
  const retract = () => void withdrawOnce(undefined).catch(() => null);

  return { publish, retract };
}
