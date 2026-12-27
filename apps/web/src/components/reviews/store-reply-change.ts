import {
  KEPT_REPLY_CHANGED,
  type KeptReplyChangedDetail,
  type Store,
  type StoreReplyChangedDetail,
} from "@asobeast/shared";
import { ApiError } from "@/lib/api";

import {
  englishReplyComposerText,
  type ReplyComposerText,
} from "./reply-composer-text";

export type ReplyChange = StoreReplyChangedDetail | KeptReplyChangedDetail;

export interface ChangedReplyWords {
  title: string;
  description: string;
  keep: string;
  replace: string;
}

export const replyChange = (error: unknown): ReplyChange | null =>
  error instanceof ApiError
    ? (error.envelope.storeReply ?? error.envelope.keptReply ?? null)
    : null;

export const isKeptChange = (
  change: ReplyChange,
): change is KeptReplyChangedDetail => change.code === KEPT_REPLY_CHANGED;

const keptReplyWords = (
  text: string | null,
  posting: boolean,
  copyText: ReplyComposerText,
): ChangedReplyWords => {
  const replace = posting ? copyText("postMine") : copyText("saveMine");
  return text === null
    ? {
        title: copyText("savedDiscarded"),
        description: copyText("savedDiscardedDescription", {
          action: posting ? "post" : "save",
        }),
        keep: posting ? copyText("doNotPost") : copyText("keepEditing"),
        replace,
      }
    : {
        title: copyText("savedChanged"),
        description: copyText("savedChangedDescription", {
          action: posting ? "post" : "save",
        }),
        keep: copyText("useSaved"),
        replace,
      };
};

export function changedReplyWords(
  store: Store,
  change: ReplyChange,
  posting = true,
  copyText: ReplyComposerText = englishReplyComposerText,
): ChangedReplyWords {
  if (isKeptChange(change))
    return keptReplyWords(change.text, posting, copyText);
  if (change.text === null) {
    return {
      title: copyText("removed"),
      description: copyText("removedDescription", { store }),
      keep: copyText("doNotPost"),
      replace: copyText("postIt"),
    };
  }
  return {
    title: copyText("newer"),
    description: copyText("newerDescription", { store }),
    keep: copyText("keep"),
    replace: copyText("replaceIt"),
  };
}
