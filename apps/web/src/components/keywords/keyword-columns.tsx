"use client";

import { SourceMarks } from "@/components/apptweak/FusedValue";

import type { useTranslations } from "next-intl";
import type { FilterFn } from "@tanstack/react-table";
import { isSpiderTerm } from "@asobeast/shared";
import type {
  KeywordBucket,
  KeywordClass,
  Store,
  TrackedKeywordItem,
} from "@asobeast/shared";
import type { KeywordTableFeatures } from "./keyword-table-features";
import { Checkbox } from "@/components/ui/checkbox";
import { InfoTip } from "@/components/ui/info-tip";
import { SortableHeader } from "@/components/data-table/SortableHeader";
import {
  dayChange,
  dayChangeRank,
  matchesMoveFilter,
  type KeywordMoveFilter,
} from "@/lib/keyword-day-change";
import { tagsIn } from "@/lib/keyword-tags";
import { DayChangeCell } from "./DayChangeCell";
import { attributeColumns } from "./keyword-attribute-columns";
import { SCORE_COMPARABILITY } from "./keyword-csv";
import { keywordZoneFilter } from "./keyword-filters";
import { KeywordRowActions } from "./KeywordRowActions";
import { PlayInstallsTip } from "./PlayInstallsTip";
import type { PositionHistoryContext } from "./PositionHistoryPopover";
import {
  KeywordCell,
  PlayAcquisitionsCell,
  PositionCell,
  TrendCell,
  TrendHeading,
} from "./keyword-cells";
import {
  keywordColumnHelper as columnHelper,
  SORTABLE,
} from "./keyword-column-helper";
import {
  addedColumn,
  competitorsColumn,
  revealColumn,
  topAppsColumn,
  insightsColumn,
  volatilityColumn,
} from "./keyword-fact-columns";
import {
  dayChangeFooter,
  difficultyFooter,
  keywordCountFooter,
  movedFooter,
  opportunityFooter,
  popularityFooter,
  positionFooter,
} from "./KeywordTotalsFooters";
import {
  DEFAULT_TREND_WINDOW,
  trendDelta,
  trendLabel,
  type TrendSeries,
  type TrendState,
  type TrendWindow,
} from "@/lib/trend-window";
import { DerivedScoreCell, ScoreCell } from "./score-cells";
import { scoreValue, shownScore } from "@/lib/keyword-scores";
import {
  difficultyEvidence,
  opportunityEvidence,
  popularityEvidence,
} from "./score-evidence";
import type { Grade, GradeMetric } from "@/lib/grade";
import {
  gradeIn,
  oneOf,
  positionBandIn,
  statusFilter,
  type ActivityStatus,
  type PositionBand,
} from "@/lib/table/facets";
import { nullsLast } from "@/lib/table/sorting";

export interface TrendView {
  window: TrendWindow;
  series: TrendSeries | undefined;
  state?: TrendState;
}

export const SELECT_ALL_KEYWORDS = "Select all keywords";

export const HIDDEN_KEYWORD_COLUMNS = {
  bucket: false,
  status: false,
  type: false,
  zone: false,
};

function gradeFilter(
  metric: GradeMetric,
): FilterFn<KeywordTableFeatures, TrackedKeywordItem> {
  return (row, id, selected: Grade[]) =>
    gradeIn(
      metric,
      shownScore(row.getValue<number | undefined>(id) ?? null),
      selected,
    );
}

export type KeywordTranslations = ReturnType<
  typeof useTranslations<"keywords">
>;

export function keywordColumns({
  appId,
  store,
  homeCountry,
  multiMarket,
  today,
  trend,
  onOpenSerp,
  onOpenIdeas,
  translateKeywords,
}: {
  appId: string;
  store: Store;
  homeCountry: string;
  multiMarket: boolean;
  today: string;
  trend: TrendView;
  translateKeywords: KeywordTranslations;
  onOpenSerp: (keywordId: string) => void;
  onOpenIdeas: (seed: string) => void;
}) {
  return columnHelper.columns([
    ...identityColumns(translateKeywords),
    positionColumn(translateKeywords, today),
    changeColumn(translateKeywords, today),
    deltaColumn(today, trend, { appId, store, homeCountry, multiMarket }),
    ...scoreColumns(translateKeywords),
    insightsColumn(translateKeywords, today, multiMarket),
    ...(store === "GOOGLE_PLAY" ? [acquisitionsColumn(translateKeywords)] : []),
    topAppsColumn(translateKeywords, onOpenSerp),
    ...attributeColumns(translateKeywords),
    volatilityColumn(translateKeywords),
    addedColumn(translateKeywords),
    competitorsColumn(translateKeywords),
    revealColumn(translateKeywords),
    actionsColumn(translateKeywords, { appId, onOpenSerp, onOpenIdeas }),
    ...filterColumns(),
  ]);
}

function identityColumns(translateKeywords: KeywordTranslations) {
  return [
    columnHelper.display({
      id: "select",
      enableHiding: false,
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllRowsSelected()
              ? true
              : table.getFilteredSelectedRowModel().rows.length > 0
                ? "indeterminate"
                : false
          }
          onCheckedChange={(value) => table.toggleAllRowsSelected(!!value)}
          aria-label={SELECT_ALL_KEYWORDS}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={translateKeywords("select3", {
            keyword: row.original.text,
          })}
        />
      ),
    }),
    columnHelper.accessor("text", {
      id: "keyword",
      enableHiding: false,
      sortFn: "text",
      sortDescFirst: false,
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={translateKeywords("importColumnKeyword")}
        />
      ),
      footer: (context) => keywordCountFooter(context, translateKeywords),
      cell: ({ row }) => <KeywordCell keyword={row.original} />,
    }),
  ];
}

function filterColumns() {
  return [
    columnHelper.accessor((row) => row.bucket ?? undefined, {
      id: "bucket",
      enableHiding: false,
      enableSorting: false,
      filterFn: (row, id, selected: KeywordBucket[]) =>
        oneOf(row.getValue<KeywordBucket | undefined>(id), selected),
    }),
    columnHelper.accessor("active", {
      id: "status",
      enableHiding: false,
      enableSorting: false,
      filterFn: (row, _id, status: ActivityStatus) =>
        statusFilter(row.original, status),
    }),
    columnHelper.accessor((row) => row.keywordClass, {
      id: "type",
      enableHiding: false,
      enableSorting: false,
      filterFn: (row, id, selected: KeywordClass[]) =>
        oneOf(row.getValue<KeywordClass | undefined>(id), selected),
    }),
    columnHelper.accessor("keywordId", {
      id: "zone",
      enableHiding: false,
      enableSorting: false,
      filterFn: keywordZoneFilter,
    }),
  ];
}

function positionColumn(translateKeywords: KeywordTranslations, today: string) {
  return columnHelper.accessor((row) => nullsLast(row.latestPosition), {
    id: "position",
    meta: { label: translateKeywords("position"), phone: true },
    ...SORTABLE,
    sortDescFirst: false,
    filterFn: (row, _id, selected: PositionBand[]) =>
      positionBandIn(
        row.original.latestPosition,
        row.original.latestDepth,
        selected,
      ),
    header: ({ column }) => (
      <SortableHeader column={column} label={translateKeywords("position")} />
    ),
    footer: (context) => positionFooter(context, translateKeywords),
    cell: ({ row }) => <PositionCell keyword={row.original} today={today} />,
  });
}

function changeColumn(translateKeywords: KeywordTranslations, today: string) {
  return columnHelper.accessor(
    (row) => nullsLast(dayChangeRank(dayChange(row, today))),
    {
      id: "change",
      meta: { label: translateKeywords("change"), phone: true },
      ...SORTABLE,
      sortDescFirst: true,
      filterFn: (row, _id, filter: KeywordMoveFilter) =>
        matchesMoveFilter(row.original, today, filter),
      header: ({ column }) => (
        <SortableHeader column={column} label={translateKeywords("change")} />
      ),
      footer: ({ table }) => dayChangeFooter({ table }, today),
      cell: ({ row }) => (
        <DayChangeCell
          change={dayChange(row.original, today)}
          muted={!row.original.active}
        />
      ),
    },
  );
}

function deltaColumn(
  today: string,
  { window: trendWindow, series, state = "ready" }: TrendView,
  history: PositionHistoryContext,
) {
  const label = trendLabel(trendWindow);
  const deltaOf = (row: TrackedKeywordItem) =>
    trendDelta(row, trendWindow, series);
  return columnHelper.accessor(
    (row) => {
      const delta = deltaOf(row);
      return delta === null ? undefined : -delta;
    },
    {
      id: "delta7d",
      meta: { label },
      ...SORTABLE,
      sortDescFirst: true,
      header: ({ column }) => (
        <SortableHeader
          column={column}
          aria-label={label}
          label={<TrendHeading trendWindow={trendWindow} />}
        />
      ),
      footer: ({ table }) =>
        movedFooter(
          { table },
          trendWindow === DEFAULT_TREND_WINDOW ? undefined : { deltaOf, state },
        ),
      cell: ({ row }) => (
        <TrendCell
          keyword={row.original}
          today={today}
          history={history}
          trendWindow={trendWindow}
          series={series}
          state={state}
        />
      ),
    },
  );
}

function scoreColumns(translateKeywords: KeywordTranslations) {
  return [
    columnHelper.accessor((row) => nullsLast(row.opportunity), {
      id: "opportunity",
      meta: { label: translateKeywords("opportunity"), numeric: true },
      ...SORTABLE,
      sortDescFirst: true,
      filterFn: gradeFilter("opportunity"),
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={translateKeywords("opportunity")}
        />
      ),
      footer: (context) => opportunityFooter(context, translateKeywords),
      cell: ({ row }) => (
        <DerivedScoreCell {...opportunityEvidence(row.original)} />
      ),
    }),
    columnHelper.accessor((row) => nullsLast(scoreValue(row, "traffic")), {
      id: "traffic",
      meta: { label: translateKeywords("popularity"), numeric: true },
      ...SORTABLE,
      sortDescFirst: true,
      filterFn: gradeFilter("popularity"),
      header: ({ column }) => (
        <span className="inline-flex items-center gap-1">
          <SortableHeader
            column={column}
            label={translateKeywords("popularity")}
          />
          <InfoTip
            label={translateKeywords("aboutPopularity")}
            title={translateKeywords("popularity")}
            summary={`${SCORE_COMPARABILITY}.`}
          />
        </span>
      ),
      footer: (context) => popularityFooter(context, translateKeywords),
      cell: ({ row }) => (
        <div className="space-y-1">
          <ScoreCell {...popularityEvidence(row.original)} />
          <SourceMarks value={row.original.appTweak?.volume} />
        </div>
      ),
    }),
    columnHelper.accessor((row) => nullsLast(scoreValue(row, "difficulty")), {
      id: "difficulty",
      meta: { label: translateKeywords("difficulty"), numeric: true },
      ...SORTABLE,
      sortDescFirst: true,
      filterFn: gradeFilter("difficulty"),
      header: ({ column }) => (
        <SortableHeader
          column={column}
          label={translateKeywords("difficulty")}
        />
      ),
      footer: (context) => difficultyFooter(context, translateKeywords),
      cell: ({ row }) => (
        <div className="space-y-1">
          <ScoreCell {...difficultyEvidence(row.original)} />
          <SourceMarks value={row.original.appTweak?.difficulty} />
        </div>
      ),
    }),
  ];
}

function acquisitionsColumn(translateKeywords: KeywordTranslations) {
  return columnHelper.accessor(
    (row) => nullsLast(row.playAcquisitions?.acquisitions ?? null),
    {
      id: "acquisitions",
      meta: { label: translateKeywords("playInstalls"), numeric: true },
      ...SORTABLE,
      sortDescFirst: true,
      header: ({ column }) => (
        <span className="inline-flex items-center gap-1">
          <SortableHeader
            column={column}
            label={translateKeywords("installs")}
          />
          <PlayInstallsTip />
        </span>
      ),
      cell: ({ row }) => (
        <PlayAcquisitionsCell value={row.original.playAcquisitions ?? null} />
      ),
    },
  );
}

function actionsColumn(
  translateKeywords: KeywordTranslations,
  {
    appId,
    onOpenSerp,
    onOpenIdeas,
  }: {
    appId: string;
    onOpenSerp: (keywordId: string) => void;
    onOpenIdeas: (seed: string) => void;
  },
) {
  return columnHelper.display({
    id: "actions",
    enableHiding: false,
    header: () => (
      <span className="sr-only">{translateKeywords("actions")}</span>
    ),
    cell: ({ row, table }) => (
      <KeywordRowActions
        appId={appId}
        keyword={row.original}
        marketTags={() =>
          tagsIn(table.getCoreRowModel().rows.map((entry) => entry.original))
        }
        onOpenSerp={() => onOpenSerp(row.original.keywordId)}
        onOpenIdeas={isSpiderTerm(row.original.text) ? onOpenIdeas : undefined}
      />
    ),
  });
}
