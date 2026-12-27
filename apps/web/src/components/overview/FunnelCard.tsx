"use client";

import { useLocale, useTranslations } from "next-intl";
import { Suspense } from "react";
import Link from "next/link";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import type { FunnelSpike, Store, StoreFunnelReport } from "@asobeast/shared";
import { useKeywordScope } from "@/components/app-detail/use-market";
import { useAuth } from "@/components/auth/use-auth";
import { MIN_TREND_POINTS } from "@/lib/trend-points";
import { TrendLine } from "@/components/charts/Sparkline";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { TrendChip } from "@/components/ui/delta-chip";
import { EmptyState } from "@/components/ui/empty-state";
import { MetricStrip, StatTile } from "@/components/ui/stat-tile";
import {
  formatDay,
  formatDayMonth,
  formatList,
  formatNumber,
} from "@/lib/format";
import {
  FUNNEL_COPY,
  FUNNEL_HEADLINE_DAYS,
  FUNNEL_SERIES_DAYS,
  formatConversion,
  formatCount,
  funnelState,
  funnelTiles,
  funnelTrend,
  type FunnelTile,
  sourceShare,
  trendPoints,
  trendValue,
  windowOf,
} from "@/lib/funnel";
import { spikePeaks, spikesWithin } from "@/lib/funnel-spikes";
import {
  funnelOptions,
  funnelSpikesOptions,
  storeConnectionsOptions,
} from "@/lib/queries";
import {
  useStoreConsole,
  STORE_CONNECTIONS_PATH,
} from "@/lib/store-connection-copy";
import { PANEL_ACTION, PANEL_HEADER } from "@/components/layout/panel-classes";
import { cn } from "@/lib/utils";
import { FunnelHelp } from "./FunnelHelp";
import { FunnelTilesSkeleton } from "./skeletons";

const SHOWN_SPIKES = 2;

const CONNECT_LINK = "text-body font-medium text-foreground link-underline";

function NotReporting({ store, reason }: { store: Store; reason: string }) {
  const t = useTranslations("appManagement.overview");
  return (
    <EmptyState
      title={t("funnelReportsNothing", {
        console: FUNNEL_COPY[store].console,
        reason,
      })}
      body={t(
        store === "APP_STORE"
          ? "funnelAppleNotReporting"
          : "funnelPlayNotReporting",
      )}
    />
  );
}

function ConnectionRefused({
  store,
  reason,
}: {
  store: Store;
  reason: string | null;
}) {
  const { isOwner } = useAuth();
  const t = useTranslations("appManagement.overview");
  const apple = store === "APP_STORE";
  const instruction = t(
    apple ? "funnelAppleRefusedAskOwner" : "funnelPlayRefusedAskOwner",
  );
  const body = isOwner
    ? (reason ?? t(apple ? "funnelAppleRefusedBody" : "funnelPlayRefusedBody"))
    : reason
      ? t("funnelRefusedWithReason", { reason, instruction })
      : instruction;
  return (
    <EmptyState
      title={t(apple ? "funnelAppleRefusedTitle" : "funnelPlayRefusedTitle")}
      body={body}
      action={
        isOwner ? (
          <Link href={STORE_CONNECTIONS_PATH} className={CONNECT_LINK}>
            {t("funnelVerify")}
          </Link>
        ) : null
      }
    />
  );
}

function NotConnected({ id, store }: { id: string; store: Store }) {
  const { isOwner } = useAuth();
  const t = useTranslations("appManagement.overview");
  const consoleCopy = useStoreConsole(store);
  const apple = store === "APP_STORE";
  const { data: connections } = useSuspenseQuery(storeConnectionsOptions);
  const connection = connections.connections.find(
    (item) => item.store === store,
  );
  if (connection?.status === "rejected")
    return <ConnectionRefused store={store} reason={connection.lastError} />;
  if (connection) {
    const app = connection.apps.find((item) => item.appId === id);
    return (
      <NotReporting
        store={store}
        reason={app?.state ? consoleCopy.states[app.state] : t("funnelWaiting")}
      />
    );
  }
  return (
    <EmptyState
      title={t(apple ? "funnelAppleConnectTitle" : "funnelPlayConnectTitle")}
      body={
        isOwner
          ? t(apple ? "funnelAppleConnectBody" : "funnelPlayConnectBody")
          : t(apple ? "funnelAppleAskOwner" : "funnelPlayAskOwner")
      }
      action={
        isOwner ? (
          <Link href={STORE_CONNECTIONS_PATH} className={CONNECT_LINK}>
            {t("funnelConnect")}
          </Link>
        ) : null
      }
    />
  );
}

function FunnelTrend({
  report,
  tile,
  spikes,
}: {
  report: StoreFunnelReport;
  tile: FunnelTile;
  spikes: readonly FunnelSpike[];
}) {
  const t = useTranslations("appManagement.overview");
  const locale = useLocale();
  const values = funnelTrend(report, tile.metric, FUNNEL_HEADLINE_DAYS);
  const latest = values.at(-1) ?? null;
  const dates = trendPoints(report, FUNNEL_HEADLINE_DAYS).map(
    ({ date }) => date,
  );
  const peaks = spikePeaks(spikes, report.store, tile.metric).filter((date) =>
    dates.includes(date),
  );
  const label = {
    metric: tile.label,
    days: formatNumber(values.length, locale),
  };
  return values.length < MIN_TREND_POINTS ? null : (
    <TrendLine
      values={values}
      label={
        peaks.length === 0
          ? t("funnelTrend", label)
          : t("funnelTrendSpikes", {
              ...label,
              peaks: formatList(
                peaks.map((day) => formatDayMonth(day, locale)),
                locale,
              ),
            })
      }
      now={
        tile.metric === "conversion"
          ? formatConversion(latest)
          : formatCount(latest, locale)
      }
      marked={peaks.map((date) => dates.indexOf(date))}
      className="max-sm:hidden print:hidden"
    />
  );
}

function FunnelSpikes({
  spikes,
  store,
}: {
  spikes: FunnelSpike[];
  store: Store;
}) {
  const t = useTranslations("appManagement.overview");
  const locale = useLocale();
  const apple = store === "APP_STORE";
  if (spikes.length === 0) return null;
  return (
    <p className="border-t border-border px-(--card-spacing) py-3 text-dense">
      {spikes
        .slice(0, SHOWN_SPIKES)
        .map(({ signal, peak, usual }) => {
          const values = {
            value: formatNumber(peak.value, locale),
            day: formatDayMonth(peak.date, locale),
          };
          if (signal === "newMarket") {
            return t(
              apple ? "funnelAppleNewMarket" : "funnelPlayNewMarket",
              values,
            );
          }
          const metric =
            signal === "browse"
              ? t(apple ? "funnelAppleBrowse" : "funnelPlayBrowse")
              : t(apple ? "funnelAppleGets" : "funnelPlayGets");
          const rounded = Math.round(usual);
          return rounded === 0
            ? t("funnelSpikeNearZero", { ...values, metric })
            : t("funnelSpike", {
                ...values,
                metric,
                usual: formatNumber(rounded, locale),
              });
        })
        .join(" ")}
    </p>
  );
}

function FunnelTiles({ report }: { report: StoreFunnelReport }) {
  const t = useTranslations("appManagement.overview");
  const locale = useLocale();
  const apple = report.store === "APP_STORE";
  const headline = windowOf(report, FUNNEL_HEADLINE_DAYS);
  const week = windowOf(report, 7);
  const search = sourceShare(report, headline, "search");
  const browse = sourceShare(report, headline, "browse");
  const settled = headline?.status === "measured";
  const copy = FUNNEL_COPY[report.store];
  const { data: judged } = useQuery(
    funnelSpikesOptions(
      report.appId,
      FUNNEL_SERIES_DAYS,
      report.country ?? undefined,
    ),
  );
  const spikes = headline ? spikesWithin(judged?.spikes ?? [], headline) : [];
  const metricKeys = {
    impressions: "funnelImpressions",
    pageViews: apple ? "funnelAppleViews" : "funnelPlayViews",
    gets: apple ? "funnelAppleGets" : "funnelPlayGets",
    conversion: "funnelConversion",
  } as const;
  const tiles = funnelTiles(report);

  return (
    <>
      <MetricStrip columns={tiles.length} framed={false}>
        {tiles.map((tile) => (
          <StatTile
            key={tile.metric}
            label={t(metricKeys[tile.metric])}
            value={
              tile.metric === "conversion"
                ? formatConversion(headline?.current?.conversion ?? null)
                : formatCount(headline?.current?.[tile.metric] ?? null, locale)
            }
            delta={
              <TrendChip
                label={t("funnelPeriod28")}
                unit="%"
                value={trendValue(headline, tile.metric)}
                form="pill"
              />
            }
            note={
              <span className="flex items-center justify-between gap-3">
                <TrendChip
                  label={t("funnelPeriod7")}
                  unit="%"
                  value={trendValue(week, tile.metric)}
                />
                <FunnelTrend
                  report={report}
                  tile={{ ...tile, label: t(metricKeys[tile.metric]) }}
                  spikes={spikes}
                />
              </span>
            }
          />
        ))}
      </MetricStrip>
      <FunnelSpikes spikes={spikes} store={report.store} />
      <CardFooter>
        {[
          t("funnelSource", { console: copy.console }),
          ...(search === null
            ? []
            : [
                t(apple ? "funnelAppleSearch" : "funnelPlaySearch", {
                  share: formatNumber(search, locale),
                }),
              ]),
          ...(browse === null
            ? []
            : [t("funnelBrowse", { share: formatNumber(browse, locale) })]),
          headline && settled
            ? t("funnelThrough", { day: formatDay(headline.to, locale) })
            : t(apple ? "funnelAppleFreshness" : "funnelPlayFreshness"),
        ].join(" ")}
      </CardFooter>
    </>
  );
}

function FunnelBody({ id }: { id: string }) {
  const { country } = useKeywordScope(id);
  const { data: report } = useSuspenseQuery(
    funnelOptions(id, FUNNEL_SERIES_DAYS, country),
  );
  return funnelState(report) === "off" ? (
    <CardContent>
      <NotConnected id={id} store={report.store} />
    </CardContent>
  ) : (
    <FunnelTiles report={report} />
  );
}

export function FunnelCard({ id, store }: { id: string; store: Store }) {
  const t = useTranslations("appManagement.overview");
  const { country, switchable } = useKeywordScope(id);
  const { data: connections } = useSuspenseQuery(storeConnectionsOptions);
  if (!connections.available) return null;
  const market = switchable
    ? ` · ${country?.toUpperCase() ?? t("allMarkets")}`
    : "";

  return (
    <Card className="gap-0 pb-0">
      <CardHeader className={cn(PANEL_HEADER, "border-b border-border")}>
        <CardTitle asChild>
          <h2>{`${t("funnelTitle")}${market}`}</h2>
        </CardTitle>
        <CardAction className={PANEL_ACTION}>
          <FunnelHelp store={store} />
        </CardAction>
      </CardHeader>
      <Suspense fallback={<FunnelTilesSkeleton store={store} />}>
        <FunnelBody id={id} />
      </Suspense>
    </Card>
  );
}
