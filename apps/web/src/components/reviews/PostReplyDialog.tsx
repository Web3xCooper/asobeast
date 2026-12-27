"use client";

import { useTranslations } from "next-intl";
import type { RefObject } from "react";
import { Send } from "lucide-react";
import type { Store } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import { ReplyConfirmDialog } from "./ReplyConfirmDialog";
import { consoleLabel } from "./store-console";
import { postRules } from "./store-reply-access";

export function PostReplyDialog({
  store,
  text,
  label,
  disabled,
  busy,
  textRef,
  onPost,
}: {
  store: Store;
  text: string;
  label: string;
  disabled: boolean;
  busy: boolean;
  textRef: RefObject<HTMLTextAreaElement | null>;
  onPost: () => void;
}) {
  const translate = useTranslations("storeAnalysis.reviews");
  const copyText = useTranslations("workspace.queue.composer");
  return (
    <ReplyConfirmDialog
      trigger={
        <Button
          size="sm"
          disabled={disabled}
          aria-disabled={busy || undefined}
          onClick={(event) => {
            if (busy) event.preventDefault();
          }}
        >
          <Send />
          {label}
        </Button>
      }
      title={translate("postThisReplyPublicly")}
      description={copyText("postDescription", {
        console: consoleLabel(store),
      })}
      cancelLabel={copyText("keepEditing")}
      actionLabel={copyText("post")}
      textRef={textRef}
      onConfirm={onPost}
    >
      <ul className="w-full list-disc space-y-1 pl-4 text-start text-body text-muted-foreground">
        {postRules(store, copyText).map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
      <blockquote
        dir="auto"
        className="w-full rounded-md border bg-muted/40 p-3 text-start text-body wrap-anywhere whitespace-pre-line"
      >
        {text}
      </blockquote>
    </ReplyConfirmDialog>
  );
}
