"use client";

import { useTranslations } from "next-intl";
import type { Ref } from "react";
import { CartesianGrid, Scatter, ScatterChart, XAxis, YAxis } from "recharts";
import {
  CHART_HEIGHT,
  CHART_MARGIN,
  GRID_PROPS,
  SCORE_AXIS_PROPS,
} from "@/components/charts/theme";
import { ChartContainer } from "@/components/ui/chart";
import type { KeywordZone, ZoneThresholds } from "@/lib/keyword-zones";
import type { MapPoint } from "./map-points";
import { MapDotShape } from "./MapDot";
import { thresholdLines, zoneAreas } from "./zone-layers";

export function KeywordMapChart({
  points,
  thresholds,
  zone,
  describedBy,
  onZone,
  chartRef,
}: {
  points: readonly MapPoint[];
  thresholds: ZoneThresholds;
  zone: KeywordZone | null;
  describedBy: string;
  onZone: (zone: KeywordZone) => void;
  chartRef?: Ref<HTMLDivElement>;
}) {
  const translate = useTranslations("metadata");
  return (
    <ChartContainer
      ref={chartRef}
      config={{}}
      role="region"
      aria-label={translate("keywordMapChart.keywordOpportunityMap")}
      className={`${CHART_HEIGHT.hero} w-full`}
    >
      <ScatterChart
        accessibilityLayer
        role="group"
        tabIndex={-1}
        aria-label={translate(
          "keywordMapChart.keywordsByDifficultyAndPopularity",
        )}
        aria-describedby={describedBy}
        margin={CHART_MARGIN}
      >
        {zoneAreas({ thresholds, selected: zone, onZone })}
        <CartesianGrid {...GRID_PROPS} />
        <XAxis
          {...SCORE_AXIS_PROPS}
          dataKey="difficulty"
          name="Difficulty"
          height={44}
          label={{
            value: translate("keywordMapChart.difficulty"),
            position: "insideBottom",
            fill: "var(--muted-foreground)",
            fontSize: 11,
          }}
        />
        <YAxis
          {...SCORE_AXIS_PROPS}
          dataKey="popularity"
          name="Popularity"
          width={48}
          label={{
            value: translate("keywordMapChart.popularity"),
            angle: -90,
            position: "insideLeft",
            fill: "var(--muted-foreground)",
            fontSize: 11,
          }}
        />
        {thresholdLines(thresholds, {
          popularity: translate("mapPopularityThreshold", {
            value: String(thresholds.popularity),
          }),
          difficulty: translate("mapDifficultyThreshold", {
            value: String(thresholds.difficulty),
          }),
        })}
        <Scatter data={points} shape={MapDotShape} isAnimationActive={false} />
      </ScatterChart>
    </ChartContainer>
  );
}
