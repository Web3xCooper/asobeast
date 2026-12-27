"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  DELETION_CONFIRMATION,
  type WorkspaceDeletionStatus,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/components/auth/use-auth";
import {
  cancelWorkspaceDeletion,
  scheduleWorkspaceDeletion,
  apiErrorMessage,
} from "@/lib/api";
import { armFocusHandoff, useFocusClaim } from "@/lib/focus-handoff";
import { formatNumber } from "@/lib/format";
import {
  invalidateWorkspaceDeletion,
  workspaceDeletionOptions,
} from "@/lib/queries";
import {
  DELETION_REASON_CHOICES,
  DELETION_REASON_MESSAGE_KEYS,
  UNANSWERED_REASON,
  deletionReasonOf,
} from "@/lib/deletion-reasons";
import { useSingleFlight } from "@/lib/single-flight";
import { PanelBody, SettingsPanel } from "./SettingsPanel";
import { PanelSkeleton } from "./skeletons";
import { LocalTime } from "@/components/layout/LocalTime";

const DELETION_FOCUS_KEY = "workspace-deletion";

function ScheduleDeletionDialog({ graceDays }: { graceDays: number }) {
  const translate = useTranslations("workspace.settings");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [reason, setReason] = useState<string>(UNANSWERED_REASON);
  const claimFocus = useFocusClaim(DELETION_FOCUS_KEY);

  const schedule = useMutation({
    mutationFn: () => scheduleWorkspaceDeletion(deletionReasonOf(reason)),
    onSuccess: () => {
      toast.success(translate("deletionScheduledToast"));
      invalidateWorkspaceDeletion(queryClient);
      setOpen(false);
    },
    onError: (err) =>
      toast.error(apiErrorMessage(err, translate("deletionScheduleFailed"))),
  });
  const scheduleOnce = useSingleFlight(schedule);
  const pending = schedule.isPending;

  const onOpenChange = closeUnlessPending(pending, (next) => {
    setOpen(next);
    if (next) return;
    setTyped("");
    setReason(UNANSWERED_REASON);
  });

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogTrigger asChild>
        <Button ref={claimFocus} variant="destructive" size="sm">
          {translate("deleteWorkspace")}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {translate("deleteWorkspaceTitle")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {translate("deletionDialogDescription", {
              count: graceDays,
              value: formatNumber(graceDays, locale),
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="workspace-deletion-reason">
            {translate("deletionReasonLabel")}
          </Label>
          <Select value={reason} onValueChange={setReason}>
            <SelectTrigger id="workspace-deletion-reason" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DELETION_REASON_CHOICES.map((choice) => (
                <SelectItem key={choice.value} value={choice.value}>
                  {translate(DELETION_REASON_MESSAGE_KEYS[choice.value])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="workspace-deletion-confirm">
            {translate("deletionTypeConfirm", {
              confirmation: DELETION_CONFIRMATION,
            })}
          </Label>
          <Input
            id="workspace-deletion-confirm"
            autoComplete="off"
            spellCheck={false}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
        </div>
        <ConfirmActionFooter
          pending={pending}
          label={translate("deleteWorkspace")}
          pendingLabel={translate("deletionScheduling")}
          cancelLabel={translate("keepWorkspace")}
          blocked={typed !== DELETION_CONFIRMATION}
          onConfirm={() => {
            armFocusHandoff(DELETION_FOCUS_KEY);
            scheduleOnce();
          }}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}

function CancelDeletionButton() {
  const translate = useTranslations("workspace.settings");
  const queryClient = useQueryClient();
  const claimFocus = useFocusClaim(DELETION_FOCUS_KEY);
  const cancel = useMutation({
    mutationFn: cancelWorkspaceDeletion,
    onSuccess: () => {
      toast.success(translate("deletionCancelledToast"));
      invalidateWorkspaceDeletion(queryClient);
    },
    onError: (err) =>
      toast.error(apiErrorMessage(err, translate("deletionCancelFailed"))),
  });
  const cancelOnce = useSingleFlight(cancel);

  return (
    <Button
      ref={claimFocus}
      variant="outline"
      size="sm"
      aria-disabled={cancel.isPending || undefined}
      onClick={() => {
        if (cancel.isPending) return;
        armFocusHandoff(DELETION_FOCUS_KEY);
        cancelOnce();
      }}
    >
      {cancel.isPending
        ? translate("deletionCancelling")
        : translate("cancelDeletion")}
    </Button>
  );
}

function ScheduledStatus({ deletion }: { deletion: WorkspaceDeletionStatus }) {
  const translate = useTranslations("workspace.settings");
  const who = deletion.requestedBy ?? translate("deletionOwner");
  const requestedAt = deletion.requestedAt;
  const dueAt = deletion.dueAt;
  const requested = () =>
    requestedAt ? <LocalTime value={requestedAt} /> : null;
  const due = () => (dueAt ? <LocalTime value={dueAt} /> : null);

  function sentence() {
    if (requestedAt && dueAt) {
      return translate.rich("deletionScheduledOn", { who, requested, due });
    }
    if (requestedAt) {
      return translate.rich("deletionScheduledOnUnknownDue", {
        who,
        requested,
      });
    }
    if (dueAt) {
      return translate.rich("deletionScheduled", { who, due });
    }
    return translate("deletionScheduledUnknownDue", { who });
  }

  return (
    <p className="text-body">
      <span>{sentence()}</span>
    </p>
  );
}

function OperatorNote() {
  const translate = useTranslations("workspace.settings");
  return (
    <p className="max-w-[70ch] text-body text-muted-foreground">
      {translate("deletionOperatorNote")}
    </p>
  );
}

function DeletionControl({ deletion }: { deletion: WorkspaceDeletionStatus }) {
  return deletion.scheduled ? (
    <CancelDeletionButton />
  ) : (
    <ScheduleDeletionDialog graceDays={deletion.graceDays} />
  );
}

export function WorkspaceDeletionCard() {
  const translate = useTranslations("workspace.settings");
  const locale = useLocale();
  const { user, isOperator, isLoading } = useAuth();
  const { data: deletion, isPending } = useQuery(workspaceDeletionOptions);

  if (isPending || isLoading) {
    return <PanelSkeleton title="w-36" rows={2} />;
  }
  if (!deletion || !user) return null;

  const isOwner = user.role === "owner";

  return (
    <SettingsPanel
      as="h2"
      title={translate("deleteWorkspace")}
      action={isOwner ? <DeletionControl deletion={deletion} /> : null}
    >
      <PanelBody>
        <p className="max-w-[70ch] text-body text-muted-foreground">
          {translate("deletionGraceDescription", {
            count: deletion.graceDays,
            value: formatNumber(deletion.graceDays, locale),
          })}
        </p>
        {isOperator ? <OperatorNote /> : null}
        {deletion.scheduled ? <ScheduledStatus deletion={deletion} /> : null}
        {isOwner ? null : (
          <p className="text-body text-muted-foreground">
            {translate(
              deletion.scheduled
                ? "deletionOwnerCancel"
                : "deletionOwnerSchedule",
            )}
          </p>
        )}
      </PanelBody>
    </SettingsPanel>
  );
}
