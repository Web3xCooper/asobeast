"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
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
import { deleteKeywordInspection } from "@/lib/api";
import { siblingControl, useCloseFocusHandoff } from "@/lib/focus-handoff";
import { forgetKeywordInspection } from "@/lib/queries";
import { useSingleFlight } from "@/lib/single-flight";

const DELETE_CONTROL = 'button[aria-label^="Delete the inspection of "]';

const deleteSuccessor = (trigger: HTMLElement | null): HTMLElement | null =>
  siblingControl(trigger?.closest("li") ?? null, DELETE_CONTROL) ??
  document.getElementById("inspect-keyword");

export function DeleteInspectionButton({
  id,
  keyword,
  subject,
  onDeleted,
}: {
  id: string;
  keyword: string;
  subject: string;
  onDeleted: (id: string) => void;
}) {
  const workspaceText = useTranslations("workspace");
  const translate = useTranslations("keywords.research");
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const { handOff, onCloseAutoFocus } = useCloseFocusHandoff();
  const remove = useMutation({
    mutationFn: () => deleteKeywordInspection(id),
    onSuccess: () => {
      handOff(deleteSuccessor(trigger.current));
      forgetKeywordInspection(queryClient, id);
      setOpen(false);
      onDeleted(id);
      toast.success(translate("inspectionDeleted"));
    },
    onError: () => toast.error(translate("couldNotDeleteTheInspection")),
  });
  const removeOnce = useSingleFlight(remove);

  return (
    <AlertDialog
      open={open}
      onOpenChange={closeUnlessPending(remove.isPending, setOpen)}
    >
      <AlertDialogTrigger asChild>
        <Button
          ref={trigger}
          variant="ghost"
          size="icon-sm"
          aria-label={workspaceText(
            "deleteInspectionButtonDeleteTheInspectionOfSubject",
            { subject: subject },
          )}
        >
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {workspaceText("deleteInspectionButtonDeleteThisInspection")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {workspaceText(
              "deleteInspectionButtonTheSavedResultsForKeywordAre",
              { keyword: keyword },
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ConfirmActionFooter
          pending={remove.isPending}
          label={translate("delete")}
          pendingLabel={workspaceText("deleteInspectionButtonDeleting")}
          onConfirm={() => removeOnce(undefined)}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}
