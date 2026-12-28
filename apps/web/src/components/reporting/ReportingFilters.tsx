"use client";

import { useLocale, useTranslations } from "next-intl";
import type {
  ReportingCatalog,
  ReportingFilters as Filters,
  Store,
} from "@asobeast/shared";
import { formatCountryForLocale } from "@/lib/format";
import { COUNTRY_NAMES } from "@/lib/country-names";
import { StudioSelect } from "./studio-controls";

const MARKETS = Object.keys(COUNTRY_NAMES);

export function ReportingScope({
  apps,
  filters,
  onChange,
}: {
  apps: ReportingCatalog["apps"];
  filters: Filters;
  onChange: (value: Filters) => void;
}) {
  const t = useTranslations("reporting");
  const locale = useLocale();
  const markets = MARKETS.map((value) => ({
    value,
    label: formatCountryForLocale(value, locale),
  }));
  const ownApps = apps.filter(
    (app) => !filters.store || app.store === filters.store,
  );
  return (
    <>
      <StudioSelect
        compact
        label={t("filterApp")}
        value={
          ownApps.some((app) => app.id === filters.appId)
            ? (filters.appId ?? "all")
            : "all"
        }
        options={[
          { value: "all", label: t("allApps") },
          ...ownApps.map(({ id, name }) => ({ value: id, label: name })),
        ]}
        onChange={(appId) =>
          onChange({ ...filters, appId: appId === "all" ? undefined : appId })
        }
      />
      <StudioSelect<Store | "all">
        compact
        label={t("filterStore")}
        value={filters.store ?? "all"}
        options={[
          { value: "all", label: t("allStores") },
          { value: "APP_STORE", label: t("ios") },
          { value: "GOOGLE_PLAY", label: t("android") },
        ]}
        onChange={(value) => {
          const store = value === "all" ? undefined : value;
          const appId =
            !store ||
            apps.some((app) => app.id === filters.appId && app.store === store)
              ? filters.appId
              : undefined;
          onChange({ ...filters, store, appId });
        }}
      />
      <StudioSelect
        compact
        label={t("filterCountry")}
        value={
          markets.some((market) => market.value === filters.country)
            ? (filters.country ?? "all")
            : "all"
        }
        options={[{ value: "all", label: t("allCountries") }, ...markets]}
        onChange={(country) =>
          onChange({
            ...filters,
            country: country === "all" ? undefined : country,
          })
        }
      />
    </>
  );
}
