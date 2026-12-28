import { useTranslations } from "next-intl";
import { DeltaChip } from "@/components/ui/delta-chip";
import { movementText, type Moved } from "./movement-text";

function Shown({
  entry,
  period,
  compact,
  labels,
}: {
  entry: Moved;
  period: string;
  compact: boolean;
  labels?: MovementLabels;
}) {
  const workspaceText = useTranslations("workspace");
  if (entry.movement === "new") {
    return (
      <span className="font-medium text-signal-up">
        {labels?.newEntry ?? workspaceText("alerts.new")}
      </span>
    );
  }
  if (entry.movement === "none" || entry.movement === "same") {
    return <span className="text-muted-foreground">—</span>;
  }
  return (
    <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
      <DeltaChip value={entry.delta} period={period} />
      {compact ? null : (
        <span className="text-caption text-muted-foreground">
          {labels?.previous ??
            workspaceText("topCharts.movementFrom", {
              rank: `#${entry.previous}`,
            })}
        </span>
      )}
    </span>
  );
}

interface MovementLabels {
  newEntry: string;
  previous: string;
  description: string;
}

export function MovementCell({
  entry,
  period,
  noneText,
  compact = false,
  labels,
}: {
  entry: Moved;
  period: string;
  noneText?: string;
  compact?: boolean;
  labels?: MovementLabels;
}) {
  return (
    <>
      <span aria-hidden>
        <Shown
          entry={entry}
          period={period}
          compact={compact}
          labels={labels}
        />
      </span>
      <span className="sr-only">
        {labels?.description ?? movementText(entry, noneText)}
      </span>
    </>
  );
}
