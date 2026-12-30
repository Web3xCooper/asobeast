"use client";

import { useTranslations } from "next-intl";
import { ACTION_RULES } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { GenerateNowButton } from "./GenerateNowButton";
import { NumberedSteps } from "./NumberedSteps";
import { PhraseText } from "@/components/layout/LocalTime";
import { momentPart } from "@/lib/moment-phrase";

const HOW_THE_QUEUE_IS_MADE = [
  `After each daily run, ${ACTION_RULES.length} fixed rules read your rankings, listing, reviews and store funnel.`,
  "Each finding becomes an action with its evidence, an impact figure and the steps to take.",
  "Mark it done and ASO Sage confirms the fix when the rule stops firing.",
];

export function ActionEmptyState({
  generatedAt,
  filtered,
  onClearFilters,
}: {
  generatedAt: string | null;
  filtered: boolean;
  onClearFilters: () => void;
}) {
  const translate = useTranslations("actions");
  if (generatedAt === null) {
    return (
      <EmptyState
        className="py-8"
        title={translate("noActionsGeneratedYet")}
        action={
          <>
            <NumberedSteps
              steps={HOW_THE_QUEUE_IS_MADE}
              className="mx-auto max-w-[46ch] gap-3 text-left text-muted-foreground"
            />
            <GenerateNowButton generatedAt={generatedAt} />
          </>
        }
      />
    );
  }
  if (filtered) {
    return (
      <EmptyState
        className="py-8"
        title={translate("noActionsMatchTheseFilters")}
        action={
          <Button variant="outline" onClick={onClearFilters}>
            {translate("clearFilters")}
          </Button>
        }
      />
    );
  }

  return (
    <EmptyState
      className="py-8"
      title={translate("nothingToDoRightNow")}
      body={
        <PhraseText
          phrase={[
            translate("actionEmptyStateLastGenerated"),
            momentPart(generatedAt),
            ".",
          ]}
        />
      }
      action={<GenerateNowButton generatedAt={generatedAt} />}
    />
  );
}
