"use client";

import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ReportingRange } from "@asobeast/shared";
import { useTranslations } from "next-intl";

export function StudioSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  compact = false,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  compact?: boolean;
}) {
  const id = useId();
  return (
    <div className="grid min-w-0 gap-1">
      <label
        htmlFor={id}
        className="text-label font-medium text-muted-foreground"
      >
        <span>{label}</span>
      </label>
      <Select
        value={value}
        onValueChange={(next) => {
          const choice = options.find((option) => option.value === next);
          if (choice) onChange(choice.value);
        }}
      >
        <SelectTrigger
          id={id}
          size={compact ? "sm" : "default"}
          className="w-full min-w-0 bg-card"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export type RangeChoice = "7" | "30" | "90" | "custom" | "report";

export function rangeChoice(range?: ReportingRange): RangeChoice {
  if (!range) return "report";
  return "days" in range ? (`${range.days}` as RangeChoice) : "custom";
}

export function fixedRange(
  from: string,
  to: string,
): ReportingRange | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to))
    return;
  const width = Date.parse(to) - Date.parse(from);
  if (width >= 0 && width < 365 * 86_400_000) return { from, to };
}

export function relativeRange(choice: RangeChoice): ReportingRange | undefined {
  if (choice === "7") return { days: 7 };
  if (choice === "30") return { days: 30 };
  if (choice === "90") return { days: 90 };
}

export function RangeFields({
  choice,
  from,
  to,
  onChange,
  allowReportRange = true,
}: {
  choice: RangeChoice;
  from: string;
  to: string;
  onChange: (choice: RangeChoice, from: string, to: string) => void;
  allowReportRange?: boolean;
}) {
  const t = useTranslations("reporting");
  const options: { value: RangeChoice; label: string }[] = [
    { value: "7", label: t("last7") },
    { value: "30", label: t("last30") },
    { value: "90", label: t("last90") },
    { value: "custom", label: t("customRange") },
  ];
  if (allowReportRange)
    options.unshift({ value: "report", label: t("reportRange") });
  return (
    <>
      <StudioSelect
        compact
        label={t("filterRange")}
        value={choice}
        options={options}
        onChange={(next) => onChange(next, from, to)}
      />
      {choice === "custom" && (
        <>
          <label className="grid gap-1 text-label text-muted-foreground">
            <span>{t("from")}</span>
            <Input
              type="date"
              className="h-8 bg-card"
              value={from}
              max={to || undefined}
              onChange={(e) => onChange(choice, e.target.value, to)}
            />
          </label>
          <label className="grid gap-1 text-label text-muted-foreground">
            <span>{t("to")}</span>
            <Input
              type="date"
              className="h-8 bg-card"
              value={to}
              min={from || undefined}
              onChange={(e) => onChange(choice, from, e.target.value)}
            />
          </label>
        </>
      )}
    </>
  );
}

export function SubmitButton({
  pending,
  ready = true,
  children,
}: {
  pending: boolean;
  ready?: boolean;
  children: string;
}) {
  const t = useTranslations("reporting");
  return (
    <Button type="submit" aria-disabled={pending || !ready}>
      {pending ? t("saving") : children}
    </Button>
  );
}
