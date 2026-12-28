"use client";

import { useTranslations } from "next-intl";
import { useMemo, useRef } from "react";
import {
  ACTION_CATEGORIES,
  ACTION_RULES,
  STORES,
  type ActionItem,
} from "@asobeast/shared";
import { FacetFilter } from "@/components/data-table/FacetFilter";
import { FilterChips } from "@/components/data-table/FilterChips";
import {
  FiltersPopover,
  FiltersSheet,
} from "@/components/data-table/FiltersControl";
import { RowCount } from "@/components/data-table/RowCount";
import { SearchInput } from "@/components/data-table/SearchInput";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCountry, storeLabel } from "@/lib/format";
import type { ActionGroup, ActionSort } from "@/lib/search-params";
import { ACTION_CATEGORY_LABEL, ACTION_RULE_LABEL } from "./action-copy";
import { PriorityToggles } from "./PriorityToggles";
import { queueChips } from "./queue-chips";
import { appLabel, facetCounts, type QueueFacetCounts } from "./queue-filters";
import type { QueueViewState, SetQueueView } from "./use-queue-view";

const GROUP_LABEL: Record<ActionGroup, string> = {
  priority: "Priority",
  app: "App",
  category: "Category",
};

const SORT_LABEL: Record<ActionSort, string> = {
  impact: "Impact",
  newest: "Newest",
  oldest: "Oldest",
};

function QueueSelect<T extends string>({
  label,
  prefix,
  value,
  labels,
  onChange,
}: {
  label: string;
  prefix: string;
  value: T;
  labels: Partial<Record<T, string>>;
  onChange: (next: T) => void;
}) {
  const options = Object.entries(labels) as Array<[T, string]>;
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        const option = options.find(([key]) => key === next);
        if (option) onChange(option[0]);
      }}
    >
      <SelectTrigger size="sm" aria-label={label}>
        <span className="text-muted-foreground">{prefix}</span>
        <SelectValue>{labels[value]}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map(([key, text]) => (
          <SelectItem key={key} value={key}>
            {text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function present<T extends string>(
  values: readonly T[],
  order: readonly T[],
): T[] {
  return order.filter((value) => values.includes(value));
}

type FacetOptions = ReturnType<typeof useFacetOptions>;

function useFacetOptions(items: readonly ActionItem[], view: QueueViewState) {
  return useMemo(() => {
    const apps = new Map<string, string>();
    for (const item of items) apps.set(item.scope.appId, appLabel(item.scope));
    const markets = [
      ...new Set([...items.map((item) => item.scope.country), ...view.market]),
    ].sort();
    return {
      apps,
      rules: present(
        [...items.map((item) => item.rule), ...view.rule],
        ACTION_RULES,
      ),
      categories: present(
        [...items.map((item) => item.category), ...view.category],
        ACTION_CATEGORIES,
      ),
      markets,
      stores: present(
        items.map((item) => item.scope.store),
        STORES,
      ),
    };
  }, [items, view.market, view.rule, view.category]);
}

const CLEARED_FACETS = {
  priority: null,
  rule: null,
  category: null,
  app: null,
  market: null,
  store: null,
  q: null,
};

function QueueFacets({
  appId,
  view,
  setView,
  counts,
  options,
}: {
  appId?: string;
  view: QueueViewState;
  setView: SetQueueView;
  counts: QueueFacetCounts;
  options: FacetOptions;
}) {
  const translate = useTranslations("actions");
  return (
    <>
      <FacetFilter
        title={translate("rule")}
        options={options.rules.map((rule) => ({
          value: rule,
          label: ACTION_RULE_LABEL[rule],
        }))}
        selected={view.rule}
        counts={counts.rule}
        onChange={(rule) => void setView({ rule })}
      />
      <FacetFilter
        title={translate("category")}
        options={options.categories.map((category) => ({
          value: category,
          label: ACTION_CATEGORY_LABEL[category],
        }))}
        selected={view.category}
        counts={counts.category}
        onChange={(category) => void setView({ category })}
      />
      {appId ? null : (
        <FacetFilter
          title={translate("app")}
          options={[...options.apps].map(([value, label]) => ({
            value,
            label,
          }))}
          selected={view.app}
          counts={counts.app}
          onChange={(app) => void setView({ app })}
        />
      )}
      <FacetFilter
        title={translate("market")}
        options={options.markets.map((market) => ({
          value: market,
          label: formatCountry(market),
        }))}
        selected={view.market}
        counts={counts.market}
        onChange={(market) => void setView({ market })}
      />
      {options.stores.length > 1 ? (
        <FacetFilter
          title={translate("store")}
          options={options.stores.map((store) => ({
            value: store,
            label: storeLabel(store),
          }))}
          selected={view.store ? [view.store] : []}
          counts={counts.store}
          onChange={(stores) => void setView({ store: stores.at(-1) ?? null })}
        />
      ) : null}
    </>
  );
}

const FILTERS_DESCRIPTION =
  "Narrow the queue by rule, category, app, market and store.";

const facetsChosen = (view: QueueViewState): number =>
  view.rule.length +
  view.category.length +
  view.app.length +
  view.market.length +
  (view.store ? 1 : 0);

export function ActionToolbar({
  appId,
  items,
  view,
  setView,
  shown,
}: {
  appId?: string;
  items: readonly ActionItem[];
  view: QueueViewState;
  setView: SetQueueView;
  shown: number;
}) {
  const translate = useTranslations("actions");
  const counts = facetCounts(items, view);
  const options = useFacetOptions(items, view);
  const groups = appId
    ? { priority: GROUP_LABEL.priority, category: GROUP_LABEL.category }
    : GROUP_LABEL;
  const widerFilters = useRef<HTMLDivElement>(null);
  const narrowerFilters = useRef<HTMLDivElement>(null);
  const facets = (
    <QueueFacets
      appId={appId}
      view={view}
      setView={setView}
      counts={counts}
      options={options}
    />
  );
  const active = facetsChosen(view);

  return (
    <div data-slot="action-toolbar" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          label={translate("searchActions")}
          value={view.q}
          className="sm:w-auto sm:min-w-48 sm:flex-1"
          onSearch={(q, searchOptions) =>
            void setView({ q: q === "" ? null : q }, searchOptions)
          }
        />
        <div ref={narrowerFilters} className="contents md:hidden">
          <FiltersSheet
            active={active}
            otherWidth={widerFilters}
            description={FILTERS_DESCRIPTION}
          >
            {facets}
          </FiltersSheet>
        </div>
        <div ref={widerFilters} className="hidden md:contents">
          <FiltersPopover active={active} otherWidth={narrowerFilters}>
            {facets}
          </FiltersPopover>
        </div>
        <QueueSelect
          label={translate("groupBy")}
          prefix={translate("actionToolbarGroup")}
          value={view.group}
          labels={groups}
          onChange={(group) => void setView({ group })}
        />
        <QueueSelect
          label={translate("sortBy")}
          prefix={translate("actionToolbarSort")}
          value={view.sort}
          labels={SORT_LABEL}
          onChange={(sort) => void setView({ sort })}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PriorityToggles
          selected={view.priority}
          counts={counts.priority}
          onChange={(priority) => void setView({ priority })}
        />
        <RowCount shown={shown} total={items.length} noun="action" />
      </div>
      <FilterChips
        chips={queueChips(view, options.apps).map((chip) => ({
          key: chip.key,
          label: chip.label,
          onRemove: () => void setView(chip.clear),
        }))}
        onClearAll={() => void setView(CLEARED_FACETS)}
      />
    </div>
  );
}
