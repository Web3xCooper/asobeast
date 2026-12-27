"use client";

import { useLocale, useTranslations } from "next-intl";
import { chartCopyFor } from "./chart-copy";
import { useState } from "react";
import type {
  CategoryCollection,
  ChartMover,
  ChartPage,
  ChartTrending,
} from "@asobeast/shared";
import { CHART_TRENDING_LIMIT } from "@asobeast/shared";
import { AppIcon } from "@/components/AppIcon";
import { PANEL_ACTION, PANEL_HEADER } from "@/components/layout/panel-classes";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DeltaChip } from "@/components/ui/delta-chip";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsOption,
  TabsTrigger,
} from "@/components/ui/tabs";
import { formatDayMonth } from "@/lib/format";
import { compareLabel } from "./movement";
import { EmptyState } from "@/components/ui/empty-state";

type TrendingList = keyof ChartTrending;

const LISTS = [
  { id: "climbers", label: "climbers", empty: "noClimbers" },
  { id: "entries", label: "newEntries", empty: "noNewEntries" },
  { id: "fallers", label: "fallers", empty: "noFallers" },
  {
    id: "exits",
    label: "droppedOut",
    short: "out",
    empty: "noDroppedOut",
  },
] as const satisfies ReadonlyArray<{
  id: TrendingList;
  label: string;
  short?: string;
  empty: string;
}>;

const BAR_REACH_PERCENT = 60;
const BAR_FULL_MOVE = 20;

const ROW =
  "relative grid h-10 grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-2 rounded-md px-2 text-dense sm:h-9";

function barWidth(delta: number | null): number {
  const share = Math.min(Math.abs(delta ?? 0), BAR_FULL_MOVE) / BAR_FULL_MOVE;
  return Math.round(share * BAR_REACH_PERCENT);
}

function Place({
  list,
  mover,
  period,
}: {
  list: TrendingList;
  mover: ChartMover;
  period: string;
}) {
  const { t, number } = chartCopyFor(
    useTranslations("workspace.topCharts"),
    useLocale(),
  );
  const previous = mover.previous === null ? "—" : number(mover.previous);
  const position = mover.position === null ? "—" : number(mover.position);
  if (list === "entries") {
    return (
      <span className="text-muted-foreground">
        {t("trendNewAt", { rank: `#${position}` })}
      </span>
    );
  }
  if (list === "exits") {
    return (
      <span className="text-muted-foreground">
        {t("trendWas", { rank: `#${previous}` })}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-3 whitespace-nowrap">
      <span aria-hidden className="numeric text-muted-foreground">
        <span>{`${previous} → `}</span>
        <span className="font-medium text-foreground">{position}</span>
      </span>
      <span className="sr-only">
        {t("trendFromTo", { previous: `#${previous}`, rank: `#${position}` })}
      </span>
      <DeltaChip
        value={mover.delta}
        period={period}
        className="min-w-8 justify-end text-label"
      />
    </span>
  );
}

function MoverList({
  list,
  movers,
  period,
  empty,
}: {
  list: TrendingList;
  movers: ChartMover[];
  period: string;
  empty: string;
}) {
  const t = useTranslations("workspace.topCharts");
  if (movers.length === 0) {
    return <EmptyState title={t("trendEmptyPeriod", { empty, period })} />;
  }
  return (
    <ul className="flex flex-col">
      {movers.map((mover) => (
        <li key={mover.storeAppId} className={ROW}>
          <span
            aria-hidden
            className="absolute inset-y-1 left-0 rounded-md bg-chart-tint"
            style={{ width: `${barWidth(mover.delta)}%` }}
          />
          <span className="relative">
            <AppIcon src={mover.iconUrl} size={16} />
          </span>
          <span className="relative truncate font-medium" translate="no">
            <bdi>{mover.title}</bdi>
          </span>
          <span className="numeric relative">
            <Place list={list} mover={mover} period={period} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function TrendingLists({ page }: { page: ChartPage }) {
  const translate = useTranslations("workspace.topCharts");
  const copy = chartCopyFor(translate, useLocale());
  const period = compareLabel(page.compare, page.comparison, copy);

  return page.comparison ? (
    <Tabs defaultValue="climbers" className="@container/trending gap-2">
      <TabsList
        aria-label={translate("trendingList")}
        className="mx-2 w-auto self-stretch @xl/trending:self-start"
      >
        {LISTS.map((list) => (
          <TabsTrigger key={list.id} value={list.id} className="px-1.5">
            {"short" in list ? (
              <>
                <span className="@max-sm/trending:sr-only">
                  {translate(list.label)}
                </span>
                <span aria-hidden className="@sm/trending:hidden">
                  {translate(list.short)}
                </span>
              </>
            ) : (
              <span>{translate(list.label)}</span>
            )}
            <span className="numeric font-normal text-muted-foreground">
              {copy.number(page.trending[list.id].length)}
            </span>
          </TabsTrigger>
        ))}
      </TabsList>
      {LISTS.map(({ id, empty }) => (
        <TabsContent key={id} value={id}>
          <MoverList
            list={id}
            movers={page.trending[id]}
            period={period}
            empty={translate(empty)}
          />
        </TabsContent>
      ))}
    </Tabs>
  ) : (
    <EmptyState title={translate("captureMoreDaysToSeeMovement")} />
  );
}

function firstCompared(pages: readonly ChartPage[]): CategoryCollection {
  return (pages.find((page) => page.comparison) ?? pages[0]).chart.collection;
}

export function TrendingPanel({ pages }: { pages: readonly ChartPage[] }) {
  const locale = useLocale();
  const t = useTranslations("workspace.topCharts");
  const [kind, setKind] = useState(() => firstCompared(pages));
  const page =
    pages.find((candidate) => candidate.chart.collection === kind) ?? pages[0];
  const title = page.comparison
    ? t("trendingSince", { day: formatDayMonth(page.comparison.date, locale) })
    : t("trending");

  return (
    <Card className="gap-3">
      <CardHeader className={PANEL_HEADER}>
        <CardTitle asChild>
          <h2>{title}</h2>
        </CardTitle>
        {pages.length > 1 ? (
          <CardAction className={PANEL_ACTION}>
            <Tabs
              value={page.chart.collection}
              onValueChange={(next) => {
                const chosen = pages.find(
                  ({ chart }) => chart.collection === next,
                );
                if (chosen) setKind(chosen.chart.collection);
              }}
            >
              <TabsList aria-label={t("chartKind")}>
                {pages.map(({ chart }) => (
                  <TabsOption key={chart.collection} value={chart.collection}>
                    {t(chart.collection)}
                  </TabsOption>
                ))}
              </TabsList>
            </Tabs>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="px-2">
        <TrendingLists key={page.chart.collection} page={page} />
      </CardContent>
      {page.comparison ? (
        <CardFooter>
          <span>
            {t("trendingLimit", { limit: String(CHART_TRENDING_LIMIT) })}
          </span>
        </CardFooter>
      ) : null}
    </Card>
  );
}
