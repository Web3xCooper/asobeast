"use client";

import { formatDayMonth } from "@/lib/format";
import { useAdminText } from "@/lib/admin-text";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import type { AdminSignupDay } from "@asobeast/shared";
import { ChartNotice } from "@/components/charts/ChartStates";
import { MIN_TREND_POINTS } from "@/lib/trend-points";
import {
  CHART_HEIGHT,
  CHART_MARGIN,
  GRID_PROPS,
  seriesColor,
  TIME_AXIS_PROPS,
  VALUE_AXIS_PROPS,
} from "@/components/charts/theme";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

const activeDays = (days: AdminSignupDay[]) =>
  days.filter((day) => day.users > 0).length;

export function SignupsChart({ signups }: { signups: AdminSignupDay[] }) {
  const { t, locale, n } = useAdminText();
  const day = (value: unknown) => formatDayMonth(String(value), locale);
  const chartConfig = {
    users: { label: t("overview.accountsLabel"), color: seriesColor(0) },
  } satisfies ChartConfig;

  if (activeDays(signups) < MIN_TREND_POINTS) {
    return (
      <ChartNotice
        height={CHART_HEIGHT.compact}
        title={t("overview.insufficient")}
      />
    );
  }

  return (
    <ChartContainer
      config={chartConfig}
      className={`${CHART_HEIGHT.compact} w-full`}
      role="region"
      aria-label={t("overview.daily")}
    >
      <BarChart accessibilityLayer data={signups} margin={CHART_MARGIN}>
        <CartesianGrid {...GRID_PROPS} />
        <XAxis {...TIME_AXIS_PROPS} tickFormatter={day} />
        <YAxis {...VALUE_AXIS_PROPS} allowDecimals={false} tickFormatter={n} />
        <ChartTooltip
          content={<ChartTooltipContent labelFormatter={day} formatValue={n} />}
        />
        <Bar
          dataKey="users"
          fill="var(--color-users)"
          radius={[3, 3, 0, 0]}
          isAnimationActive={false}
        />
      </BarChart>
    </ChartContainer>
  );
}
