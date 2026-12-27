"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import { CheckIcon } from "lucide-react";
import {
  RATING_DROP_TENTHS_CHOICES,
  REVIEW_SCORES,
  RANK_DROP_THRESHOLD_MAX,
  RANK_DROP_THRESHOLD_MIN,
  RATING_DROP_MIN_TENTHS,
} from "@asobeast/shared";
import type { ReviewScore } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatNumber } from "@/lib/format";
import { parseRankDropThreshold } from "./alert-thresholds";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function ToggleChip({
  checked,
  onClick,
  children,
}: {
  checked: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <Button
      type="button"
      role="checkbox"
      aria-checked={checked}
      variant={checked ? "default" : "outline"}
      size="sm"
      onClick={onClick}
    >
      <CheckIcon className={checked ? undefined : "invisible"} />
      <span>{children}</span>
    </Button>
  );
}

export function ReviewStarSelection({
  value,
  onChange,
}: {
  value: readonly number[];
  onChange: (next: number[]) => void;
}) {
  const translate = useTranslations("workspace.settings");
  const locale = useLocale();
  const labelId = useId();
  const helpId = useId();

  function toggle(score: ReviewScore) {
    onChange(
      value.includes(score)
        ? value.filter((item) => item !== score)
        : [...value, score].sort((left, right) => left - right),
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Label id={labelId}>{translate("newReviewStars")}</Label>
      <div
        role="group"
        aria-labelledby={labelId}
        aria-describedby={helpId}
        className="flex flex-wrap gap-2"
      >
        {REVIEW_SCORES.map((score) => (
          <ToggleChip
            key={score}
            checked={value.includes(score)}
            onClick={() => toggle(score)}
          >
            {translate(score === 1 ? "alertStarOne" : "alertStarOther", {
              count: formatNumber(score, locale),
            })}
          </ToggleChip>
        ))}
      </div>
      <p id={helpId} className="text-caption text-muted-foreground">
        <span>
          {translate(
            value.length === 0
              ? "alertReviewStarsRequired"
              : "alertReviewStarsHelp",
          )}
        </span>
      </p>
    </div>
  );
}

const ratingDropChoices = (value: number): number[] =>
  [...new Set<number>([...RATING_DROP_TENTHS_CHOICES, value])].sort(
    (left, right) => left - right,
  );

export function RatingDropSelection({
  value,
  onChange,
}: {
  value: number;
  onChange: (next: number) => void;
}) {
  const translate = useTranslations("workspace.settings");
  const locale = useLocale();
  const label = (tenths: number) =>
    translate(
      tenths === RATING_DROP_MIN_TENTHS || tenths === 10
        ? "alertStarOne"
        : "alertStarOther",
      { count: formatNumber(tenths / 10, locale) },
    );
  const triggerId = useId();
  const helpId = useId();

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={triggerId}>{translate("ratingDropThreshold")}</Label>
      <Select
        value={String(value)}
        onValueChange={(next) => onChange(Number(next))}
      >
        <SelectTrigger
          id={triggerId}
          aria-describedby={helpId}
          className="w-[160px]"
        >
          <SelectValue>{label(value)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {ratingDropChoices(value).map((tenths) => (
            <SelectItem key={tenths} value={String(tenths)}>
              {label(tenths)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p id={helpId} className="text-caption text-muted-foreground">
        <span>{translate("alertRatingDropHelp")}</span>
      </p>
    </div>
  );
}

export function useRankDropThresholdError() {
  const translate = useTranslations("workspace.settings");
  const locale = useLocale();
  return translate("alertRankThresholdError", {
    min: formatNumber(RANK_DROP_THRESHOLD_MIN, locale),
    max: formatNumber(RANK_DROP_THRESHOLD_MAX, locale),
  });
}

export function RankDropField({
  value,
  onChange,
  instance,
}: {
  value: string;
  onChange: (next: string) => void;
  instance: number | null;
}) {
  const translate = useTranslations("workspace.settings");
  const locale = useLocale();
  const inputId = useId();
  const helpId = useId();
  const errorId = useId();
  const { error } = parseRankDropThreshold(value, useRankDropThresholdError());

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={inputId}>{translate("rankDropPositions")}</Label>
      <div className="flex items-center gap-2">
        <Input
          id={inputId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={value}
          placeholder={instance === null ? undefined : String(instance)}
          aria-invalid={error !== null}
          aria-describedby={error ? `${errorId} ${helpId}` : helpId}
          className="w-24"
          onChange={(event) => onChange(event.target.value)}
        />
        <span className="text-dense text-muted-foreground">
          {translate("alertRankPositionsUnit")}
        </span>
      </div>
      {error ? (
        <p id={errorId} className="text-dense text-destructive">
          <span>{error}</span>
        </p>
      ) : null}
      <p id={helpId} className="text-caption text-muted-foreground">
        <span>
          {instance === null
            ? translate("alertRankHelp")
            : translate("alertRankHelpWithInstance", {
                instance: formatNumber(instance, locale),
              })}
        </span>
      </p>
    </div>
  );
}
