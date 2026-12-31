"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import type {
  AppTweakFetchRequest,
  AppTweakFetchResponse,
  AppTweakMarket,
  AppTweakMetric,
} from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import { InlineQueryError } from "@/components/layout/InlineQueryError";
import { appTweakApi } from "@/lib/api/apptweak";
import {
  appTweakEstimateOptions,
  appTweakRefreshKey,
  appTweakRefreshOptions,
  appTweakRunning,
  invalidateAppTweak,
} from "@/lib/queries";
import { EstimateDetails } from "./EstimateDetails";
import { RefreshDetails } from "./RefreshDetails";
import { RefreshOptions, type RefreshSelection } from "./RefreshOptions";
import { refreshTargets } from "./refresh-targets";
import type { RefreshScope } from "./RefreshButton";
import { confirmation, errorKey, initialMetrics } from "./model";

function RefreshProgress({
  run,
  scopes,
  onRunning,
  onClose,
}: {
  run: AppTweakFetchResponse;
  scopes: readonly RefreshScope[];
  onRunning: (value: boolean) => void;
  onClose: () => void;
}) {
  const t = useTranslations("apptweak");
  const client = useQueryClient();
  const status = useQuery(appTweakRefreshOptions(run));
  const latest = status.data;
  const pending = appTweakRunning(latest);
  const canRecheck =
    !pending &&
    (latest.status === "reconciliation_required" ||
      latest.actualCredits === null);
  const lock = useRef(false);
  const close = useRef<HTMLButtonElement>(null);
  const recheck = useMutation({
    mutationFn: appTweakApi.recheck,
    retry: false,
    onSuccess: (result) => {
      if (
        result.status !== "reconciliation_required" &&
        result.actualCredits !== null
      )
        close.current?.focus();
      client.setQueryData(appTweakRefreshKey(result.refreshId), result);
      invalidateAppTweak(
        client,
        scopes.map((scope) => scope.appId),
      );
    },
    onSettled: () => {
      lock.current = false;
    },
  });
  const busy = recheck.isPending || (pending && !status.isError);
  const applied = useRef(false);
  useEffect(() => {
    onRunning(busy);
    if (pending || applied.current) return;
    applied.current = true;
    invalidateAppTweak(
      client,
      scopes.map((scope) => scope.appId),
    );
  }, [busy, client, onRunning, pending, scopes]);
  return (
    <div className="space-y-2" aria-live="polite">
      <p>
        <span>{t(latest.status)}</span>
      </p>
      {pending && !status.isError ? (
        <p>
          <span>{t("taskCheck")}</span>
        </p>
      ) : null}
      {status.isError ? (
        <InlineQueryError
          message={t(errorKey(status.error))}
          read={{
            data: undefined,
            isError: status.isError,
            isFetching: status.isFetching,
            errorUpdatedAt: status.errorUpdatedAt,
            refetch: status.refetch,
          }}
        />
      ) : null}
      <RefreshDetails run={latest} />
      {recheck.isError && (
        <p role="alert">
          <span>{t("refreshRecheckError")}</span>
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          ref={close}
          aria-disabled={busy}
          onClick={() => {
            if (!busy && !lock.current) onClose();
          }}
        >
          <span>{t("close")}</span>
        </Button>
        {canRecheck && (
          <Button
            variant="outline"
            aria-disabled={busy || !canRecheck}
            onClick={() => {
              if (!canRecheck || busy || lock.current) return;
              lock.current = true;
              onRunning(true);
              recheck.mutate(latest.refreshId);
            }}
          >
            <span>
              {t(recheck.isPending ? "refreshRechecking" : "refreshRecheck")}
            </span>
          </Button>
        )}
      </div>
    </div>
  );
}

export function RefreshDialog({
  scopes,
  markets,
  metrics,
  calibration,
  blocked,
  onClose,
  onRunning,
}: {
  scopes: readonly RefreshScope[];
  markets: readonly AppTweakMarket[];
  metrics: readonly AppTweakMetric[];
  calibration?: boolean;
  blocked: boolean;
  onClose: () => void;
  onRunning: (value: boolean) => void;
}) {
  const t = useTranslations("apptweak");
  const id = useId();
  const [attempt, setAttempt] = useState(0);
  const [selection, setSelection] = useState<RefreshSelection>(() => ({
    mode: calibration ? "verify" : "missing_only",
    metrics: initialMetrics(metrics),
    choices: {},
    marketIndex: 0,
    force: false,
  }));
  const { mode, choices, marketIndex, force } = selection;
  const [forceConfirmed, setForceConfirmed] = useState(false);
  const [expired, setExpired] = useState(false);
  const lock = useRef(false);
  const execute = useMutation({
    mutationFn: appTweakApi.fetch,
    retry: false,
    onSettled: (result) => {
      lock.current = false;
      onRunning(Boolean(result && appTweakRunning(result)));
    },
  });
  const market = markets[marketIndex];
  const picked = selection.metrics.filter((metric) => metrics.includes(metric));
  const targets = refreshTargets(scopes, {
    market,
    mode,
    choices,
    metrics: picked,
  });
  const estimate = useQuery({
    ...appTweakEstimateOptions(
      { mode, targets, metrics: picked, forceRefresh: force },
      `${id}:${attempt}`,
    ),
    enabled:
      !blocked &&
      !execute.data &&
      !execute.isPending &&
      Boolean(targets.length && picked.length),
  });
  const quote = estimate.data;
  function changeOptions(patch: Partial<RefreshSelection>) {
    setSelection((current) => ({ ...current, ...patch }));
    setForceConfirmed(false);
    setExpired(false);
    setAttempt((value) => value + 1);
    execute.reset();
  }
  function submit() {
    const request: AppTweakFetchRequest | undefined = confirmation(
      quote,
      forceConfirmed,
      Date.now(),
    );
    if (
      blocked ||
      lock.current ||
      execute.isPending ||
      execute.isError ||
      estimate.isFetching
    )
      return;
    if (!request) {
      setExpired(true);
      return;
    }
    lock.current = true;
    onRunning(true);
    execute.mutate(request);
  }
  if (execute.data)
    return (
      <RefreshProgress
        run={execute.data}
        scopes={scopes}
        onRunning={onRunning}
        onClose={onClose}
      />
    );
  return (
    <div className="space-y-4">
      <RefreshOptions
        scopes={scopes}
        markets={markets}
        available={metrics}
        selection={selection}
        pending={execute.isPending}
        onChange={changeOptions}
      />
      {estimate.isFetching ? (
        <p role="status">
          <span>{t("estimating")}</span>
        </p>
      ) : null}
      {estimate.isError ? (
        <p role="alert">
          <span>{t(errorKey(estimate.error))}</span>
        </p>
      ) : null}
      {quote ? <EstimateDetails estimate={quote} /> : null}
      {force && quote?.status === "ready" ? (
        <label className="flex items-center gap-2 text-dense">
          <input
            type="checkbox"
            checked={forceConfirmed}
            disabled={execute.isPending}
            onChange={(event) => setForceConfirmed(event.target.checked)}
          />
          <span>
            {t("forceConfirm", { credits: quote.forceRefreshExtraCredits })}
          </span>
        </label>
      ) : null}
      {expired || execute.isError ? (
        <p role="alert">
          <span>
            {t(expired ? "ESTIMATE_EXPIRED" : errorKey(execute.error))}
          </span>
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="outline"
          aria-disabled={execute.isPending}
          onClick={() => {
            if (!execute.isPending) onClose();
          }}
        >
          <span>{t("cancel")}</span>
        </Button>
        {expired || execute.isError || estimate.isError ? (
          <Button onClick={() => changeOptions({})}>
            <span>{t("retryQuote")}</span>
          </Button>
        ) : null}
        {quote?.status === "ready" ? (
          <Button
            aria-disabled={
              blocked ||
              expired ||
              execute.isError ||
              execute.isPending ||
              estimate.isFetching ||
              (force && !forceConfirmed)
            }
            onClick={() => {
              if (!expired && (!force || forceConfirmed)) submit();
            }}
          >
            <span>{t("confirm", { credits: quote.estimatedCredits })}</span>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
