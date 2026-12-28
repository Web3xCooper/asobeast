"use client";

import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  APPTWEAK_METRICS,
  type AppTweakBudgetResponse,
  type AppTweakBudgetSettings,
  type AppTweakBudgetUpdateRequest,
  type AppTweakConnection,
} from "@asobeast/shared";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  InlineQueryError,
  failedRead,
} from "@/components/layout/InlineQueryError";
import { LocalTime } from "@/components/layout/LocalTime";
import { appTweakApi } from "@/lib/api/apptweak";
import {
  appTweakBudgetOptions,
  appTweakConnectionOptions,
  invalidateAppTweak,
} from "@/lib/queries";
import { useAppTweakAccess } from "./RefreshButton";
import { capability, errorKey, isCredits } from "./model";
import { ImportDialog } from "./ImportDialog";
import { UsageLedger } from "./UsageLedger";

const creditFields = [
  "perRequestCredits",
  "dailyCredits",
  "monthlyCredits",
  "minimumBalanceCredits",
] as const;
const integerFields = [
  "dailyWarningPercent",
  "keywordMetricsTtlSeconds",
  "keywordRankingsTtlSeconds",
  "keywordSuggestionsTtlSeconds",
  "emptyResultTtlSeconds",
] as const;

function BudgetForm({
  settings,
  onSave,
  busy,
}: {
  settings: AppTweakBudgetSettings;
  onSave: (update: AppTweakBudgetUpdateRequest) => void;
  busy: boolean;
}) {
  const t = useTranslations("apptweak");
  const [invalid, setInvalid] = useState(false);
  return (
    <form
      className="space-y-4 rounded-md border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const data = new FormData(event.currentTarget);
        const update: AppTweakBudgetUpdateRequest = {};
        for (const metric of APPTWEAK_METRICS)
          update[capability[metric]] = data.has(capability[metric]);
        for (const key of creditFields) {
          const value = String(data.get(key) ?? "").trim();
          if (key === "minimumBalanceCredits" && !value) update[key] = null;
          else if (isCredits(value)) update[key] = value;
          else {
            setInvalid(true);
            return;
          }
        }
        for (const key of integerFields) {
          const text = String(data.get(key) ?? "");
          const value = Number(text);
          if (
            !/^\d+$/.test(text) ||
            !Number.isSafeInteger(value) ||
            value < 1 ||
            (key === "dailyWarningPercent" && value > 100)
          ) {
            setInvalid(true);
            return;
          }
          update[key] = value;
        }
        setInvalid(false);
        onSave(update);
      }}
    >
      <h3 className="font-medium">
        <span>{t("settings")}</span>
      </h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {APPTWEAK_METRICS.map((metric) => (
          <label key={metric} className="flex gap-2 text-dense">
            <input
              type="checkbox"
              name={capability[metric]}
              defaultChecked={settings[capability[metric]]}
            />
            <span>{t(metric)}</span>
          </label>
        ))}
        {(["download", "revenue"] as const).map((key) => (
          <label
            key={key}
            className="flex gap-2 text-dense text-muted-foreground"
          >
            <input type="checkbox" disabled checked={false} />
            <span>{t(key)}</span>
          </label>
        ))}
        {creditFields.map((key) => (
          <label key={key} className="grid gap-1 text-dense">
            <span>{t(key)}</span>
            <Input
              name={key}
              inputMode="decimal"
              defaultValue={settings[key] ?? ""}
            />
          </label>
        ))}
        {integerFields.map((key) => (
          <label key={key} className="grid gap-1 text-dense">
            <span>{t(key)}</span>
            <Input
              name={key}
              inputMode="numeric"
              defaultValue={settings[key]}
            />
          </label>
        ))}
      </div>
      {invalid ? (
        <p role="alert" className="text-destructive">
          <span>{t("invalidBudget")}</span>
        </p>
      ) : null}
      <Button type="submit" aria-disabled={busy}>
        <span>{t("save")}</span>
      </Button>
    </form>
  );
}

function BudgetSummary({ budget }: { budget: AppTweakBudgetResponse }) {
  const t = useTranslations("apptweak");
  const daily =
    Number(budget.today.usedCredits) + Number(budget.today.reservedCredits);
  const month =
    Number(budget.month.usedCredits) + Number(budget.month.reservedCredits);
  const limit = Number(budget.settings.monthlyCredits);
  const threshold =
    (Number(budget.settings.dailyCredits) *
      budget.settings.dailyWarningPercent) /
    100;
  const figures = [
    ["balance", budget.balance?.remainingCredits ?? t("unknown")],
    ["today", budget.today.usedCredits],
    ["month", budget.month.usedCredits],
  ] as const;
  const progress = t("progress", {
    used: String(Number(month.toFixed(6))),
    limit: budget.settings.monthlyCredits,
  });
  return (
    <div className="space-y-3">
      <dl className="grid gap-3 sm:grid-cols-2">
        {figures.map(([key, value]) => (
          <div key={key}>
            <dt className="text-dense text-muted-foreground">
              <span>{t(key)}</span>
            </dt>
            <dd className="text-lg font-semibold tabular-nums">
              <span>{value}</span>
            </dd>
          </div>
        ))}
        <div>
          <dt className="text-dense text-muted-foreground">
            <span>{t("renewal")}</span>
          </dt>
          <dd>
            <LocalTime value={budget.balance?.nextRenewalAt ?? null} />
          </dd>
        </div>
      </dl>
      <div className="space-y-1">
        <p className="text-dense">
          <span>{progress}</span>
        </p>
        <progress
          aria-label={progress}
          className="h-2 w-full"
          value={limit === 0 ? Number(month > 0) : Math.min(month / limit, 1)}
          max={1}
        />
      </div>
      {daily >= threshold ? (
        <p role="status" className="rounded-md border p-2 text-dense">
          <span>{t("warning")}</span>
        </p>
      ) : null}
    </div>
  );
}

function ConnectionControls({
  connection,
}: {
  connection: AppTweakConnection | null;
}) {
  const t = useTranslations("apptweak");
  const client = useQueryClient();
  const token = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [purge, setPurge] = useState(false);
  const [disconnected, setDisconnected] = useState(false);
  const action = useMutation({
    mutationFn: async (kind: "connect" | "verify" | "disconnect") =>
      kind === "disconnect"
        ? appTweakApi.disconnect({ deleteData: purge })
        : kind === "verify"
          ? appTweakApi.verify()
          : appTweakApi.connect({
              apiToken: token.current?.value.trim() ?? "",
            }),
    onSuccess: (result) => {
      client.setQueryData(appTweakConnectionOptions.queryKey, {
        available: true,
        connection: result ?? null,
      });
      if (token.current) token.current.value = "";
      setDisconnected(!result);
      setOpen(false);
      setPurge(false);
      invalidateAppTweak(client);
    },
  });
  return (
    <div className="space-y-3">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!action.isPending) action.mutate("connect");
        }}
      >
        <label className="grid flex-1 gap-1 text-dense">
          <span>{t("token")}</span>
          <Input
            ref={token}
            type="password"
            autoComplete="new-password"
            required
          />
        </label>
        <Button type="submit" aria-disabled={action.isPending}>
          <span>{t(connection ? "replace" : "connect")}</span>
        </Button>
      </form>
      {connection && connection.status !== "disconnected" ? (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            aria-disabled={action.isPending}
            onClick={() => {
              if (!action.isPending) action.mutate("verify");
            }}
          >
            <span>{t("verifySaved")}</span>
          </Button>
          <Dialog
            open={open}
            onOpenChange={(next) => {
              if (!action.isPending) {
                setOpen(next);
                setPurge(false);
              }
            }}
          >
            <DialogTrigger asChild>
              <Button variant="outline">
                <span>{t("disconnect")}</span>
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogTitle>
                <span>{t("disconnect")}</span>
              </DialogTitle>
              <DialogDescription>
                <span>{t("disconnectIntro")}</span>
              </DialogDescription>
              <label className="flex items-start gap-2 text-dense">
                <input
                  type="checkbox"
                  checked={purge}
                  onChange={(event) => setPurge(event.target.checked)}
                />
                <span>{t("purge")}</span>
              </label>
              {action.isError ? (
                <p role="alert">
                  <span>{t(errorKey(action.error))}</span>
                </p>
              ) : null}
              <Button
                variant="destructive"
                aria-disabled={action.isPending}
                onClick={() => {
                  if (!action.isPending) action.mutate("disconnect");
                }}
              >
                <span>{t("disconnect")}</span>
              </Button>
            </DialogContent>
          </Dialog>
        </div>
      ) : null}
      {action.isError && !open ? (
        <p role="alert">
          <span>{t(errorKey(action.error))}</span>
        </p>
      ) : null}
      {disconnected ? (
        <p role="status">
          <span>{t("revocation")}</span>
        </p>
      ) : null}
    </div>
  );
}

function OwnerSettings({
  connection,
}: {
  connection: AppTweakConnection | null;
}) {
  const t = useTranslations("apptweak");
  const client = useQueryClient();
  const budget = useQuery(appTweakBudgetOptions);
  const update = useMutation({
    mutationFn: appTweakApi.updateBudget,
    onSuccess: (result) => {
      client.setQueryData(appTweakBudgetOptions.queryKey, result);
    },
  });
  const settings = budget.data?.settings;
  return (
    <>
      {settings ? (
        <div className="space-y-2 rounded-md border p-3">
          <Button
            variant={settings.paidCallsPaused ? "outline" : "destructive"}
            aria-disabled={update.isPending}
            onClick={() => {
              if (!update.isPending)
                update.mutate({ paidCallsPaused: !settings.paidCallsPaused });
            }}
          >
            <span>{t(settings.paidCallsPaused ? "resume" : "pause")}</span>
          </Button>
          <p className="text-dense text-muted-foreground">
            <span>{t("pauseNote")}</span>
          </p>
        </div>
      ) : null}
      <ConnectionControls connection={connection} />
      {failedRead(budget) ? (
        <InlineQueryError message={t(errorKey(budget.error))} read={budget} />
      ) : null}
      {budget.data && settings ? (
        <>
          <BudgetSummary budget={budget.data} />
          <BudgetForm
            settings={settings}
            key={JSON.stringify({ ...settings, paidCallsPaused: undefined })}
            busy={update.isPending}
            onSave={(values) => update.mutate(values)}
          />
          {update.isError ? (
            <p role="alert">
              <span>{t(errorKey(update.error))}</span>
            </p>
          ) : null}
          {update.isSuccess ? (
            <p role="status">
              <span>{t("saved")}</span>
            </p>
          ) : null}
        </>
      ) : null}
      {connection?.status === "active" ? (
        <ImportDialog key={connection.id} />
      ) : null}
      <UsageLedger />
    </>
  );
}

export function AppTweakSettingsCard() {
  const t = useTranslations("apptweak");
  const { isOwner, connection } = useAppTweakAccess();
  const state = connection.data;
  const current = state?.connection ?? null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <span>{t("name")}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-dense text-muted-foreground">
          <span>{t("intro")}</span>
        </p>
        {failedRead(connection) ? (
          <InlineQueryError
            message={t(errorKey(connection.error))}
            read={connection}
          />
        ) : null}
        {!state && !connection.isError ? (
          <p>
            <span>{t("loading")}</span>
          </p>
        ) : null}
        {state ? (
          <>
            <p className="font-medium">
              <span>
                {t(
                  state.available
                    ? (current?.status ?? "disconnected")
                    : "unavailable",
                )}
              </span>
            </p>
            {current ? (
              <div className="space-y-1 text-dense text-muted-foreground">
                <p>
                  <span>
                    {t("fingerprint", { value: current.credentialFingerprint })}
                  </span>
                </p>
                <p>
                  <span>{t("verified")}</span>
                  {": "}
                  <LocalTime value={current.verifiedAt} />
                </p>
                <p>
                  <span>{t("synced")}</span>
                  {": "}
                  <LocalTime value={current.lastSyncedAt} />
                </p>
                {current.lastErrorCode ? (
                  <p>
                    <span>{t(current.lastErrorCode)}</span>
                  </p>
                ) : null}
              </div>
            ) : null}
            {!isOwner ? (
              <p>
                <span>{t("owner")}</span>
              </p>
            ) : state.available ? (
              <OwnerSettings connection={current} />
            ) : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
