"use client";

import { useTranslations } from "next-intl";
import { Check, Clock } from "lucide-react";
import type { ActionUpdateRequest } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatNumber } from "@/lib/format";
import { ActionDismissMenu } from "./ActionDismissMenu";
import { SNOOZE_PRESET_DAYS, snoozeUntil } from "./ActionSnoozeMenu";

const BAR_BUTTON = "h-11 @2xl/queue:h-7";

export function ActionBulkBar({
  count,
  shown,
  busy,
  onUpdate,
  onSelectAll,
  onClear,
}: {
  count: number;
  shown: number;
  busy: boolean;
  onUpdate: (body: ActionUpdateRequest) => void;
  onSelectAll: () => void;
  onClear: () => void;
}) {
  const translate = useTranslations("actions");
  if (count === 0) return null;

  return (
    <div
      role="toolbar"
      aria-label={translate("bulkActions")}
      className="sticky bottom-4 z-20 flex flex-wrap items-center gap-2 rounded-lg border bg-popover px-3 py-2 shadow-overlay"
    >
      <span className="text-body font-medium">
        {translate("actionBulkBarCountSelected", {
          count: formatNumber(count),
        })}
      </span>
      <Button
        size="sm"
        className={BAR_BUTTON}
        disabled={busy}
        onClick={() => onUpdate({ status: "DONE" })}
      >
        <Check aria-hidden />
        {translate("done")}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className={BAR_BUTTON}
            disabled={busy}
          >
            <Clock aria-hidden />
            {translate("snooze")}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {SNOOZE_PRESET_DAYS.map((days) => (
            <DropdownMenuItem
              key={days}
              onSelect={() =>
                onUpdate({ status: "SNOOZED", snoozedUntil: snoozeUntil(days) })
              }
            >
              {translate("snoozeDaysDays", { days: String(days) })}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <ActionDismissMenu
        className={BAR_BUTTON}
        busy={busy}
        onDismiss={(reason) => onUpdate({ status: "DISMISSED", reason })}
      />
      {count < shown ? (
        <Button
          variant="ghost"
          size="sm"
          className={BAR_BUTTON}
          onClick={onSelectAll}
        >
          {translate("bulkSelectAllCountShown", { count: formatNumber(shown) })}
        </Button>
      ) : null}
      <Button
        variant="ghost"
        size="sm"
        className={BAR_BUTTON}
        onClick={onClear}
      >
        {translate("clearSelection")}
      </Button>
    </div>
  );
}
