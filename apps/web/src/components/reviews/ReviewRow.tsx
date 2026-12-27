"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
  storefrontLanguage,
  type ReviewItem,
  type Store,
} from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useViewerZone } from "@/lib/use-viewer-zone";
import { ReplyComposer } from "./ReplyComposer";
import { ReviewCard } from "./ReviewCard";
import { SELECT_CELL } from "./layout-classes";
import {
  reviewActionLabel,
  reviewSubject,
  type ReviewTwin,
} from "./review-subject";

export interface ReviewRowApp {
  id: string;
  name: string | null;
  store: Store;
  storeAppId: string;
  country: string;
}

export interface ReviewRowSelection {
  selected: boolean;
  onChange: (selected: boolean) => void;
}

export interface ReviewRowProps {
  app: ReviewRowApp;
  review: ReviewItem;
  twin?: ReviewTwin;
  open: boolean;
  focusReply?: boolean;
  identity?: ReactNode;
  selection?: ReviewRowSelection;
  onOpen: () => void;
  onClose: () => void;
  onNext?: () => void | Promise<void>;
}

export function ReviewRow({
  app,
  review,
  twin,
  open,
  focusReply = false,
  identity,
  selection,
  onOpen,
  onClose,
  onNext,
}: ReviewRowProps) {
  const translate = useTranslations("workspace.queue.row");
  const zone = useViewerZone();
  const locale = useLocale();
  const subject = reviewSubject(translate, locale, review, zone, twin);
  const replied = Boolean(review.reply?.text);
  return (
    <ReviewCard
      appId={app.id}
      store={app.store}
      fallbackLanguage={storefrontLanguage(app.country)}
      review={review}
      twin={twin}
      open={open}
      selected={selection?.selected}
      identity={identity}
      select={
        selection ? (
          <label className={SELECT_CELL}>
            <Checkbox
              checked={selection.selected}
              onCheckedChange={(checked) =>
                selection.onChange(checked === true)
              }
              data-select-review={review.id}
              aria-label={reviewActionLabel(
                translate,
                "selectReviewLabel",
                subject,
              )}
            />
          </label>
        ) : null
      }
      actions={
        open ? null : (
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            autoFocus={focusReply}
            data-reply-to={review.id}
            aria-label={reviewActionLabel(
              translate,
              replied ? "editReplyLabel" : "replyLabel",
              subject,
            )}
            onClick={onOpen}
          >
            <span>{translate(replied ? "editReply" : "reply")}</span>
          </Button>
        )
      }
    >
      {open ? (
        <ReplyComposer
          appId={app.id}
          review={review}
          store={app.store}
          storeAppId={app.storeAppId}
          appName={app.name}
          onClose={onClose}
          onNext={onNext}
        />
      ) : null}
    </ReviewCard>
  );
}
