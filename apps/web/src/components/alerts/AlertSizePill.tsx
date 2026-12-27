import { useTranslations } from "next-intl";
import type { AlertEventItem } from "@asobeast/shared";
import { DeltaChip } from "@/components/ui/delta-chip";
import { cn } from "@/lib/utils";
import { alertEventSize } from "./alert-event-size";

export function AlertSizePill({
  payload,
  className,
}: {
  payload: AlertEventItem["payload"];
  className?: string;
}) {
  const t = useTranslations("workspace.alerts");
  const size = alertEventSize(payload);
  if (size === null) return null;
  return (
    <DeltaChip
      value={size.value}
      polarity={size.polarity}
      period={size.period}
      accessibleLabel={(direction, magnitude) =>
        t(`${size.period}Delta`, { direction, magnitude })
      }
      digits={size.digits}
      form="pill"
      className={cn("min-w-13 justify-center", className)}
    />
  );
}
