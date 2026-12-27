"use client";

import { useLocale, useTranslations } from "next-intl";
import type { RefObject } from "react";
import { useQuery } from "@tanstack/react-query";
import { useQueryStates } from "nuqs";
import { ALERT_FEED_EVENTS, type AlertFeedEvent } from "@asobeast/shared";
import { FacetFilter } from "@/components/data-table/FacetFilter";
import {
  FilterChips,
  type FilterChip,
} from "@/components/data-table/FilterChips";
import { SearchInput } from "@/components/data-table/SearchInput";
import { formatNumber } from "@/lib/format";
import {
  translatedAlertEvent,
  type AlertFeedTranslate,
} from "./alert-feed-copy";
import { appFacetLabels } from "@/lib/app-facet";
import { appsOptions } from "@/lib/queries";
import { alertFeedParsers } from "@/lib/search-params";
import { useHydrated } from "@/lib/use-hydrated";

export const useAlertFeedView = () => useQueryStates(alertFeedParsers);

type AlertFeedView = ReturnType<typeof useAlertFeedView>[0];
type SetAlertFeedView = ReturnType<typeof useAlertFeedView>[1];

export const CLEARED_ALERT_FEED = { app: null, type: null, q: null } as const;

function chipsOf(
  view: AlertFeedView,
  labels: ReadonlyMap<string, string>,
  setView: SetAlertFeedView,
  t: AlertFeedTranslate,
): FilterChip[] {
  const app = view.app;
  return [
    ...(app === null
      ? []
      : [
          {
            key: "app",
            label: t("appChip", { label: labels.get(app) ?? app }),
            onRemove: () => void setView({ app: null }),
          },
        ]),
    ...view.type.map((event: AlertFeedEvent) => ({
      key: `type-${event}`,
      label: t("eventChip", { label: translatedAlertEvent(t, event) }),
      onRemove: () =>
        void setView({
          type: view.type.filter((entry) => entry !== event),
        }),
    })),
    ...(view.q === ""
      ? []
      : [
          {
            key: "q",
            label: t("searchChip", { query: view.q }),
            onRemove: () => void setView({ q: null }),
          },
        ]),
  ];
}

export function AlertFeedToolbar({
  shown,
  loaded,
  hasMore,
  searchBox,
  onClearAll,
}: {
  shown: number;
  loaded: number;
  hasMore: boolean;
  searchBox: RefObject<HTMLDivElement | null>;
  onClearAll: () => void;
}) {
  const translate = useTranslations("workspace.alerts");
  const locale = useLocale();
  const [view, setView] = useAlertFeedView();
  const hydrated = useHydrated();
  const { data: apps } = useQuery(appsOptions);
  const selectedApps = view.app === null ? [] : [view.app];
  const labels = appFacetLabels(hydrated ? apps : undefined, selectedApps);

  const facetLabels = (title: string, count: number) => ({
    filter: translate("filterBy", { title: title.toLowerCase() }),
    selected: translate("filterSelected", {
      title: title.toLowerCase(),
      count: formatNumber(count, locale),
    }),
    search: translate("filterSearch", { title: title.toLowerCase() }),
    empty: translate("filterNoMatches"),
    clear: translate("clearFilters"),
  });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <div ref={searchBox} className="w-full sm:w-64">
          <SearchInput
            label={translate("searchAlerts")}
            clearLabel={translate("clearSearch")}
            value={view.q}
            onSearch={(q, options) =>
              void setView({ q: q === "" ? null : q }, options)
            }
          />
        </div>
        <FacetFilter
          title={translate("appFilter")}
          labels={facetLabels(translate("appFilter"), selectedApps.length)}
          options={[...labels].map(([value, label]) => ({ value, label }))}
          selected={selectedApps}
          onChange={(selected) =>
            void setView({ app: selected.at(-1) ?? null })
          }
        />
        <FacetFilter
          title={translate("eventType")}
          labels={facetLabels(translate("eventType"), view.type.length)}
          options={ALERT_FEED_EVENTS.map((event) => ({
            value: event,
            label: translatedAlertEvent(translate, event),
          }))}
          selected={view.type}
          onChange={(type) => void setView({ type })}
        />
        <div className="w-full sm:ml-auto sm:w-auto">
          <p className="text-body text-muted-foreground" aria-live="polite">
            {translate.rich("rowCount", {
              total: loaded,
              shown: formatNumber(shown, locale),
              loaded: formatNumber(loaded, locale),
              figure: (chunks) => (
                <span className="numeric font-medium text-foreground">
                  {chunks}
                </span>
              ),
            })}
          </p>
        </div>
      </div>
      <FilterChips
        chips={chipsOf(view, labels, setView, translate)}
        labels={{
          active: translate("activeFilters"),
          clear: translate("clearAll"),
          remove: (label) => translate("removeFilter", { label }),
        }}
        onClearAll={onClearAll}
      />
      {hasMore && view.q !== "" ? (
        <p className="text-caption text-muted-foreground">
          {translate("searchingLoaded", {
            count: formatNumber(loaded, locale),
          })}
        </p>
      ) : null}
    </div>
  );
}
