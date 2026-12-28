"use client";

import { useSetupTranslations } from "@/components/onboarding/setup-translate";

import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { WORKSPACE_GOALS, type WorkspaceGoal } from "@asobeast/shared";
import { useAuth } from "@/components/auth/use-auth";
import {
  failedRead,
  InlineQueryError,
} from "@/components/layout/InlineQueryError";
import { Button } from "@/components/ui/button";
import { workspaceChecklistOptions } from "@/lib/queries";
import { cn } from "@/lib/utils";
const GOAL_KEYS = {
  improve_rankings: ["goalRankings", "goalRankingsDescription"],
  research_idea: ["goalResearch", "goalResearchDescription"],
  use_with_ai: ["goalAi", "goalAiDescription"],
} as const;
import { useChecklistSave } from "./use-checklist-save";

export function GoalPicker({
  as: Heading = "h2",
  hint = true,
}: {
  as?: "h2" | "h3";
  hint?: boolean;
}) {
  const t = useSetupTranslations();
  const { authenticated } = useAuth();
  const read = useQuery({
    ...workspaceChecklistOptions,
    enabled: authenticated,
  });
  const checklist = read.data;
  const { save, pending } = useChecklistSave();
  const [announcement, setAnnouncement] = useState("");
  const headingId = useId();

  if (!checklist) {
    return failedRead(read) ? (
      <InlineQueryError message={t("goalLoadFailed")} read={read} />
    ) : null;
  }

  const choose = (goal: WorkspaceGoal) => {
    if (pending || checklist.goal === goal) return;
    save(
      { goal },
      {
        optimistic: true,
        failure: t("goalSaveFailed"),
        onSaved: () =>
          setAnnouncement(t("goalSet", { goal: t(GOAL_KEYS[goal][0]) })),
      },
    );
  };

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex flex-col gap-1">
        <Heading
          id={headingId}
          className={hint ? "text-heading" : "text-label"}
        >
          {t("goalQuestion")}
        </Heading>
        {hint ? (
          <p className="text-body text-muted-foreground">{t("goalHint")}</p>
        ) : null}
      </div>
      <div
        role="group"
        aria-labelledby={headingId}
        className="flex flex-col gap-1"
      >
        {WORKSPACE_GOALS.map((goal) => {
          const pressed = checklist.goal === goal;
          return (
            <Button
              key={goal}
              variant="ghost"
              aria-pressed={pressed}
              aria-disabled={pending || undefined}
              className={cn(
                "relative h-auto min-w-0 flex-col items-start justify-start gap-1 px-4 py-2 text-left whitespace-normal text-foreground",
                pressed &&
                  "bg-muted before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-foreground",
              )}
              onClick={() => choose(goal)}
            >
              <span className="font-medium">{t(GOAL_KEYS[goal][0])}</span>
              <span className="text-caption font-normal text-muted-foreground">
                {t(GOAL_KEYS[goal][1])}
              </span>
            </Button>
          );
        })}
      </div>
      {pending ? (
        <p className="text-caption text-muted-foreground">{t("goalSaving")}</p>
      ) : null}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </section>
  );
}
