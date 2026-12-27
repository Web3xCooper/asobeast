import { SIMPLIFIED_CHINESE_LOCALE } from "@asobeast/shared";
import type { AlertEventItem } from "@asobeast/shared";
import { eventLabel } from "@/components/settings/alert-event-copy";
import { isNewSince } from "@/lib/alerts-seen";
import {
  formatCountry,
  formatCountryForLocale,
  formatDay,
  formatRelativeDay,
  momentDay,
} from "@/lib/format";
import { matchesSearch } from "@/lib/search-text";
import { dayBefore } from "@/lib/utc-day";

export interface DayGroup {
  key: string;
  label: string;
  events: AlertEventItem[];
}

function dayLabel(day: string, today: string, locale?: string): string {
  if (day === today) {
    return locale === SIMPLIFIED_CHINESE_LOCALE
      ? formatRelativeDay(0, locale)
      : "Today";
  }
  if (day === dayBefore(today, 1)) {
    return locale === SIMPLIFIED_CHINESE_LOCALE
      ? formatRelativeDay(-1, locale)
      : "Yesterday";
  }
  return formatDay(day, locale);
}

export function dayGroups(
  events: readonly AlertEventItem[],
  now: number,
  zone: string,
  locale?: string,
): DayGroup[] {
  const today = momentDay(now, zone);
  const groups: DayGroup[] = [];
  for (const event of events) {
    const key = momentDay(event.occurredAt, zone);
    const last = groups.at(-1);
    if (last?.key === key) {
      last.events.push(event);
    } else {
      groups.push({
        key,
        label: dayLabel(key, today, locale),
        events: [event],
      });
    }
  }
  return groups;
}

function searchParts(
  event: AlertEventItem,
  label?: (event: AlertEventItem["event"]) => string,
  locale?: string,
): string[] {
  return [
    event.sentence,
    label?.(event.event) ?? eventLabel(event.event),
    event.appName ?? "",
    event.country ? formatCountry(event.country) : "",
    event.country ? formatCountryForLocale(event.country, locale) : "",
  ];
}

export function searchEvents(
  events: readonly AlertEventItem[],
  query: string,
  label?: (event: AlertEventItem["event"]) => string,
  locale?: string,
): AlertEventItem[] {
  if (query.trim() === "") return [...events];
  return events.filter(
    (event) =>
      matchesSearch(searchParts(event, undefined, locale), query) ||
      (label !== undefined &&
        matchesSearch(searchParts(event, label, locale), query)),
  );
}

export type FeedLede =
  | { message: "noNew" }
  | {
      message:
        | "windowSingle"
        | "windowCount"
        | "windowAtLeast"
        | "newCount"
        | "newAtLeast";
      count: number;
    };

export function feedLede({
  events,
  seenAt,
  hasMore,
}: {
  events: readonly AlertEventItem[];
  seenAt: string | null;
  hasMore: boolean;
}): FeedLede {
  if (seenAt === null) {
    const count = events.length;
    return {
      message: hasMore
        ? "windowAtLeast"
        : count === 1
          ? "windowSingle"
          : "windowCount",
      count,
    };
  }
  const count = events.filter((event) =>
    isNewSince(event.occurredAt, seenAt),
  ).length;
  if (count === 0) return { message: "noNew" };
  return {
    message: hasMore && count === events.length ? "newAtLeast" : "newCount",
    count,
  };
}
