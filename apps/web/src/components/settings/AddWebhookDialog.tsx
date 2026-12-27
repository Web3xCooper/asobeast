"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { RATING_DROP_DEFAULT_TENTHS, REVIEW_SCORES } from "@asobeast/shared";
import type { WebhookEvent } from "@asobeast/shared";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, createWebhook } from "@/lib/api";
import { invalidateWebhookMutation } from "@/lib/queries";
import { useSingleFlight } from "@/lib/single-flight";
import {
  needsAStar,
  ratingDropTenthsToSend,
  reviewScoresToSend,
} from "./alert-event-copy";
import { rankThresholdError, rankThresholdToSend } from "./alert-thresholds";
import { useRankDropThresholdError } from "./alert-events";
import { AlertRules } from "./alert-rules/AlertRules";
import { ConfirmDropsField } from "./ConfirmDropsField";
import { AlertChannelDialog } from "./alert-channel/AlertChannelDialog";
import { channelHintKey, deliversToChat } from "./webhook-channel-copy";

const HINT_ID = "webhook-channel-hint";

export function AddWebhookDialog({ trigger }: { trigger?: ReactNode }) {
  const translate = useTranslations("workspace.settings");
  const invalidRankThreshold = useRankDropThresholdError();
  const invalidMessage = translate("validWebhookUrl");
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<WebhookEvent[]>(["metadata.changed"]);
  const [stars, setStars] = useState<number[]>([...REVIEW_SCORES]);
  const [ratingTenths, setRatingTenths] = useState(RATING_DROP_DEFAULT_TENTHS);
  const [rankText, setRankText] = useState("");
  const [secret, setSecret] = useState("");
  const [confirmChoice, setConfirmChoice] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      createWebhook({
        url,
        events,
        reviewScores: reviewScoresToSend(events, stars),
        ratingDropTenths: ratingDropTenthsToSend(events, ratingTenths),
        rankDropThreshold: rankThresholdToSend(events, rankText),
        secret: secret.trim() === "" ? undefined : secret,
        confirmDrops,
      }),
    onSuccess: () => {
      invalidateWebhookMutation(queryClient);
      toast.success(translate("webhookAdded"));
      onOpenChange(false);
    },
    onError: (err) => {
      setError(
        err instanceof ApiError
          ? err.envelope.message
          : translate("addWebhookFailed"),
      );
    },
  });
  const createOnce = useSingleFlight(mutation);
  const hintKey = channelHintKey(url);
  const hint =
    hintKey === "webhookHintTelegramChat"
      ? translate(hintKey, { id: "<id>" })
      : hintKey
        ? translate(hintKey)
        : null;
  const confirmDrops = confirmChoice ?? deliversToChat(url);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) return;
    setUrl("");
    setEvents(["metadata.changed"]);
    setStars([...REVIEW_SCORES]);
    setRatingTenths(RATING_DROP_DEFAULT_TENTHS);
    setRankText("");
    setSecret("");
    setConfirmChoice(null);
    setError(null);
  }

  function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    setError(null);

    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error();
      }
    } catch {
      setError(invalidMessage);
      return;
    }
    if (events.length === 0) {
      setError(translate("chooseRule"));
      return;
    }
    if (needsAStar(events, stars)) {
      setError(translate("chooseStar"));
      return;
    }
    const thresholdError = rankThresholdError(
      events,
      rankText,
      invalidRankThreshold,
    );
    if (thresholdError) {
      setError(thresholdError);
      return;
    }
    if (secret.trim() !== "" && secret.length < 8) {
      setError(translate("shortSecret"));
      return;
    }

    createOnce();
  }

  return (
    <AlertChannelDialog
      open={open}
      onOpenChange={onOpenChange}
      label={translate("addWebhook")}
      description={translate("webhookDescription")}
      error={error}
      pending={mutation.isPending}
      onSubmit={submit}
      trigger={trigger}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="webhook-url">{translate("endpointURL")}</Label>
        <Input
          id="webhook-url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://hooks.example.com/asobeast"
          aria-invalid={error === invalidMessage}
          aria-describedby={hint ? HINT_ID : undefined}
        />
        {hint && (
          <p id={HINT_ID} className="text-caption text-muted-foreground">
            {hint}
          </p>
        )}
      </div>

      <AlertRules
        events={events}
        stars={stars}
        ratingTenths={ratingTenths}
        rankText={rankText}
        onEventsChange={setEvents}
        onStarsChange={setStars}
        onRatingTenthsChange={setRatingTenths}
        onRankTextChange={setRankText}
      />

      <ConfirmDropsField checked={confirmDrops} onChange={setConfirmChoice} />

      <div className="flex flex-col gap-2">
        <Label htmlFor="webhook-secret">{translate("secretOptional")}</Label>
        <Input
          id="webhook-secret"
          type="password"
          value={secret}
          onChange={(event) => setSecret(event.target.value)}
          placeholder={translate("atLeast8Characters")}
        />
      </div>
    </AlertChannelDialog>
  );
}
