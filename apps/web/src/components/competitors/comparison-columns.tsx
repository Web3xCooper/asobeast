"use client";

import { FusedValue, SourceMarks } from "@/components/apptweak/FusedValue";
import { useLocale, useTranslations } from "next-intl";
import { createColumnHelper } from "@tanstack/react-table";
import { formatRankPosition } from "@asobeast/shared";
import type { KeywordComparisonRow } from "@asobeast/shared";
import { AppIcon } from "@/components/AppIcon";
import { Badge } from "@/components/ui/badge";
import { formatNumber } from "@/lib/format";
import { positionChipClass } from "@/components/keywords/PositionReadout";
import { GradedNumber } from "@/components/ui/graded";
import { formatCountry } from "@/lib/format";
import { grade } from "@/lib/grade";
import { SortableHeader } from "@/components/data-table/SortableHeader";
import { versusOf, type Versus } from "@/lib/table/facets";
import { nullsLast } from "@/lib/table/sorting";
import { cn } from "@/lib/utils";
import type { DataTableFeatures } from "@/components/data-table/table-features";
import { effectiveChecked, effectivePosition } from "./comparison-checks";
import { headToHead, topTenCount, type HeadToHead } from "./comparison-totals";
import {
  comparisonScore,
  comparisonScoreFusion,
  comparisonScoreValue,
  UNNAMED_COMPETITOR,
  type ComparisonScore,
} from "./comparison-scores";

interface MatrixCompetitor {
  id: string;
  name: string | null;
  iconUrl: string | null;
}

export const HIDDEN_COMPARISON_COLUMNS = { versus: false };

export interface MatrixScope {
  appId: string;
  multiMarket: boolean;
}

const POSITION_SORT = {
  sortFn: "basic",
  sortUndefined: "last",
  sortDescFirst: false,
} as const;

const SCORE_SORT = {
  sortFn: "basic",
  sortUndefined: "last",
  sortDescFirst: true,
} as const;

const columnHelper = createColumnHelper<
  DataTableFeatures,
  KeywordComparisonRow
>();

export function bestPosition(
  row: KeywordComparisonRow,
  competitorIds: readonly string[],
  appId?: string,
): number | null {
  const values = [
    appId ? effectivePosition(row, appId, row.you) : row.you,
    ...competitorIds.map((cid) =>
      effectivePosition(row, cid, row.positions[cid] ?? null),
    ),
  ];
  const found = values.filter((value): value is number => value !== null);
  return found.length > 0 ? Math.min(...found) : null;
}

const POSITION_SLOT = "inline-flex h-6 min-w-9 items-center justify-center";
const BEST_POSITION = "underline decoration-2 underline-offset-4";

export function PositionCell({
  value,
  best,
  checked = true,
}: {
  value: number | null;
  best: boolean;
  checked?: boolean;
}) {
  const translate = useTranslations("storeAnalysis.competitors");
  const graded = grade("position", value);
  if (!checked) {
    return (
      <span
        title={translate("notCheckedYet")}
        className={cn(POSITION_SLOT, "text-muted-foreground")}
      >
        <span aria-hidden>—</span>
        <span className="sr-only">{translate("notCheckedYet")}</span>
      </span>
    );
  }
  if (graded === null) {
    return (
      <span
        title={translate("notRanking")}
        className={cn(POSITION_SLOT, "numeric text-muted-foreground")}
      >
        <span aria-hidden>{formatRankPosition(value)}</span>
        <span className="sr-only">{translate("notRanking")}</span>
      </span>
    );
  }
  return (
    <GradedNumber
      value={formatRankPosition(value)}
      grade={graded}
      label={translate("matrixPosition")}
      marker={false}
      className={cn(positionChipClass(graded), best && BEST_POSITION)}
    />
  );
}

const SCORE_LABEL: Record<ComparisonScore, string> = {
  traffic: "Popularity",
  difficulty: "Difficulty",
};

function ScoreCell({
  row,
  score,
}: {
  row: KeywordComparisonRow;
  score: ComparisonScore;
}) {
  const { label, grade: graded } = comparisonScore(row, score);
  return (
    <div>
      <GradedNumber
        value={label}
        grade={graded}
        label={SCORE_LABEL[score]}
        aligned
      />
      <SourceMarks value={comparisonScoreFusion(row, score)} />
    </div>
  );
}

const SCORES: readonly ComparisonScore[] = ["traffic", "difficulty"];

const SCORE_ABBR: Record<ComparisonScore, string> = {
  traffic: "P",
  difficulty: "D",
};

function KeywordCell({
  row,
  scores,
  market,
  onOpenBreakdown,
}: {
  row: KeywordComparisonRow;
  scores: readonly ComparisonScore[];
  market: string | null;
  onOpenBreakdown: (keywordId: string, opener: HTMLElement) => void;
}) {
  const translateCopy = useTranslations("storeAnalysis.comparisonColumnsCopy");
  return (
    <div className="flex flex-col gap-0.5">
      <span className="inline-flex items-center gap-2 font-medium">
        <button
          type="button"
          title={row.text}
          aria-label={translateCopy("whyAppsRank", { keyword: row.text })}
          data-breakdown-keyword={row.keywordId}
          onClick={(event) =>
            onOpenBreakdown(row.keywordId, event.currentTarget)
          }
          className="max-w-32 truncate rounded-sm text-left font-medium underline decoration-muted-foreground decoration-dotted underline-offset-4 hover:decoration-foreground md:max-w-64"
        >
          {row.text}
        </button>
        {row.gap ? <Badge variant="flat">{translateCopy("gap")}</Badge> : null}
      </span>
      {market !== null || scores.length > 0 ? (
        <span className="flex items-center gap-2 text-caption text-muted-foreground">
          {market === null ? null : <MarketCell country={market} />}
          {scores.map((score) => (
            <span key={score}>
              <abbr aria-hidden title={SCORE_LABEL[score]}>
                {SCORE_ABBR[score]}
              </abbr>{" "}
              <ScoreCell row={row} score={score} />
            </span>
          ))}
        </span>
      ) : null}
    </div>
  );
}

function MarketCell({ country }: { country: string }) {
  const name = formatCountry(country);
  return (
    <span title={name} className="text-label text-faint-foreground">
      <span aria-hidden>{country.toUpperCase()}</span>
      <span className="sr-only">{name}</span>
    </span>
  );
}

const INLINE_HEADING_LIMIT = 3;

function CompetitorHeading({
  competitor,
  stacked,
}: {
  competitor: MatrixCompetitor;
  stacked: boolean;
}) {
  return (
    <span
      className={cn(
        "flex justify-end gap-x-2 gap-y-1",
        stacked ? "flex-col items-end md:w-20" : "items-center",
      )}
    >
      <span aria-hidden className="size-6 shrink-0">
        <AppIcon src={competitor.iconUrl} size={24} />
      </span>
      <span className="sr-only md:not-sr-only">
        <bdi
          className={cn(
            "block text-right",
            stacked
              ? "line-clamp-2 break-words whitespace-normal"
              : "max-w-40 truncate",
          )}
        >
          {competitor.name ?? UNNAMED_COMPETITOR}
        </bdi>
      </span>
    </span>
  );
}

const TOTAL_FIGURE = "font-medium text-foreground";

const shownRows = (
  rows: readonly { original: KeywordComparisonRow }[],
): KeywordComparisonRow[] => rows.map((row) => row.original);

function TopTenTotal({ count }: { count: number }) {
  const t = useTranslations("storeAnalysis.competitors");
  const locale = useLocale();
  return (
    <span className="whitespace-nowrap">
      {t.rich("matrixTopTen", {
        count: formatNumber(count, locale),
        figure: (text) => <span className={TOTAL_FIGURE}>{text}</span>,
      })}
    </span>
  );
}

function HeadToHeadTotal({ totals }: { totals: HeadToHead }) {
  const t = useTranslations("storeAnalysis.competitors");
  const locale = useLocale();
  const values = {
    lead: formatNumber(totals.lead, locale),
    trail: formatNumber(totals.trail, locale),
  };
  return (
    <span>
      <span
        aria-hidden
        className="flex flex-wrap justify-end gap-x-1 whitespace-nowrap"
      >
        {t.rich("matrixTotalsVisual", {
          ...values,
          figure: (text) => <span className={TOTAL_FIGURE}>{text}</span>,
          leadGroup: (text) => <span>{text}</span>,
          trailGroup: (text) => <span>{text}</span>,
        })}
      </span>
      <span className="sr-only">{t("matrixTotals", values)}</span>
    </span>
  );
}

function KeywordTotal({ count }: { count: number }) {
  const t = useTranslations("storeAnalysis.competitors");
  const locale = useLocale();
  return (
    <span>
      {t("matrixKeywordCount", { count, value: formatNumber(count, locale) })}
    </span>
  );
}

export function comparisonColumns(
  competitors: readonly MatrixCompetitor[],
  onOpenBreakdown: (keywordId: string, opener: HTMLElement) => void,
  scope: MatrixScope,
  t: ReturnType<typeof useTranslations<"storeAnalysis.competitors">>,
) {
  const competitorIds = competitors.map((competitor) => competitor.id);
  const isBest = (row: KeywordComparisonRow, value: number | null) =>
    value !== null && value === bestPosition(row, competitorIds, scope.appId);

  return columnHelper.columns([
    columnHelper.accessor("country", {
      id: "market",
      sortFn: "text",
      sortDescFirst: false,
      meta: { label: t("matrixMarket") },
      header: ({ column }) => (
        <SortableHeader column={column} label={t("matrixMarket")} />
      ),
      cell: ({ row }) => <MarketCell country={row.original.country} />,
      filterFn: (row, id, country: string) =>
        row.getValue<string>(id) === country,
    }),
    columnHelper.accessor("text", {
      id: "keyword",
      sortFn: "text",
      sortDescFirst: false,
      enableHiding: false,
      header: ({ column }) => (
        <SortableHeader column={column} label={t("matrixKeyword")} />
      ),
      footer: ({ table }) => (
        <KeywordTotal count={table.getRowModel().rows.length} />
      ),
      cell: ({ row, table }) => (
        <KeywordCell
          row={row.original}
          onOpenBreakdown={onOpenBreakdown}
          market={
            scope.multiMarket && !table.getColumn("market")?.getIsVisible()
              ? row.original.country
              : null
          }
          scores={SCORES.filter(
            (score) => !table.getColumn(score)?.getIsVisible(),
          )}
        />
      ),
    }),
    columnHelper.accessor(
      (row) => nullsLast(comparisonScoreValue(row, "traffic")),
      {
        id: "traffic",
        ...SCORE_SORT,
        meta: { label: t("matrixPopularity"), numeric: true },
        header: ({ column }) => (
          <SortableHeader column={column} label={t("matrixPopularity")} />
        ),
        cell: ({ row }) => <ScoreCell row={row.original} score="traffic" />,
      },
    ),
    columnHelper.accessor(
      (row) => nullsLast(comparisonScoreValue(row, "difficulty")),
      {
        id: "difficulty",
        ...SCORE_SORT,
        meta: { label: t("matrixDifficulty"), numeric: true },
        header: ({ column }) => (
          <SortableHeader column={column} label={t("matrixDifficulty")} />
        ),
        cell: ({ row }) => <ScoreCell row={row.original} score="difficulty" />,
      },
    ),
    columnHelper.accessor(
      (row) => nullsLast(effectivePosition(row, scope.appId, row.you)),
      {
        id: "you",
        ...POSITION_SORT,
        enableHiding: false,
        meta: { numeric: true },
        header: ({ column }) => (
          <SortableHeader column={column} label={t("matrixYou")} />
        ),
        footer: ({ table }) => (
          <TopTenTotal
            count={topTenCount(
              shownRows(table.getRowModel().rows),
              scope.appId,
            )}
          />
        ),
        cell: ({ row }) => {
          const external = row.original.appTweak?.ranks[scope.appId];
          const value = effectivePosition(
            row.original,
            scope.appId,
            row.original.you,
          );
          return external?.appTweakSnapshotId || external?.nativeMissing ? (
            <FusedValue value={external} />
          ) : (
            <PositionCell
              value={value}
              best={isBest(row.original, value)}
              checked={effectiveChecked(row.original, scope.appId)}
            />
          );
        },
      },
    ),
    ...competitors.map((competitor) =>
      columnHelper.accessor(
        (row) =>
          nullsLast(
            effectivePosition(
              row,
              competitor.id,
              row.positions[competitor.id] ?? null,
            ),
          ),
        {
          id: `c:${competitor.id}`,
          ...POSITION_SORT,
          enableHiding: false,
          meta: { numeric: true },
          footer: ({ table }) => (
            <HeadToHeadTotal
              totals={headToHead(
                shownRows(table.getRowModel().rows),
                scope.appId,
                competitor.id,
              )}
            />
          ),
          header: ({ column }) => (
            <SortableHeader
              column={column}
              title={competitor.name ?? UNNAMED_COMPETITOR}
              label={
                <CompetitorHeading
                  competitor={competitor}
                  stacked={competitors.length > INLINE_HEADING_LIMIT}
                />
              }
            />
          ),
          cell: ({ row }) => {
            const external = row.original.appTweak?.ranks[competitor.id];
            if (external?.appTweakSnapshotId || external?.nativeMissing)
              return <FusedValue value={external} />;
            const value = effectivePosition(
              row.original,
              competitor.id,
              row.original.positions[competitor.id] ?? null,
            );
            return (
              <PositionCell
                value={value}
                best={isBest(row.original, value)}
                checked={effectiveChecked(row.original, competitor.id)}
              />
            );
          },
        },
      ),
    ),
    columnHelper.accessor(
      (row) =>
        versusOf(
          effectivePosition(row, scope.appId, row.you),
          competitorIds.map((cid) =>
            effectivePosition(row, cid, row.positions[cid] ?? null),
          ),
        ) ?? undefined,
      {
        id: "versus",
        enableHiding: false,
        enableSorting: false,
        filterFn: (row, id, versus: Versus) =>
          row.getValue<Versus | undefined>(id) === versus,
      },
    ),
  ]);
}
