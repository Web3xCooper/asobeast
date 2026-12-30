"use client";

import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import type { SnapshotDiffResult } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import { ApiError, refreshApp, apiErrorMessage } from "@/lib/api";
import { formatCountry } from "@/lib/format";
import { invalidateAppListing } from "@/lib/queries";
import { useSingleFlight } from "@/lib/single-flight";
import { SnapshotDiffDialog } from "./SnapshotDiffDialog";
import { useCachedMarket } from "./use-market";

interface RefreshedListing {
  diff: SnapshotDiffResult;
  market: string | null;
}

export function RefreshAction({ appId }: { appId: string }) {
  const translateCopy = useTranslations("appManagement.refreshActionCopy");
  const translate = useTranslations("appManagement");
  const queryClient = useQueryClient();
  const { market: country, refreshable } = useCachedMarket(appId);
  const reasonId = useId();
  const [refreshed, setRefreshed] = useState<RefreshedListing | null>(null);
  const busy = useIsMutating({ mutationKey: ["app-action", appId] }) > 0;
  const button = useRef<HTMLButtonElement>(null);

  const mutation = useMutation({
    mutationKey: ["app-action", appId, "refresh"],
    mutationFn: (market: string | undefined) => refreshApp(appId, market),
    onSuccess: (diff, market) => {
      invalidateAppListing(queryClient, appId);
      setRefreshed({ diff, market: market ?? null });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.envelope.statusCode === 404) {
        invalidateAppListing(queryClient, appId);
      }
      toast.error(apiErrorMessage(error, translate("refreshFailed")));
    },
  });
  const refreshOnce = useSingleFlight(mutation);

  return (
    <>
      <Button
        ref={button}
        variant="outline"
        className="max-lg:size-7 max-lg:p-0"
        aria-disabled={busy || !refreshable || undefined}
        aria-describedby={refreshable ? undefined : reasonId}
        title={refreshable ? undefined : staleReason(country)}
        onClick={() => {
          if (refreshable && !busy) refreshOnce(country);
        }}
        aria-label={
          country === undefined
            ? translateCopy("refresh")
            : translateCopy("refreshMarket", { market: formatCountry(country) })
        }
      >
        {mutation.isPending ? (
          <Loader2 className="animate-spin" />
        ) : (
          <RefreshCw />
        )}
        <span className="hidden lg:inline">{translate("refresh")}</span>
      </Button>
      {refreshable ? null : (
        <span id={reasonId} className="sr-only">
          {staleReason(country)}
        </span>
      )}
      <SnapshotDiffDialog
        diff={refreshed?.diff ?? null}
        market={refreshed?.market ?? null}
        open={refreshed !== null}
        onOpenChange={(open) => {
          if (!open) setRefreshed(null);
        }}
        returnFocus={button}
      />
    </>
  );
}

function staleReason(country: string | undefined): string {
  const name = country === undefined ? "this market" : formatCountry(country);
  return `No keywords are tracked in ${name} any more, so its listing is no longer refreshed.`;
}
