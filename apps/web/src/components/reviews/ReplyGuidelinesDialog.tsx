"use client";

import { useTranslations } from "next-intl";
import { Suspense, useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { REVIEW_REPLY_GUIDELINES_MAX } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { ApiError, putReviewReplyGuidelines } from "@/lib/api";
import {
  aiStatusOptions,
  appKeys,
  replyGuidelinesOptions,
} from "@/lib/queries";
import { useSingleFlight } from "@/lib/single-flight";
import { textLimit } from "@/lib/text-limit";

function GuidelinesForm({ id, onSaved }: { id: string; onSaved: () => void }) {
  const translate = useTranslations("storeAnalysis.reviews");
  const copyText = useTranslations("workspace.queue.composer");
  const { data } = useSuspenseQuery(replyGuidelinesOptions(id));
  const [text, setText] = useState(data.guidelines);
  const limit = textLimit(text, REVIEW_REPLY_GUIDELINES_MAX);
  const queryClient = useQueryClient();
  const saving = useMutation({
    mutationFn: () => putReviewReplyGuidelines(id, { guidelines: text }),
    onSuccess: (saved) => {
      queryClient.setQueryData(appKeys.replyGuidelines(id), saved);
      toast.success(copyText("guidelinesSaved"));
      onSaved();
    },
    onError: (error) =>
      toast.error(
        error instanceof ApiError
          ? error.envelope.message
          : copyText("guidelinesFailed"),
      ),
  });
  const saveOnce = useSingleFlight(saving);

  return (
    <>
      <DialogBody className="flex flex-col gap-1">
        <Textarea
          aria-label={translate("replyGuidelines")}
          value={text}
          aria-invalid={limit.over > 0 || undefined}
          onChange={(event) => setText(event.target.value)}
          placeholder={copyText("guidelinesPlaceholder")}
          className="min-h-32"
        />
        <p
          aria-live="polite"
          className={cn(
            "text-caption numeric",
            limit.over > 0 ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {limit.over > 0
            ? copyText("guidelinesOver", {
                used: String(limit.used),
                limit: String(REVIEW_REPLY_GUIDELINES_MAX),
                over: String(limit.over),
              })
            : copyText("counter", {
                used: String(limit.used),
                limit: String(REVIEW_REPLY_GUIDELINES_MAX),
              })}
        </p>
      </DialogBody>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">{translate("cancel")}</Button>
        </DialogClose>
        <Button
          disabled={saving.isPending || limit.over > 0}
          onClick={() => saveOnce()}
        >
          {translate("save")}
        </Button>
      </DialogFooter>
    </>
  );
}

export function ReplyGuidelinesDialog({ id }: { id: string }) {
  const translate = useTranslations("storeAnalysis.reviews");
  const copyText = useTranslations("workspace.queue.composer");
  const { data: status } = useQuery(aiStatusOptions);
  const [open, setOpen] = useState(false);
  if (!status?.configured) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {translate("replyGuidelines")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{translate("replyGuidelines")}</DialogTitle>
          <DialogDescription>
            {copyText("guidelinesDescription")}
          </DialogDescription>
        </DialogHeader>
        <Suspense fallback={<Skeleton className="h-32 w-full" />}>
          <GuidelinesForm id={id} onSaved={() => setOpen(false)} />
        </Suspense>
      </DialogContent>
    </Dialog>
  );
}
