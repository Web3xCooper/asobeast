"use client";

import { supportDetail } from "@/lib/admin-detail";
import { useAdminText } from "@/lib/admin-text";
import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  SUPPORT_REASON_MAX_LENGTH,
  SUPPORT_REASON_MIN_LENGTH,
  type SupportActionRequest,
  type SupportActionResult,
  type SupportWorkspaceSummary,
} from "@asobeast/shared";
import {
  closeUnlessPending,
  ConfirmActionFooter,
} from "@/components/ConfirmActionFooter";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  dailyRunDone,
  focusAfter,
  focusAfterConflict,
  nextSupportReason,
  supportActionRequest,
  supportReasonLength,
  supportReasonReady,
  type WorkspaceAction,
} from "@/lib/admin-support";
import {
  apiErrorMessage,
  isConflict,
  isNotFound,
  reconcileSupportWorkspace,
  restoreSupportWorkspace,
  runSupportWorkspaceDaily,
  suspendSupportWorkspace,
} from "@/lib/api";
import {
  armFocusHandoff,
  renewFocusHandoff,
  useFocusClaim,
} from "@/lib/focus-handoff";
import { invalidateSupportAction } from "@/lib/queries";
import { useSingleFlight } from "@/lib/single-flight";
import { focusKeyOf, WORKSPACE_GONE_FOCUS_KEY } from "./focus-keys";

const SEND: Record<
  WorkspaceAction,
  (
    workspaceId: string,
    request: SupportActionRequest,
  ) => Promise<SupportActionResult>
> = {
  "run-daily": runSupportWorkspaceDaily,
  reconcile: reconcileSupportWorkspace,
  suspend: suspendSupportWorkspace,
  restore: restoreSupportWorkspace,
};

export function SupportActionDialog({
  workspace,
  billing,
  action,
}: {
  workspace: SupportWorkspaceSummary;
  billing: boolean;
  action: WorkspaceAction;
}) {
  const text = useAdminText();
  const { t, n } = text;
  const { workspaceId, name } = workspace;
  const variant = action === "suspend" ? "destructive" : "default";
  const survivor = focusAfter(action, workspace, { billing });
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const claimFocus = useFocusClaim(focusKeyOf(action));
  const fieldId = useId();
  const hintId = useId();

  const settle = () => {
    invalidateSupportAction(queryClient);
    setOpen(false);
    setReason("");
  };

  const mutation = useMutation({
    mutationFn: () => SEND[action](workspaceId, supportActionRequest(reason)),
    onSuccess: (result) => {
      if (survivor) renewFocusHandoff(focusKeyOf(survivor));
      toast.success(
        action === "run-daily"
          ? dailyRunDone(name, result.detail, text)
          : t(`actions.${action}.done`, { name }),
        {
          description: supportDetail(result.detail, text),
        },
      );
      settle();
    },
    onError: (error) => {
      toast.error(
        supportDetail(apiErrorMessage(error, t("actions.failed")), text),
      );
      if (isConflict(error)) {
        const current = focusAfterConflict(action, workspace, { billing });
        if (current) armFocusHandoff(focusKeyOf(current));
        settle();
        return;
      }
      if (!isNotFound(error)) return;
      armFocusHandoff(WORKSPACE_GONE_FOCUS_KEY);
      settle();
    },
  });
  const sendOnce = useSingleFlight(mutation);
  const pending = mutation.isPending;

  return (
    <AlertDialog
      open={open}
      onOpenChange={closeUnlessPending(pending, (next) => {
        setOpen(next);
        if (!next) setReason("");
      })}
    >
      <AlertDialogTrigger asChild>
        <Button
          ref={claimFocus}
          variant="outline"
          size="sm"
          className={variant === "destructive" ? "text-destructive" : undefined}
        >
          {t(`actions.${action}.open`)}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="wrap-anywhere">
            {t(`actions.${action}.title`, { name })}
          </AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">
            {t(`actions.${action}.body`, { name })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor={fieldId}>{t("table.reason")}</Label>
          <Textarea
            id={fieldId}
            dir="auto"
            value={reason}
            aria-describedby={hintId}
            onChange={(event) =>
              setReason(nextSupportReason(reason, event.target.value))
            }
          />
          <div
            id={hintId}
            className="flex justify-between gap-3 text-caption text-muted-foreground"
          >
            <span>
              {t("actions.hint", { min: n(SUPPORT_REASON_MIN_LENGTH) })}
            </span>
            <span className="numeric shrink-0">
              {t("actions.length", {
                used: n(supportReasonLength(reason)),
                max: n(SUPPORT_REASON_MAX_LENGTH),
              })}
            </span>
          </div>
        </div>
        <ConfirmActionFooter
          pending={pending}
          label={t(`actions.${action}.confirm`)}
          pendingLabel={t(`actions.${action}.pending`)}
          variant={variant}
          blocked={!supportReasonReady(reason)}
          onConfirm={() => {
            if (survivor) armFocusHandoff(focusKeyOf(survivor));
            sendOnce();
          }}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}
