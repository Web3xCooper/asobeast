"use client";

import { useTranslations } from "next-intl";
import type { Ref } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import {
  addUtcDays,
  formatCheckedPosition,
  type AppTweakRankPoint,
  RANK_DEPTH,
  type ChangeField,
} from "@asobeast/shared";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { SeriesTooltip } from "@/components/charts/SeriesTooltip";
import { SeriesFade, useFadeId } from "@/components/charts/SeriesFade";
import {
  markerLineProps,
  RANK_TICKS,
  rankTierAreas,
} from "@/components/charts/rank-layers";
import {
  CHANGE_MARKER_PROPS,
  CHART_HEIGHT,
  CHART_MARGIN,
  GRID_PROPS,
  LINE_PROPS,
  RANK_AXIS_PROPS,
  seriesColor,
  TIME_AXIS_PROPS,
} from "@/components/charts/theme";
import {
  lastCheckedIndex,
  loneKey,
  NOT_CHECKED,
  notFoundKey,
  type RankingChartData,
} from "@/components/charts/pivot";
import { dailyRunNote } from "@/components/charts/daily-runs";
import { changedFieldsLabel } from "@/lib/change-labels";
import { formatDayMonth } from "@/lib/format";
import { changeSincePrevious, movementLine } from "./position-history";

const EXTERNAL_KEY = "apptweakRank";
const EXTERNAL_COLOR = seriesColor(1);

function rowsWithExternalRanks(
  data: RankingChartData,
  external: readonly AppTweakRankPoint[],
) {
  if (!external.length) return data.rows;
  const byDay = new Map(data.rows.map((row) => [String(row.date), row]));
  const ranks = new Map(
    external.map((point) => [point.date, point.appTweakValue]),
  );
  const days = [...new Set([...byDay.keys(), ...ranks.keys()])].sort();
  const rows = [];
  for (
    let day = days[0];
    day <= days[days.length - 1];
    day = addUtcDays(day, 1)
  ) {
    const value = ranks.get(day);
    rows.push({
      date: day,
      ...byDay.get(day),
      [EXTERNAL_KEY]: value?.state === "ranked" ? value.position : null,
    });
  }
  return rows;
}

function HistoryTooltip({
  active,
  label,
  data,
  external,
  changes,
  missedDays,
  partialDays,
}: {
  active?: boolean;
  label?: string | number;
  data: RankingChartData;
  external: readonly AppTweakRankPoint[];
  changes: Map<string, ChangeField[]>;
  missedDays: ReadonlySet<string>;
  partialDays: ReadonlySet<string>;
}) {
  const t = useTranslations("apptweak");
  if (!active || label === undefined) return null;
  const day = String(label);
  const index = data.rows.findIndex((row) => row.date === day);
  const keywordId = data.keywordIds[0] ?? "";
  const candidate = external.find((point) => point.date === day)?.appTweakValue;
  if (index < 0 && !candidate) return null;

  const value = data.rows[index]?.[keywordId];
  const depth = data.depths[index]?.[keywordId] ?? null;
  const resultCount = data.resultCounts[index]?.[keywordId] ?? null;
  const movement = changeSincePrevious(data, index);
  const changed = changes.get(day);

  return (
    <SeriesTooltip
      title={formatDayMonth(day)}
      items={[
        ...(index < 0
          ? []
          : [
              {
                key: keywordId,
                index: 0,
                color: data.config[keywordId]?.color,
                label: t("native"),
                value:
                  formatCheckedPosition(
                    typeof value === "number" ? value : null,
                    depth,
                    resultCount,
                  ) ?? NOT_CHECKED,
                sortBy: 0,
              },
            ]),
        ...(candidate
          ? [
              {
                key: EXTERNAL_KEY,
                index: 1,
                color: EXTERNAL_COLOR,
                label: t("name"),
                value: String(
                  candidate.state === "ranked"
                    ? candidate.position
                    : t(candidate.state),
                ),
                sortBy: 1,
              },
            ]
          : []),
      ]}
      footer={
        <HistoryNotes
          lines={[
            movement ? movementLine(movement.places, movement.day) : null,
            changed ? `${changedFieldsLabel(changed)} changed` : null,
            dailyRunNote(day, missedDays, partialDays),
          ]}
        />
      }
    />
  );
}

function HistoryNotes({ lines }: { lines: (string | null)[] }) {
  const shown = lines.filter((line): line is string => line !== null);
  if (shown.length === 0) return null;
  return (
    <div className="grid gap-0.5 text-muted-foreground">
      {shown.map((line) => (
        <span key={line}>{line}</span>
      ))}
    </div>
  );
}

export function PositionHistoryChart({
  data,
  external,
  line,
  best,
  changes,
  missedDays,
  partialDays,
  label,
  busy,
  chartRef,
}: {
  data: RankingChartData;
  external: readonly AppTweakRankPoint[];
  line: boolean;
  best: number | null;
  changes: Map<string, ChangeField[]>;
  missedDays: ReadonlySet<string>;
  partialDays: ReadonlySet<string>;
  label: string;
  busy: boolean;
  chartRef?: Ref<HTMLDivElement>;
}) {
  const translateKeywords = useTranslations("keywords");
  const t = useTranslations("apptweak");
  const fadeId = useFadeId();
  const rows = rowsWithExternalRanks(data, external);
  const externalRanks = external.flatMap((point) =>
    point.appTweakValue?.state === "ranked"
      ? [point.appTweakValue.position]
      : [],
  );
  const maxRank = Math.max(RANK_DEPTH, ...externalRanks);
  const keywordId = data.keywordIds[0] ?? "";
  const color = `var(--color-${keywordId})`;
  const latest = data.rows[lastCheckedIndex(data)];
  const latestPosition = latest?.[keywordId];
  const ranked = data.rows.some((row) => typeof row[keywordId] === "number");

  return (
    <>
      {externalRanks.length ? (
        <p className="text-caption text-muted-foreground">
          <span>{t("historySources")}</span>
        </p>
      ) : null}
      <ChartContainer
        ref={chartRef}
        config={data.config}
        className={`${CHART_HEIGHT.compact} w-full`}
        role="region"
        aria-label={label}
        aria-busy={busy || undefined}
      >
        <ComposedChart accessibilityLayer data={rows} margin={CHART_MARGIN}>
          <SeriesFade id={fadeId} color={color} />
          {rankTierAreas()}
          <CartesianGrid {...GRID_PROPS} />
          <XAxis {...TIME_AXIS_PROPS} />
          <YAxis
            {...RANK_AXIS_PROPS}
            domain={[1, maxRank]}
            ticks={maxRank > RANK_DEPTH ? [...RANK_TICKS, maxRank] : RANK_TICKS}
          />
          {[...changes.keys()].map((day) => (
            <ReferenceLine key={day} x={day} {...CHANGE_MARKER_PROPS} />
          ))}
          {best !== null && ranked ? (
            <ReferenceLine
              y={best}
              stroke="var(--muted-foreground)"
              strokeDasharray="4 3"
              label={{
                value: translateKeywords("best", { position: String(best) }),
                position: "insideBottomLeft",
                fill: "var(--muted-foreground)",
                fontSize: 10,
              }}
            />
          ) : null}
          <ChartTooltip
            filterNull={false}
            content={
              <HistoryTooltip
                data={data}
                external={external}
                changes={changes}
                missedDays={missedDays}
                partialDays={partialDays}
              />
            }
          />
          {line ? (
            <Area
              dataKey={keywordId}
              type={LINE_PROPS.type}
              baseValue={RANK_DEPTH}
              fill={`url(#${fadeId})`}
              stroke="none"
              connectNulls={false}
              activeDot={false}
              legendType="none"
            />
          ) : null}
          {line ? (
            <Line
              {...LINE_PROPS}
              dataKey={keywordId}
              stroke={color}
              connectNulls={false}
            />
          ) : (
            <Line {...markerLineProps(keywordId, keywordId, color)} />
          )}
          <Line
            {...markerLineProps(
              notFoundKey(keywordId),
              keywordId,
              "var(--background)",
            )}
          />
          {line ? (
            <Line {...markerLineProps(loneKey(keywordId), keywordId, color)} />
          ) : null}
          {externalRanks.length ? (
            <Line
              {...LINE_PROPS}
              dataKey={EXTERNAL_KEY}
              stroke={EXTERNAL_COLOR}
              strokeDasharray="4 3"
              dot={{ r: 3 }}
              connectNulls={false}
            />
          ) : null}
          {typeof latestPosition === "number" ? (
            <ReferenceDot
              x={String(latest?.date)}
              y={latestPosition}
              r={5}
              fill={color}
              stroke="var(--background)"
              strokeWidth={2}
            />
          ) : null}
        </ComposedChart>
      </ChartContainer>
    </>
  );
}
