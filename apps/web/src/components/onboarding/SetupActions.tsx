import { useSetupTranslations } from "@/components/onboarding/setup-translate";
import Link from "next/link";
import { useId } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, RefreshCw } from "lucide-react";
import type { SetupStep } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface SetupActionsProps {
  appId: string;
  current: SetupStep;
  canSkip: boolean;
  ready: boolean;
  failed: boolean;
  completable: boolean;
  canSkipRemaining: boolean;
  saving: boolean;
  hint: string | null;
  onRetry: () => void;
  onPrevious: () => void;
  onSkip: () => void;
  onNext: () => void;
  onComplete: () => void;
  onSkipRemaining: () => void;
}

export function SetupActions(
  props: SetupActionsProps & { className?: string },
) {
  const t = useSetupTranslations();
  const hintId = useId();
  const last = props.current === "countries";
  const first = props.current === "competitors";
  const loadMessage = props.failed
    ? t("countsUnavailable")
    : !props.ready
      ? t("waitForCounts")
      : null;
  const message = props.saving
    ? t("savingSetup")
    : last
      ? (loadMessage ?? props.hint)
      : props.hint;

  return (
    <div
      role="group"
      aria-label={t("wizardActions")}
      className={cn(
        "flex flex-col gap-3 rounded-lg border bg-card p-4",
        props.className,
      )}
    >
      {message || props.failed ? (
        <div
          id={hintId}
          role="status"
          className="flex flex-wrap items-center gap-x-3 gap-y-2 text-caption text-muted-foreground"
        >
          {message ? <span>{message}</span> : null}
          {!last && loadMessage && loadMessage !== message ? (
            <span>{loadMessage}</span>
          ) : null}
          {props.failed ? (
            <Button size="sm" variant="outline" onClick={props.onRetry}>
              <RefreshCw />
              {t("retry")}
            </Button>
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost">
          <Link href={`/apps/${props.appId}`}>{t("laterOverview")}</Link>
        </Button>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {!first ? (
            <Button
              variant="outline"
              aria-disabled={props.saving || undefined}
              onClick={() => {
                if (!props.saving) props.onPrevious();
              }}
            >
              <ArrowLeft />
              {t("previousStep")}
            </Button>
          ) : null}
          {props.canSkip ? (
            <Button
              variant="outline"
              aria-disabled={props.saving || undefined}
              onClick={() => {
                if (!props.saving) props.onSkip();
              }}
            >
              {t("skipStep")}
            </Button>
          ) : null}
          {last && !props.completable && props.canSkipRemaining ? (
            <Button
              aria-disabled={props.saving || undefined}
              aria-describedby={message ? hintId : undefined}
              onClick={() => {
                if (!props.saving) props.onSkipRemaining();
              }}
            >
              {t("skipRemainingFinish")}
            </Button>
          ) : null}
          {last ? (
            <Button
              variant={
                !props.completable && props.canSkipRemaining
                  ? "outline"
                  : "default"
              }
              disabled={!props.completable}
              aria-disabled={props.saving || undefined}
              aria-describedby={message ? hintId : undefined}
              onClick={() => {
                if (props.completable && !props.saving) props.onComplete();
              }}
            >
              <CheckCircle2 />
              {t("finishSetup")}
            </Button>
          ) : (
            <Button
              aria-disabled={props.saving || undefined}
              onClick={() => {
                if (!props.saving) props.onNext();
              }}
            >
              {t("nextStep")}
              <ArrowRight />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
