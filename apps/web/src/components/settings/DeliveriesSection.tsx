"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ChevronRight, Loader2, XCircle } from "lucide-react";
import type { AlertDeliveryItem } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import { Separated } from "@/components/ui/separated";
import { LocalTime } from "@/components/layout/LocalTime";
import { getDeliveries } from "@/lib/api";
import { deliveryKeys } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { translatedAlertEvent } from "@/components/alerts/alert-feed-copy";
import { formatNumber } from "@/lib/format";

const delivered = (delivery: AlertDeliveryItem) =>
  delivery.status === "success";

function DeliveryStatus({ delivery }: { delivery: AlertDeliveryItem }) {
  const t = useTranslations("workspace.settings");
  const Icon = delivered(delivery) ? CheckCircle2 : XCircle;
  return (
    <span className="flex items-center gap-2 font-medium">
      <Icon
        aria-hidden
        className={cn(
          "size-4 shrink-0",
          delivered(delivery) ? "text-success" : "text-destructive",
        )}
      />
      <span>
        {t(delivered(delivery) ? "deliverySuccess" : "deliveryFailed")}
      </span>
    </span>
  );
}

function DeliveryRow({ delivery }: { delivery: AlertDeliveryItem }) {
  const alerts = useTranslations("workspace.alerts");
  const t = useTranslations("workspace.settings");
  const locale = useLocale();
  return (
    <li className="grid grid-cols-[max-content_minmax(0,1fr)] items-center gap-x-3 gap-y-1 border-t border-border-subtle py-2 text-dense sm:grid-cols-[max-content_minmax(0,1fr)_max-content]">
      <DeliveryStatus delivery={delivery} />
      <span className="min-w-0 text-muted-foreground wrap-anywhere">
        <Separated
          parts={[
            translatedAlertEvent(alerts, delivery.event),
            t("deliveryAttempt", {
              count: formatNumber(delivery.attempt, locale),
            }),
            ...(delivery.detail ? [delivery.detail] : []),
          ]}
        />
      </span>
      <LocalTime
        value={delivery.createdAt}
        className="col-span-full text-caption text-faint-foreground sm:col-span-1"
      />
    </li>
  );
}

function DeliverySummary({ deliveries }: { deliveries: AlertDeliveryItem[] }) {
  const t = useTranslations("workspace.settings");
  const locale = useLocale();
  const sent = formatNumber(deliveries.filter(delivered).length, locale);
  const total = formatNumber(deliveries.length, locale);
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pb-2">
      <div className="flex items-center gap-3">
        <span className="text-label">{t("lastDeliveries", { total })}</span>
        <span aria-hidden className="flex h-4 items-center gap-px">
          {deliveries.toReversed().map((delivery) => (
            <span
              key={delivery.id}
              className={cn(
                "w-1 rounded-xs",
                delivered(delivery) ? "h-4 bg-success" : "h-2 bg-destructive",
              )}
            />
          ))}
        </span>
      </div>
      <span className="numeric text-caption text-faint-foreground">
        {t("deliveredCount", { sent, total })}
      </span>
    </div>
  );
}

export function DeliveriesSection({
  channel,
  id,
}: {
  channel: "webhook" | "email";
  id: string;
}) {
  const translate = useTranslations("workspace.settings");
  const [open, setOpen] = useState(false);
  const { data, isLoading } = useQuery({
    queryKey: deliveryKeys.list(channel, id),
    queryFn: () =>
      getDeliveries(
        channel === "webhook" ? { webhookId: id } : { emailAlertId: id },
      ),
    enabled: open,
  });

  return (
    <>
      <Button
        variant="ghost"
        size="xs"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <ChevronRight
          className={cn(
            "transition-transform duration-150 motion-reduce:transition-none",
            open && "rotate-90",
          )}
        />
        {translate("recentDeliveries")}
      </Button>

      {open ? (
        <div className="basis-full pt-1 pl-2">
          {isLoading ? (
            <p className="flex items-center gap-2 py-2 text-caption text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              <span>{translate("loading")}</span>
            </p>
          ) : data && data.length > 0 ? (
            <>
              <DeliverySummary deliveries={data} />
              <ul>
                {data.map((delivery) => (
                  <DeliveryRow key={delivery.id} delivery={delivery} />
                ))}
              </ul>
            </>
          ) : (
            <p className="py-2 text-caption text-muted-foreground">
              {translate("noDeliveriesYet")}
            </p>
          )}
        </div>
      ) : null}
    </>
  );
}
