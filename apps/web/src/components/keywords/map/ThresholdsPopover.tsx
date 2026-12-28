"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  parseThresholdInput,
  ZONE_THRESHOLD_MAX,
  ZONE_THRESHOLD_MIN,
  type ZoneThresholds,
} from "@/lib/keyword-zones";
import { useZoneThresholds } from "../use-zone-thresholds";

const INVALID_THRESHOLD = `Enter a whole number from ${ZONE_THRESHOLD_MIN} to ${ZONE_THRESHOLD_MAX}`;

function ThresholdField({
  label,
  value,
  onValid,
}: {
  label: string;
  value: number;
  onValid: (next: number) => void;
}) {
  const id = useId();
  const errorId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && parseThresholdInput(draft) === null;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={ZONE_THRESHOLD_MIN}
        max={ZONE_THRESHOLD_MAX}
        step={1}
        value={draft ?? String(value)}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorId : undefined}
        onChange={(event) => {
          setDraft(event.target.value);
          const next = parseThresholdInput(event.target.value);
          if (next !== null) onValid(next);
        }}
        onBlur={() => setDraft(null)}
      />
      <div className="min-h-lh text-caption">
        {invalid ? (
          <p id={errorId} role="alert" className="text-destructive">
            {INVALID_THRESHOLD}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function ThresholdsPopover() {
  const translate = useTranslations("metadata");
  const titleId = useId();
  const { thresholds, setThresholds, resetThresholds, isDefault } =
    useZoneThresholds();
  const update = (field: keyof ZoneThresholds) => (next: number) =>
    setThresholds({ ...thresholds, [field]: next });
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="print:hidden">
          <SlidersHorizontal aria-hidden />
          <span>{translate("thresholdsPopover.thresholds")}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-labelledby={titleId}
        align="end"
        collisionPadding={16}
        className="flex w-80 max-w-(--radix-popover-content-available-width) flex-col gap-3 text-body"
      >
        <div className="flex items-start justify-between gap-3">
          <PopoverHeader>
            <PopoverTitle id={titleId}>
              {translate("thresholdsPopover.zoneThresholds")}
            </PopoverTitle>
            <PopoverDescription>
              {translate("thresholdsPopover.theTwoNumbersThatCut")}
            </PopoverDescription>
          </PopoverHeader>
          <Button
            variant="outline"
            size="sm"
            aria-disabled={isDefault || undefined}
            onClick={() => {
              if (!isDefault) resetThresholds();
            }}
          >
            {translate("thresholdsPopover.reset")}
          </Button>
        </div>
        <ThresholdField
          label={translate("thresholdsPopover.popularityAtLeast")}
          value={thresholds.popularity}
          onValid={update("popularity")}
        />
        <ThresholdField
          label={translate("thresholdsPopover.difficultyAtMost")}
          value={thresholds.difficulty}
          onValid={update("difficulty")}
        />
        <p className="text-caption text-muted-foreground">
          {translate("mapQuickWinThresholds", {
            popularity: String(thresholds.popularity),
            difficulty: String(thresholds.difficulty),
          })}
        </p>
      </PopoverContent>
    </Popover>
  );
}
