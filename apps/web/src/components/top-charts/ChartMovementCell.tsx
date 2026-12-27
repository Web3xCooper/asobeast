import { useLocale, useTranslations } from "next-intl";
import { MovementCell } from "@/components/movement/MovementCell";
import type { Moved } from "@/components/movement/movement-text";
import { chartCopyFor } from "./chart-copy";

export function ChartMovementCell({
  entry,
  period,
  compact,
}: {
  entry: Moved;
  period: string;
  compact?: boolean;
}) {
  const { t, number } = chartCopyFor(
    useTranslations("workspace.topCharts"),
    useLocale(),
  );
  const rank = entry.previous === null ? "—" : `#${number(entry.previous)}`;
  const delta = number(Math.abs(entry.delta ?? 0));
  const description =
    entry.movement === "up"
      ? t("movementUp", { rank, delta })
      : entry.movement === "down"
        ? t("movementDown", { rank, delta })
        : entry.movement === "same"
          ? t("movementSame")
          : entry.movement === "new"
            ? t("movementNew")
            : t("movementNone");
  return (
    <MovementCell
      entry={entry}
      period={period}
      compact={compact}
      labels={{
        description,
        newEntry: t("newEntries"),
        previous: t("movementFrom", { rank }),
      }}
    />
  );
}
