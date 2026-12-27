import {
  isPostEdited,
  type ReviewReplyItem,
  type ReviewReplyPost,
  type Store,
  type StoreConnectionState,
} from "@asobeast/shared";
import { storeLabel } from "@/lib/format";
import {
  replyAccessLine,
  STORE_CONSOLES,
  type IntegrationText,
} from "@/lib/store-connection-copy";
import {
  englishReplyComposerText,
  type ReplyComposerText,
} from "./reply-composer-text";
import { consoleLabel } from "./store-console";

export type StoreReplyAccessKind =
  "off" | "none" | "rejected" | "forbidden" | "ready";

export interface StoreReplyAccess {
  kind: StoreReplyAccessKind;
  note: string | null;
}

const OFF: StoreReplyAccess = { kind: "off", note: null };

export function storeReplyAccess(
  state: StoreConnectionState | undefined,
  store: Store,
  copyText: ReplyComposerText = englishReplyComposerText,
  integrationText?: IntegrationText,
): StoreReplyAccess {
  if (!state?.available) return OFF;
  const name = STORE_CONSOLES[store].name;
  const item = state.connections.find((each) => each.store === store);
  if (!item) {
    return {
      kind: "none",
      note: copyText("connect", { console: name }),
    };
  }
  if (item.status === "rejected") {
    return {
      kind: "rejected",
      note: item.lastError
        ? copyText("rejectedError", { error: item.lastError })
        : copyText("rejected", { console: name }),
    };
  }
  if (item.replyAccess === "forbidden") {
    return {
      kind: "forbidden",
      note: replyAccessLine(item, integrationText).text,
    };
  }
  return {
    kind: "ready",
    note: copyText("postingNote", { console: consoleLabel(store) }),
  };
}

export const postLabel = (
  store: Store,
  copyText: ReplyComposerText = englishReplyComposerText,
): string => copyText("postTo", { store: storeLabel(store) });

export function postActionLabel(
  store: Store,
  reply: Pick<ReviewReplyItem, "text" | "post"> | null | undefined,
  copyText: ReplyComposerText = englishReplyComposerText,
): string {
  return reply?.post
    ? copyText("updateOn", { store: storeLabel(store) })
    : postLabel(store, copyText);
}

export function postRules(
  store: Store,
  copyText: ReplyComposerText = englishReplyComposerText,
): string[] {
  return [
    copyText("postRulePublic", { store: storeLabel(store) }),
    copyText("postRuleOne"),
    copyText("postRuleRating"),
    ...(store === "APP_STORE" ? [copyText("postRuleApple")] : []),
  ];
}

export function postedToast(
  store: Store,
  post: ReviewReplyPost,
  copyText: ReplyComposerText = englishReplyComposerText,
): string {
  if (store === "GOOGLE_PLAY") return copyText("postedPlay");
  return post.state === "pending"
    ? copyText("postedApplePending")
    : copyText("postedApple");
}

export function discardNotice(
  store: Store,
  reply: Pick<ReviewReplyItem, "post"> | null | undefined,
  copyText: ReplyComposerText = englishReplyComposerText,
): string {
  if (!reply?.post) {
    return copyText("discardPosted", { console: consoleLabel(store) });
  }
  return store === "APP_STORE"
    ? copyText("discardApple")
    : copyText("discardPlay");
}

export const needsPosting = (
  reply: Pick<ReviewReplyItem, "text" | "post"> | null | undefined,
  text: string,
): boolean => !reply?.post || isPostEdited({ text, post: reply.post });

export function markLabel(
  marked: boolean,
  ready: boolean,
  copyText: ReplyComposerText = englishReplyComposerText,
): string {
  if (marked) return copyText("undo");
  return ready ? copyText("markWithoutPost") : copyText("mark");
}

export interface ComposerActions {
  post: string | null;
  withdraw: boolean;
  discard: boolean;
  mark: boolean;
}

export function composerActions(
  access: StoreReplyAccess,
  store: Store,
  reply: Pick<ReviewReplyItem, "text" | "post"> | null | undefined,
  text: string,
  copyText: ReplyComposerText = englishReplyComposerText,
): ComposerActions {
  const ready = access.kind === "ready";
  const posted = Boolean(reply?.post);
  const live = posted && store === "APP_STORE";
  return {
    post:
      ready && needsPosting(reply, text)
        ? postActionLabel(store, reply, copyText)
        : null,
    withdraw: ready && live,
    discard: !live || access.kind === "off",
    mark: !posted,
  };
}
