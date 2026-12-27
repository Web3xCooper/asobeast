"use client";

import { useTranslations } from "next-intl";
import type { RefObject } from "react";
import type { SnapshotDiffResult } from "@asobeast/shared";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { returnFocusTo } from "@/lib/focus-handoff";
import { formatCountry, formatNumber } from "@/lib/format";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { snapshotChangeCells, snapshotChangeLabel } from "./snapshot-change";

export function SnapshotDiffDialog({
  diff,
  market,
  open,
  onOpenChange,
  returnFocus,
}: {
  diff: SnapshotDiffResult | null;
  market: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocus?: RefObject<HTMLElement | null>;
}) {
  const translate = useTranslations("appManagement");
  const changes = diff?.changes ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size={changes.length > 0 ? "lg" : "default"}
        onCloseAutoFocus={returnFocusTo(returnFocus)}
      >
        <DialogHeader>
          <DialogTitle>
            {market === null
              ? translate("snapshotRefreshed")
              : translate("snapshotRefreshedIn", {
                  market: formatCountry(market),
                })}
          </DialogTitle>
          <DialogDescription>
            {changes.length > 0
              ? translate("snapshotChanged", {
                  total: changes.length,
                  count: formatNumber(changes.length),
                })
              : translate("snapshotUnchanged")}
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          {changes.length > 0 ? (
            <Table>
              <TableCaption className="sr-only">
                {translate(
                  "storeListingFieldsThatChangedSinceTheLastSnapshotWithBeforeAndAfterValues",
                )}
              </TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>{translate("field")}</TableHead>
                  <TableHead>{translate("before")}</TableHead>
                  <TableHead>{translate("after")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {changes.map((change) => {
                  const cells = snapshotChangeCells(change, diff?.currency);
                  return (
                    <TableRow
                      key={`${change.field}:${change.localization ?? ""}`}
                    >
                      <TableCell className="font-medium">
                        {snapshotChangeLabel(change)}
                      </TableCell>
                      <TableCell className="whitespace-normal wrap-anywhere text-muted-foreground">
                        {cells.before}
                      </TableCell>
                      <TableCell className="whitespace-normal wrap-anywhere">
                        {cells.after}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <p className="text-dense text-muted-foreground">
              {translate("noChangesDetected")}
            </p>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
