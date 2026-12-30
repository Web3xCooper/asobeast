"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import { useQueryState } from "nuqs";
import { useTranslations } from "next-intl";
import type {
  CompetitorItem,
  Store,
  TrackedKeywordItem,
} from "@asobeast/shared";
import {
  appDetailOptions,
  appTweakConnectionOptions,
  keywordsOptions,
} from "@/lib/queries";
import { useCachedMarket } from "@/components/app-detail/use-market";
import { countryParser } from "@/lib/search-params";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CsvImportDialog } from "./CsvImportDialog";
import { FreeImportButton } from "./FreeImport";
import { RefreshButton } from "./RefreshButton";
import { SavedData } from "./SavedData";

export function KeywordRefresh({
  appId,
  store,
  country,
  keywords,
  narrowed,
}: {
  appId: string;
  store: Store;
  country: string;
  keywords: readonly TrackedKeywordItem[];
  narrowed?: boolean;
}) {
  return (
    <>
      <CsvImportDialog appId={appId} />
      <RefreshButton
        key={country}
        scopes={[
          {
            appId,
            narrowed,
            keywords: keywords
              .filter((keyword) => keyword.active)
              .map((keyword) => keyword.text),
          },
        ]}
        store={store}
        country={country}
      />
    </>
  );
}

export function BusinessRefresh({
  id,
  surface,
  empty,
  showSaved,
  ownerWhileLoading,
}: {
  id: string;
  surface: "overview" | "competitors" | "keywords";
  empty?: boolean;
  showSaved?: boolean;
  ownerWhileLoading?: boolean;
}) {
  const app = useQuery(appDetailOptions(id));
  const { market } = useCachedMarket(id);
  const [country] = useQueryState("country", countryParser);
  const t = useTranslations("apptweak");
  if (!app.data)
    return (
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Button type="button" variant="outline" disabled>
          <span>{t("refresh")}</span>
        </Button>
        {app.isError ? (
          <>
            <span className="text-dense text-muted-foreground">
              {t("appLoadFailed")}
            </span>
            <Button
              type="button"
              variant="outline"
              onClick={() => void app.refetch()}
            >
              <span>{t("retryApp")}</span>
            </Button>
            <Link href="/integrations#apptweak" className="underline">
              <span>{t("openSettings")}</span>
            </Link>
          </>
        ) : null}
      </div>
    );
  const activeCountry =
    (surface === "overview" ? market : country) || app.data.country;
  return (
    <BusinessScope
      key={activeCountry}
      appId={id}
      store={app.data.store}
      country={activeCountry}
      competitors={surface === "competitors" ? app.data.competitors : []}
      empty={empty}
      showSaved={showSaved}
      ownerWhileLoading={ownerWhileLoading}
    />
  );
}

function BusinessScope({
  appId,
  store,
  country,
  competitors,
  empty,
  showSaved,
  ownerWhileLoading,
}: {
  appId: string;
  store: Store;
  country: string;
  competitors: readonly CompetitorItem[];
  empty?: boolean;
  showSaved?: boolean;
  ownerWhileLoading?: boolean;
}) {
  const t = useTranslations("apptweak");
  const connection = useQuery(appTweakConnectionOptions);
  const keywords = useQuery({
    ...keywordsOptions(appId, country),
    enabled:
      connection.data?.hasCsvData ||
      connection.data?.connection?.status === "active",
    refetchInterval: false,
  });
  const rows = keywords.data ?? [];
  const ownKeywords = rows
    .filter((keyword) => keyword.active)
    .map((keyword) => keyword.text);
  const comparable = competitors.filter(
    (app) => app.store === store && !app.delistedAt,
  );
  const competitorKeywords = useQueries({
    queries: comparable.map((app) => ({
      ...keywordsOptions(app.id, country),
      enabled:
        connection.data?.hasCsvData ||
        connection.data?.connection?.status === "active",
      refetchInterval: false as const,
    })),
  });
  const scopes = [
    { appId, keywords: ownKeywords },
    ...comparable.map((app, index) => ({
      appId: app.id,
      name: app.name ?? undefined,
      keywords: [
        ...new Set([
          ...ownKeywords,
          ...(competitorKeywords[index]?.data ?? [])
            .filter((keyword) => keyword.active)
            .map((keyword) => keyword.text),
        ]),
      ],
    })),
  ];
  if (empty && showSaved) {
    return (
      <>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <RefreshButton scopes={scopes} store={store} country={country} />
          <FreeImportButton />
          <CsvImportDialog appId={appId} />
        </div>
        <div className="w-full space-y-3 empty:hidden">
          <SavedData appId={appId} country={country} keywords={rows} />
        </div>
      </>
    );
  }
  return empty ? (
    <div className="flex flex-wrap items-center justify-center gap-2 print:hidden">
      <RefreshButton scopes={scopes} store={store} country={country} />
      <FreeImportButton ownerWhileLoading={ownerWhileLoading} />
      <CsvImportDialog appId={appId} ownerWhileLoading={ownerWhileLoading} />
    </div>
  ) : (
    <div className="space-y-3">
      <section
        aria-label={t("name")}
        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4 print:hidden"
      >
        <div className="min-w-0 space-y-1">
          <h2 className="font-medium">
            <span>{t("name")}</span>
          </h2>
          <p className="text-dense text-muted-foreground">
            <span>{t("entryHint")}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RefreshButton scopes={scopes} store={store} country={country} />
          <FreeImportButton />
          <CsvImportDialog appId={appId} />
        </div>
      </section>
      <SavedData appId={appId} country={country} keywords={rows} />
      {comparable.map((app, index) => (
        <SavedData
          key={app.id}
          appId={app.id}
          name={app.name ?? undefined}
          country={country}
          keywords={competitorKeywords[index]?.data ?? []}
        />
      ))}
    </div>
  );
}

export function KeywordNativeEmpty({
  appId,
  store,
  country,
  keywords,
}: {
  appId: string;
  store: Store;
  country: string;
  keywords: readonly TrackedKeywordItem[];
}) {
  const t = useTranslations("apptweak");
  if (
    keywords.some(
      (row) =>
        row.volume !== null ||
        row.difficulty !== null ||
        row.latestDepth !== null,
    )
  )
    return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
      <p className="text-dense text-muted-foreground">
        <span>{t("emptyNative")}</span>
      </p>
      <KeywordRefresh
        appId={appId}
        store={store}
        country={country}
        keywords={keywords}
      />
    </div>
  );
}
