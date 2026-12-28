import { useTranslations } from "next-intl";
import { Meter } from "@/components/ui/meter";
import { cn } from "@/lib/utils";
import { ACTION_IMPACT_CAPTION } from "./action-copy";

export function ActionImpactMeter({
  impact,
  className = "w-24",
  compact = false,
}: {
  impact: number;
  className?: string;
  compact?: boolean;
}) {
  const translate = useTranslations("actions");
  return (
    <div className="flex items-center gap-2">
      <div
        role="meter"
        aria-label={translate("estimatedImpact")}
        aria-valuenow={impact}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={translate("actionImpactMeterImpactOfEstimatedImpact", {
          impact: String(impact),
        })}
        title={ACTION_IMPACT_CAPTION}
        className={className}
      >
        <Meter value={impact} tone="opportunity" />
      </div>
      <span className="numeric text-caption text-muted-foreground">
        {impact}
        <span className="sr-only">{translate("impactOf")}</span>
        <span className={cn(compact && "sr-only")}>
          {" "}
          {translate("actionImpactMeterEstimatedImpact")}
        </span>
      </span>
    </div>
  );
}
