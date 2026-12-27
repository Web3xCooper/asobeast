"use client";

import { useLocale, useTranslations } from "next-intl";
import { chartCopyFor } from "./chart-copy";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { AppListItem, ChartPage } from "@asobeast/shared";
import { AppIcon } from "@/components/AppIcon";
import { TrendLine } from "@/components/charts/Sparkline";
import {
  PANEL_BLEED,
  PANEL_COUNT,
  PANEL_HEADER,
} from "@/components/layout/panel-classes";
import { ChartMovementCell } from "./ChartMovementCell";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatNumber } from "@/lib/format";
import { categoryRanksOptions } from "@/lib/queries";
import { presetToRange } from "@/lib/ranges";
import { cn } from "@/lib/utils";
import { rowLink } from "./chart-actions";
import {
  trackedRows,
  type TrackedPlace,
  type TrackedRow,
} from "./chart-summary";
import { compareLabel } from "./movement";
import { OWN_ROW_BAR } from "./RowActions";

const TREND_RANGE = "30d";
const WIDE_ONLY = "hidden @2xl/charts:table-cell";

function Place({ place, period }: { place: TrackedPlace; period: string }) {
  const locale = useLocale();
  if (place.entry) {
    return (
      <span className="inline-flex items-center justify-end gap-2">
        <span className="hidden text-label @2xl/charts:inline">
          <ChartMovementCell entry={place.entry} period={period} compact />
        </span>
        <span className="font-medium">
          {`#${formatNumber(place.entry.position, locale)}`}
        </span>
      </span>
    );
  }
  return (
    <span className="text-muted-foreground">
      {place.depth === null ? "—" : `>${formatNumber(place.depth, locale)}`}
    </span>
  );
}

function RankTrend({
  appId,
  row,
  genre,
}: {
  appId: string;
  row: TrackedRow;
  genre: string;
}) {
  const translate = useTranslations("workspace.topCharts");
  const locale = useLocale();
  const listed = row.places.find((place) => place.entry);
  const { data, isError } = useQuery(
    categoryRanksOptions(appId, presetToRange(TREND_RANGE)),
  );
  const series = data?.series.find(
    (candidate) =>
      candidate.genre === genre && candidate.collection === listed?.collection,
  );
  const points = series?.points ?? [];
  const ranks = points.flatMap((point) =>
    point.position === null ? [] : [point.position],
  );
  const latest = points[points.length - 1]?.position ?? null;
  if (isError && !data) {
    return (
      <span className="text-muted-foreground">{translate("unavailable")}</span>
    );
  }
  if (!listed || ranks.length < 2) {
    return <span className="text-muted-foreground">—</span>;
  }
  return (
    <TrendLine
      className="ml-auto"
      values={ranks.map((rank) => -rank)}
      label={translate("rankTrend", {
        title: row.title,
        collection: translate(listed.collection),
      })}
      now={
        latest === null
          ? translate("rankNotListed")
          : `#${formatNumber(latest, locale)}`
      }
    />
  );
}

function AppCell({ row }: { row: TrackedRow }) {
  const t = useTranslations("workspace.topCharts");
  const link = rowLink(row.link, t);
  if (!link) return null;
  return (
    <div className="flex min-w-0 items-center gap-3">
      <AppIcon src={row.iconUrl} size={24} />
      <Link
        href={link.href}
        className="min-w-0 truncate rounded-sm font-medium outline-none hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring"
        translate="no"
      >
        <bdi>{row.title}</bdi>
      </Link>
      {row.link.role === "own" ? (
        <Badge variant="brand" className="shrink-0">
          <span>{t("yours")}</span>
        </Badge>
      ) : (
        <span
          className="shrink-0 truncate text-caption text-faint-foreground @2xl/charts:shrink"
          title={link.label}
        >
          <span aria-hidden="true" className="@2xl/charts:hidden">
            {t("competitor")}
          </span>
          <span className="sr-only @2xl/charts:not-sr-only">{link.label}</span>
        </span>
      )}
    </div>
  );
}

export function TrackedAppsPanel({
  pages,
  apps,
}: {
  pages: readonly ChartPage[];
  apps: readonly AppListItem[];
}) {
  const translate = useTranslations("workspace.topCharts");
  const locale = useLocale();
  const copy = chartCopyFor(translate, locale);
  const rows = trackedRows(pages);
  if (rows.length === 0) return null;
  const [{ chart }] = pages;
  const captured = pages.some((page) => page.capture);
  const home = new Set(
    apps.filter((app) => app.country === chart.country).map((app) => app.id),
  );
  const title = translate("trackedInCategory", { category: chart.genreName });

  return (
    <Card>
      <CardHeader className={PANEL_HEADER}>
        <CardTitle asChild>
          <h2>{title}</h2>
        </CardTitle>
        <CardAction className={PANEL_COUNT}>
          <span className="numeric">
            {translate("listedCount", {
              shown: formatNumber(rows.length, locale),
            })}
          </span>
        </CardAction>
      </CardHeader>
      <CardContent className={PANEL_BLEED}>
        <Table>
          <TableCaption className="sr-only">{title}</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>{translate("app")}</TableHead>
              {pages.map(({ chart: { collection } }) => (
                <TableHead key={collection} numeric>
                  {translate(collection)}
                </TableHead>
              ))}
              <TableHead numeric className={WIDE_ONLY}>
                {translate("last30Days")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.storeAppId}>
                <TableCell
                  className={cn(
                    "max-w-0 w-full",
                    row.link.role === "own" && OWN_ROW_BAR,
                  )}
                >
                  <AppCell row={row} />
                </TableCell>
                {row.places.map((place, index) => (
                  <TableCell key={place.collection} numeric>
                    <Place
                      place={place}
                      period={compareLabel(
                        pages[index].compare,
                        pages[index].comparison,
                        copy,
                      )}
                    />
                  </TableCell>
                ))}
                <TableCell numeric className={WIDE_ONLY}>
                  {row.link.role === "own" && home.has(row.link.appId) ? (
                    <RankTrend
                      appId={row.link.appId}
                      row={row}
                      genre={chart.genre}
                    />
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
      {captured ? (
        <CardFooter>
          <span>{translate("trackedCoverage")}</span>
        </CardFooter>
      ) : null}
    </Card>
  );
}
