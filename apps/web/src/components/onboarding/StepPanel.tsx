import { useSetupTranslations } from "@/components/onboarding/setup-translate";
import type { ReactNode } from "react";
import type { SetupStep, SetupStepState } from "@asobeast/shared";
import { PANEL_ACTION, PANEL_HEADER } from "@/components/layout/panel-classes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { STEP_TITLE_KEYS } from "./SetupProgress";

const SKIP_REASON = {
  competitors: "skipCompetitors",
  keywords: "skipKeywords",
  countries: "skipCountries",
} as const;

export interface StepProps {
  state: SetupStepState;
  onSkip: (skipped: boolean) => void;
}

export function StepPanel({
  step,
  state,
  description,
  footer,
  onSkip,
  children,
}: StepProps & {
  step: SetupStep;
  description: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  const t = useSetupTranslations();
  return (
    <Card
      id={`setup-${step}`}
      tabIndex={-1}
      className="scroll-mt-20 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <CardHeader className={PANEL_HEADER}>
        <CardTitle asChild>
          <h3>{t(STEP_TITLE_KEYS[step])}</h3>
        </CardTitle>
        <CardAction className={cn(PANEL_ACTION, "flex items-center gap-2")}>
          {state === "done" || state === "skipped" ? (
            <Badge variant="flat">
              {t(state === "done" ? "stateDone" : "stateSkipped")}
            </Badge>
          ) : null}
          {state === "skipped" ? (
            <Button variant="ghost" size="sm" onClick={() => onSkip(false)}>
              {t("undoSkip")}
            </Button>
          ) : null}
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="max-w-[70ch] text-dense text-muted-foreground">
          {state === "skipped" ? t(SKIP_REASON[step]) : description}
        </p>
        {children}
      </CardContent>
      <CardFooter className="flex-wrap justify-between gap-x-3 gap-y-1">
        {footer}
      </CardFooter>
    </Card>
  );
}
