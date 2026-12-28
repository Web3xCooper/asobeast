"use client";

import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";
import { InlineQueryError } from "@/components/layout/InlineQueryError";
import { Button } from "@/components/ui/button";
import { TargetSlotList } from "./TargetSlotList";
import type { TargetEdits } from "./use-target-edits";

export const ROLE_SLOTS = [0, 1, 2] as const;
export const MORE_SLOTS = [3, 4, 5, 6, 7, 8, 9] as const;

export function TargetsBody({
  targets,
  showMore,
  onToggleMore,
  onMoved,
}: {
  targets: TargetEdits;
  showMore: boolean;
  onToggleMore: () => void;
  onMoved: (sentence: string, to: number) => void;
}) {
  const t = useTranslations("metadata");
  const result = targets.read.data;
  if (!result && targets.read.isError) {
    return (
      <InlineQueryError message={t("targetLoadError")} read={targets.read} />
    );
  }
  if (!result) {
    return (
      <p className="text-dense text-muted-foreground">
        {t("targetsBody.readingTheTargetKeywords")}
      </p>
    );
  }
  return (
    <>
      <TargetSlotList
        label={t("targetTitleSubtitle")}
        indexes={ROLE_SLOTS}
        slots={targets.slots}
        result={result}
        onEdit={targets.edit}
        onMoved={onMoved}
      />
      <Button
        variant="ghost"
        size="sm"
        aria-expanded={showMore}
        className="-ml-2 w-fit"
        onClick={onToggleMore}
      >
        <ChevronRight
          aria-hidden
          className="transition-transform duration-150 ease-out data-[open=true]:rotate-90"
          data-open={showMore}
        />
        <span>
          {showMore
            ? t("targetsBody.showFewerSlots")
            : t("targetsBody.showMoreSlots")}
        </span>
      </Button>
      {showMore ? (
        <TargetSlotList
          label={t("targetMoreKeywords")}
          indexes={MORE_SLOTS}
          slots={targets.slots}
          result={result}
          onEdit={targets.edit}
          onMoved={onMoved}
        />
      ) : null}
    </>
  );
}
