"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LocalTime } from "@/components/layout/LocalTime";
import { flushAlerts } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import { alertDeliveryKey, alertDeliveryOptions } from "@/lib/queries";
import { useSingleFlight } from "@/lib/single-flight";
import { PanelBody, SettingsPanel } from "./SettingsPanel";

function Field({
  label,
  inline = false,
  children,
}: {
  label: string;
  inline?: boolean;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <div
      role="group"
      aria-labelledby={id}
      className={inline ? "flex items-baseline gap-1" : "contents"}
    >
      <span id={id} className={inline ? undefined : "text-muted-foreground"}>
        {label}
      </span>
      <span
        className={inline ? "numeric font-medium text-foreground" : "min-w-0"}
      >
        {children}
      </span>
    </div>
  );
}

export function DeliveryCard() {
  const t = useTranslations("workspace.settings");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(alertDeliveryOptions);

  const flush = useMutation({
    mutationFn: flushAlerts,
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: alertDeliveryKey });
      if (result.flushed === 0) {
        toast.success(t("flushNothing"));
        return;
      }
      toast.success(
        t("flushSent", {
          notifications: result.notifications,
          notificationCount: formatNumber(result.notifications, locale),
          channels: result.channels,
          channelCount: formatNumber(result.channels, locale),
          flushed: result.flushed,
          eventCount: formatNumber(result.flushed, locale),
        }),
      );
    },
    onError: () => toast.error(t("flushFailed")),
  });
  const flushOnce = useSingleFlight(flush);

  return (
    <SettingsPanel
      title={t("deliveryTitle")}
      action={
        <Button
          variant="outline"
          size="sm"
          aria-disabled={flush.isPending || undefined}
          aria-busy={flush.isPending}
          onClick={() => flushOnce()}
        >
          {flush.isPending ? <Loader2 className="animate-spin" /> : <Send />}
          {t("flushNow")}
        </Button>
      }
      footer={
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <Field inline label={t("lastFlush")}>
            {data.lastFlushAt ? (
              <LocalTime value={data.lastFlushAt} />
            ) : (
              t("neverFlush")
            )}
          </Field>
          <Field inline label={t("pendingCount")}>
            {formatNumber(data.pending, locale)}
          </Field>
          <Field inline label={t("claimedCount")}>
            {formatNumber(data.claimed, locale)}
          </Field>
        </div>
      }
    >
      <PanelBody>
        <p className="max-w-[70ch] text-body text-muted-foreground">
          {data.mode === "batched"
            ? t("deliveryBatched")
            : t("deliveryInstant")}
        </p>
        <div className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-2 text-dense">
          <Field label={t("modeLabel")}>
            {data.mode === "batched" ? t("modeBatched") : t("modeInstant")}
          </Field>
          <Field label={t("triggerLabel")}>{t("afterCompletion")}</Field>
          <Field label={t("pipelineStarts")}>
            <code translate="no" className="font-mono text-caption">
              {data.pipelineCron}
            </code>
          </Field>
        </div>
      </PanelBody>
    </SettingsPanel>
  );
}
