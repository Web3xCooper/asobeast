"use client";

import { useTranslations } from "next-intl";
import { CalendarDays } from "lucide-react";
import { useQueryState } from "nuqs";
import { PORTFOLIO_HISTORY_DAYS } from "@asobeast/shared";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { dashboardRangeParser } from "@/lib/search-params";

export function DashboardRange() {
  const translateCopy = useTranslations("dashboard.dashboardRangeCopy");
  const [range, setRange] = useQueryState("range", dashboardRangeParser);
  return (
    <Select
      value={String(range)}
      onValueChange={(next) => void setRange(dashboardRangeParser.parse(next))}
    >
      <SelectTrigger
        aria-label={translateCopy("dashboardRange", {
          days: String(range),
        })}
      >
        <CalendarDays aria-hidden className="text-muted-foreground" />
        <SelectValue>
          {translateCopy("lastDays", { days: String(range) })}
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="end">
        {PORTFOLIO_HISTORY_DAYS.map((days) => (
          <SelectItem key={days} value={String(days)}>
            {translateCopy("lastDays", { days: String(days) })}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
