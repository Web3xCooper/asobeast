"use client";

import { useSetupTranslations } from "@/components/onboarding/setup-translate";

import type { Ref } from "react";
import { Check, Minus } from "lucide-react";
import {
  SETUP_STEPS,
  type SetupStep,
  type SetupStepState,
} from "@asobeast/shared";
import { cn } from "@/lib/utils";

const NAV_LABELS = {
  competitors: "navCompetitors",
  keywords: "navKeywords",
  countries: "navCountries",
} as const;

export const STEP_TITLE_KEYS = {
  competitors: "titleCompetitors",
  keywords: "titleKeywords",
  countries: "titleCountries",
} as const;

export function stepStatusKey(
  step: SetupStep,
  state: SetupStepState,
  current: boolean,
  hasMarkets = true,
) {
  if (state === "done") return "stateDone";
  if (state === "skipped") return "stateSkipped";
  if (current) return "stateCurrent";
  if (state === "loading") return "stateLoading";
  if (step === "countries" && hasMarkets) return "stateDefaultCountry";
  return "stateOpen";
}

export function SetupProgress({
  name,
  headingRef,
}: {
  name: string | null;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const t = useSetupTranslations();
  return (
    <div className="flex flex-col gap-1">
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="rounded-sm text-title text-balance wrap-anywhere outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {name ? t("wizardTitle", { name }) : t("wizardTitleUnnamed")}
      </h2>
      <p className="text-dense text-muted-foreground">{t("wizardIntro")}</p>
    </div>
  );
}

export function SetupStepNav({
  states,
  current,
  hasMarkets,
  onSelect,
}: {
  states: Record<SetupStep, SetupStepState>;
  current: SetupStep;
  hasMarkets: boolean;
  onSelect: (step: SetupStep) => void;
}) {
  const t = useSetupTranslations();
  return (
    <nav aria-label={t("setupSteps")}>
      <ol className="grid grid-cols-3 gap-2">
        {SETUP_STEPS.map((step, index) => {
          const active = current === step;
          const state = states[step];
          return (
            <li key={step} className="min-w-0">
              <button
                type="button"
                aria-current={active ? "step" : undefined}
                aria-controls={`setup-${step}`}
                onClick={() => onSelect(step)}
                className={cn(
                  "flex h-full w-full min-w-0 flex-col items-start gap-1 rounded-lg border bg-card px-2 py-2 text-start outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:items-center sm:gap-3 sm:px-3",
                  active &&
                    "border-brand-mark bg-brand-subtle hover:bg-brand-subtle",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "numeric hidden size-7 shrink-0 items-center justify-center rounded-full border text-label sm:flex",
                    active
                      ? "border-brand-mark text-brand-text"
                      : "text-muted-foreground",
                  )}
                >
                  {state === "done" ? (
                    <Check className="size-4" />
                  ) : state === "skipped" ? (
                    <Minus className="size-4" />
                  ) : (
                    <span>{index + 1}</span>
                  )}
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span
                    className={cn(
                      "text-dense font-medium wrap-anywhere",
                      active ? "text-brand-text" : "text-foreground",
                    )}
                  >
                    {t(NAV_LABELS[step])}
                  </span>
                  <span className="text-caption text-muted-foreground">
                    {t(stepStatusKey(step, state, active, hasMarkets))}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
