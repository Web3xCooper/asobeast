"use client";

import { useTranslations } from "next-intl";
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { webhookChannelOf, type WebhookItem } from "@asobeast/shared";
import { deleteWebhook, testWebhook, updateWebhook } from "@/lib/api";
import {
  invalidateWebhookMutation,
  seedWebhook,
  webhooksOptions,
} from "@/lib/queries";
import {
  AlertChannelCard,
  AlertChannelEmpty,
  AlertChannelList,
} from "./alert-channel/AlertChannelCard";
import { AddWebhookDialog } from "./AddWebhookDialog";
import type { AlertSubscriptionChange } from "./alert-event-copy";
import { AlertChannelRow } from "./alert-channel/AlertChannelRow";
import { useSharedFlight, useSingleFlight } from "@/lib/single-flight";
import { WEBHOOK_CHANNEL_NAMES, webhookRowLabel } from "./webhook-channel-copy";

function WebhookRow({ webhook }: { webhook: WebhookItem }) {
  const t = useTranslations("workspace.settings");
  const queryClient = useQueryClient();
  const channel = webhook.channel ?? webhookChannelOf(webhook.url);
  const label = webhookRowLabel(webhook.url, channel);

  const toggle = useMutation({
    mutationFn: (active: boolean) => updateWebhook(webhook.id, { active }),
    onSuccess: () => invalidateWebhookMutation(queryClient),
    onError: () => toast.error(t("webhookUpdateFailed")),
  });
  const toggleOnce = useSingleFlight(toggle);

  const editEvents = useMutation({
    mutationFn: (change: AlertSubscriptionChange) =>
      updateWebhook(webhook.id, change),
    onSuccess: (saved) => {
      seedWebhook(queryClient, saved);
      invalidateWebhookMutation(queryClient);
      toast.success(t("webhookRulesSaved"));
    },
    onError: () => toast.error(t("webhookRulesSaveFailed")),
  });
  const saveEvents = useSharedFlight(editEvents.mutateAsync);

  const test = useMutation({
    mutationFn: () => testWebhook(webhook.id),
    onSuccess: (result) => {
      if (result.delivered) {
        toast.success(
          t("webhookDelivered", { status: String(result.status ?? "—") }),
        );
      } else {
        toast.error(
          t("webhookNotDelivered", {
            withStatus: result.status !== null ? "yes" : "other",
            status: String(result.status ?? "—"),
          }),
        );
      }
    },
    onError: () => toast.error(t("webhookUnreachable")),
  });

  const testOnce = useSingleFlight(test);

  const remove = useMutation({
    mutationFn: () => deleteWebhook(webhook.id),
    onSuccess: () => {
      invalidateWebhookMutation(queryClient);
      toast.success(t("webhookRemoved"));
    },
    onError: () => toast.error(t("webhookRemoveFailed")),
  });
  const removeOnce = useSharedFlight(remove.mutateAsync);

  return (
    <AlertChannelRow
      label={label}
      channel="webhook"
      id={webhook.id}
      events={webhook.events}
      confirmDrops={webhook.confirmDrops === true}
      reviewScores={webhook.reviewScores}
      ratingDropTenths={webhook.ratingDropTenths}
      rankDropThreshold={webhook.rankDropThreshold}
      facts={[
        ...(channel === "generic" ? [] : [t(WEBHOOK_CHANNEL_NAMES[channel])]),
        ...(webhook.hasSecret ? [t("signedChannel")] : []),
      ]}
      active={webhook.active}
      activePending={toggle.isPending}
      onActiveChange={toggleOnce}
      confirmTitle={t("deleteWebhookTitle")}
      confirmDescription={t("deleteWebhookDescription", { label })}
      testPending={test.isPending}
      onTest={testOnce}
      deletePending={remove.isPending}
      onDelete={removeOnce}
      eventsPending={editEvents.isPending}
      onEventsSave={saveEvents}
    />
  );
}

export function WebhooksCard() {
  const t = useTranslations("workspace.settings");
  const { data } = useSuspenseQuery(webhooksOptions);

  return (
    <AlertChannelCard title={t("webhooksTitle")} action={<AddWebhookDialog />}>
      {data.length === 0 ? (
        <AlertChannelEmpty>{t("noWebhooks")}</AlertChannelEmpty>
      ) : (
        <AlertChannelList label={t("configuredWebhooks")}>
          {data.map((webhook) => (
            <WebhookRow key={webhook.id} webhook={webhook} />
          ))}
        </AlertChannelList>
      )}
    </AlertChannelCard>
  );
}
