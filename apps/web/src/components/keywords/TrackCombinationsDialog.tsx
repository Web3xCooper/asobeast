"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useAuth } from "@/components/auth/use-auth";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCountry, formatNumber } from "@/lib/format";

export function TrackCombinationsDialog({
  count,
  market,
  open,
  pending,
  onOpenChange,
  onConfirm,
  onCloseAutoFocus,
}: {
  count: number;
  market: string;
  open: boolean;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const translateKeywords = useTranslations("keywords");
  const translateAppManagement = useTranslations("appManagement");
  const storefront = formatCountry(market);
  const { isOperator } = useAuth();
  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>
            {translateKeywords("trackCombinationsTitle", {
              count,
              formatted: formatNumber(count),
              storefront,
            })}
          </DialogTitle>
          <DialogDescription>
            {translateKeywords("trackCombinationsDescription", { storefront })}
            {isOperator ? (
              <>
                {" "}
                <Link
                  href="/settings#daily-capacity"
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  {translateKeywords("reviewTheDailyRequestBudget")}
                </Link>
              </>
            ) : null}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            {translateAppManagement("cancel")}
          </Button>
          <Button disabled={pending} onClick={onConfirm}>
            {translateKeywords("spiderTrack")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
