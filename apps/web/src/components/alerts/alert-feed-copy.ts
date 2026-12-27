import type { ENGLISH } from "@/i18n/english";
import type { useTranslations } from "next-intl";
import { EVENT_LABELS } from "@/components/settings/alert-event-copy";
import type { WebhookEvent } from "@asobeast/shared";

export type AlertFeedTranslate = ReturnType<
  typeof useTranslations<"workspace.alerts">
>;

type EventKey =
  `events.${keyof (typeof ENGLISH)["workspace"]["alerts"]["events"]}`;

export function translatedAlertEvent(
  t: AlertFeedTranslate,
  event: WebhookEvent,
): string {
  if (!Object.hasOwn(EVENT_LABELS, event)) return t("eventDefault");
  return t(`events.${event.replace(".", "_")}` as EventKey);
}
