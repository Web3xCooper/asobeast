"use client";

import { useTranslations } from "next-intl";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function ReplaceTextDialog({
  name,
  open,
  onKeep,
  onReplace,
  onCloseAutoFocus,
}: {
  name: string;
  open: boolean;
  onKeep: () => void;
  onReplace: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const copyText = useTranslations("workspace.queue.composer");
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onKeep();
      }}
    >
      <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>{copyText("replaceText")}</AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">
            {copyText("replaceTextDescription", { name })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{copyText("keepText")}</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              onReplace();
            }}
          >
            {copyText("replace")}{" "}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
