"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { AppTweakMetric, Store } from "@asobeast/shared";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { useAuth } from "@/components/auth/use-auth";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  appTweakBudgetOptions,
  appTweakConnectionOptions,
} from "@/lib/queries";
import { disabledReason, enabledMetrics, marketsFor } from "./model";
import { RefreshDialog } from "./RefreshDialog";
import { ImportDialog } from "./ImportDialog";

export type RefreshScope = {
  appId: string;
  name?: string;
  keywords: readonly string[];
  narrowed?: boolean;
};

export function useAppTweakAccess() {
  const { isOwner } = useAuth();
  const connection = useQuery(appTweakConnectionOptions);
  const budget = useQuery({
    ...appTweakBudgetOptions,
    enabled: isOwner && connection.data?.connection?.status === "active",
  });
  return { isOwner, connection, budget };
}

function RefreshGuide({
  reason,
  label,
  scopes,
}: {
  reason: NonNullable<ReturnType<typeof disabledReason>>;
  label: string;
  scopes: readonly RefreshScope[];
}) {
  const t = useTranslations("apptweak");
  const { isOwner } = useAuth();
  const connection = useQuery(appTweakConnectionOptions);
  const connected =
    isOwner &&
    connection.data?.available &&
    connection.data.connection?.status === "active";
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline">
          <RefreshCw aria-hidden />
          <span>{label}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogTitle>
          <span>{t("guideTitle")}</span>
        </DialogTitle>
        <DialogDescription>
          <span>{t(reason)}</span>
        </DialogDescription>
        <p className="text-dense text-muted-foreground">
          <span>{t("entryHint")}</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild>
            <Link href="/integrations#apptweak">
              <span>{t("openSettings")}</span>
            </Link>
          </Button>
          {connected ? <ImportDialog /> : null}
          {reason === "noTargets" && scopes[0] ? (
            <Button asChild variant="outline">
              <Link href={"/apps/" + scopes[0].appId + "/keywords?tab=tracked"}>
                <span>{t("manageKeywords")}</span>
              </Link>
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function RefreshButton({
  scopes,
  store,
  country,
  calibration,
  allowed,
  customLabel,
}: {
  scopes: readonly RefreshScope[];
  store: Store;
  country: string;
  calibration?: boolean;
  allowed?: readonly AppTweakMetric[];
  customLabel?: string;
}) {
  const t = useTranslations("apptweak");
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const { isOwner, connection, budget } = useAppTweakAccess();
  const metrics = enabledMetrics(budget.data?.settings, allowed);
  const markets = marketsFor(store, country);
  const reason =
    connection.isError || budget.isError
      ? "unavailable"
      : disabledReason(
          isOwner,
          connection.data,
          budget.data?.settings,
          metrics,
          markets.length > 0 &&
            scopes.length > 0 &&
            (metrics.includes("suggested_keywords") ||
              scopes.some((scope) => scope.keywords.length > 0)),
        );
  const label = customLabel ?? t(calibration ? "calibrate" : "refresh");
  if (reason && !open)
    return <RefreshGuide reason={reason} label={label} scopes={scopes} />;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if ((!next && !running) || (next && !reason)) setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-disabled={reason ? true : undefined}
        >
          <RefreshCw aria-hidden />
          <span>{label}</span>
        </Button>
      </DialogTrigger>
      {open ? (
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
          onEscapeKeyDown={(event) => {
            if (running) event.preventDefault();
          }}
        >
          <DialogTitle>
            <span>{t("quoteTitle")}</span>
          </DialogTitle>
          <DialogDescription>
            <span>{t("quoteIntro")}</span>
          </DialogDescription>
          {reason ? (
            <p>
              <span>{t(reason)}</span>{" "}
              <Link href="/integrations#apptweak" className="underline">
                <span>{t("section")}</span>
              </Link>
            </p>
          ) : null}
          <RefreshDialog
            scopes={scopes}
            markets={markets}
            metrics={metrics}
            calibration={calibration}
            blocked={Boolean(reason)}
            onClose={() => setOpen(false)}
            onRunning={setRunning}
          />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
