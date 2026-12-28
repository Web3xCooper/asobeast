"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, type ReactNode, type RefObject } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChartLine, Pause, Play, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type {
  KeywordBulkAction,
  KeywordBulkRequest,
  TrackedKeywordItem,
} from "@asobeast/shared";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  closeUnlessPending,
  ConfirmActionFooter,
} from "@/components/ConfirmActionFooter";
import { ExportCsvButton } from "@/components/ExportCsvButton";
import { Button } from "@/components/ui/button";
import { applyKeywordBulk } from "@/lib/api";
import { bulkInChunks, bulkReport } from "@/lib/keyword-bulk";
import { invalidateKeywordMutation } from "@/lib/queries";
import { useSingleFlight } from "@/lib/single-flight";
import { BulkTagPopover } from "./BulkTagPopover";
import { chartLimitLine, overChartLimit } from "./dynamics-selection";

function ConfirmRemove({
  open,
  onOpenChange,
  count,
  pending,
  busy,
  removed,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  count: number;
  pending: boolean;
  busy: boolean;
  removed: RefObject<boolean>;
  onConfirm: () => void;
}) {
  const translateKeywords = useTranslations("keywords");
  const translateCommon = useTranslations("common");
  const settle = closeUnlessPending(pending, onOpenChange);
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (next && busy) return;
        settle(next);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm" aria-disabled={busy || undefined}>
          <Trash2 />
          {translateKeywords("stopTracking")}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          if (removed.current) event.preventDefault();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>
            {translateKeywords("stopTrackingCount", {
              quantity: count,
              count: String(count),
            })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {translateKeywords("rankingHistoryForTheSelectedKeywords")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ConfirmActionFooter
          pending={pending}
          label={translateKeywords("stopTracking")}
          pendingLabel={translateCommon("removing")}
          onConfirm={onConfirm}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}

export const SHOW_DYNAMICS_BUTTON_ID = "show-keyword-dynamics";

export function KeywordsBulkActions({
  appId,
  selectedKeywords,
  marketTags,
  onClear,
  onExport,
  onShowDynamics,
  fieldAction,
}: {
  appId: string;
  selectedKeywords: readonly TrackedKeywordItem[];
  marketTags: readonly string[];
  onClear: () => void;
  onExport: () => void;
  onShowDynamics: () => void;
  fieldAction?: ReactNode;
}) {
  const translateStoreAnalysis = useTranslations("storeAnalysis");
  const translate = useTranslations("keywords");
  const queryClient = useQueryClient();
  const selectedIds = selectedKeywords.map((keyword) => keyword.keywordId);
  const overCap = overChartLimit(selectedIds.length);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const removed = useRef(false);

  const change = useMutation({
    mutationFn: (request: KeywordBulkRequest) =>
      bulkInChunks(request.keywordIds, (chunk) =>
        applyKeywordBulk(appId, { ...request, keywordIds: chunk }),
      ),
    onSuccess: (outcome, { action, keywordIds }) => {
      const { level, message, description } = bulkReport(
        action,
        outcome,
        keywordIds.length,
      );
      toast[level](message, { description });
      invalidateKeywordMutation(queryClient, appId);
      if (outcome.error !== undefined) return;
      removed.current = action === "untrack";
      setConfirmOpen(false);
      onClear();
    },
  });
  const changeOnce = useSingleFlight(change);

  const busy = change.isPending;
  const anyActive = selectedKeywords.some((keyword) => keyword.active);
  const anyPaused = selectedKeywords.some((keyword) => !keyword.active);
  const run = (
    action: KeywordBulkAction,
    keywordIds: string[] = selectedIds,
    tag?: string,
  ) => {
    if (!busy) changeOnce({ action, keywordIds, tag });
  };

  return (
    <div
      role="group"
      aria-label={translate("bulkKeywordActions")}
      className="flex flex-wrap items-center gap-2 rounded-lg border bg-popover px-3 py-2 text-body shadow-overlay"
    >
      <span className="numeric font-medium">
        {translate("selected", { count: String(selectedIds.length) })}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          id={SHOW_DYNAMICS_BUTTON_ID}
          aria-disabled={overCap || undefined}
          onClick={() => {
            if (!overCap) onShowDynamics();
          }}
        >
          <ChartLine />
          {translate("showDynamics")}
        </Button>
        {overCap ? (
          <span className="text-caption text-muted-foreground">
            {chartLimitLine()}
          </span>
        ) : null}
        {anyActive ? (
          <Button
            variant="outline"
            size="sm"
            aria-disabled={busy || undefined}
            onClick={() => run("pause")}
          >
            <Pause />
            {translate("pause")}
          </Button>
        ) : null}
        {anyPaused ? (
          <Button
            variant="outline"
            size="sm"
            aria-disabled={busy || undefined}
            onClick={() => run("resume")}
          >
            <Play />
            {translate("activate")}
          </Button>
        ) : null}
        <BulkTagPopover
          keywords={selectedKeywords}
          marketTags={marketTags}
          disabled={busy}
          onApply={run}
        />
        <ConfirmRemove
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          count={selectedIds.length}
          pending={change.isPending}
          busy={busy}
          removed={removed}
          onConfirm={() => run("untrack")}
        />
        {fieldAction}
        <ExportCsvButton subject="selected keywords" onClick={onExport} />
        <Button
          variant="ghost"
          size="sm"
          aria-disabled={busy || undefined}
          onClick={() => {
            if (!busy) onClear();
          }}
          aria-label={translate("clearSelection")}
        >
          <X />
          {translateStoreAnalysis("rankings.clear")}
        </Button>
      </div>
    </div>
  );
}
