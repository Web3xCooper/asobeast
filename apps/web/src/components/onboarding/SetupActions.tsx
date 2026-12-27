import { useTranslations } from "next-intl";
import { CheckCircle2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface SetupActionsProps {
  ready: boolean;
  failed: boolean;
  completable: boolean;
  hint: string | null;
  onRetry: () => void;
  onDismiss: () => void;
  onComplete: () => void;
}

export function SetupActions({
  className,
  onRetry,
  onDismiss,
  onComplete,
  completable,
  ...status
}: SetupActionsProps & { className?: string }) {
  const translate = useTranslations("setup");
  const text = status.failed
    ? translate("countsUnavailable")
    : !status.ready
      ? translate("waitForCounts")
      : null;
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 @4xl/setup:flex-col @4xl/setup:flex-nowrap @4xl/setup:items-stretch",
        className,
      )}
    >
      <Button
        variant="ghost"
        className="@4xl/setup:order-last"
        onClick={onDismiss}
      >
        {translate("dismissSetup")}
      </Button>
      <Button disabled={!completable} onClick={onComplete}>
        <CheckCircle2 />
        {translate("completeSetup")}
      </Button>
      {text ? (
        <div
          role="status"
          className="flex basis-full flex-wrap items-center justify-end gap-x-3 gap-y-2 text-caption text-muted-foreground @4xl/setup:basis-auto @4xl/setup:justify-start"
        >
          <span>{text}</span>
          {status.failed ? (
            <Button size="sm" variant="outline" onClick={onRetry}>
              <RefreshCw />
              {translate("retry")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
