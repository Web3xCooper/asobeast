"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import type { AppTweakFusedValue, AppTweakRankValue } from "@asobeast/shared";
import { useAuth } from "@/components/auth/use-auth";
import { Button } from "@/components/ui/button";
import { appTweakApi } from "@/lib/api/apptweak";
import { formatDay } from "@/lib/format";
import { invalidateAppTweak } from "@/lib/queries";
import { errorKey } from "./model";

type Value = number | AppTweakRankValue;

export function SourceMarks({
  value,
}: {
  value: AppTweakFusedValue<Value> | undefined;
}) {
  const t = useTranslations("apptweak");
  const locale = useLocale();
  if (!value) return null;
  const external =
    value.source === "apptweak_gap_fill" || value.source === "apptweak_override"
      ? value.source
      : null;
  if (!external && !value.nativeMissing) return null;
  return (
    <span className="flex flex-wrap gap-1 text-tick text-muted-foreground">
      {value.nativeMissing ? (
        <span className="rounded-full border px-2">{t("nativeMissing")}</span>
      ) : null}
      {external ? (
        <span className="rounded-full border px-2">{t(external)}</span>
      ) : null}
      {external && value.dataDate ? (
        <span>{t("utcDay", { day: formatDay(value.dataDate, locale) })}</span>
      ) : null}
      {external && value.stale ? (
        <span className="rounded-full border px-2">{t("stale")}</span>
      ) : null}
    </span>
  );
}

export function FusedValue({ value }: { value: AppTweakFusedValue<Value> }) {
  const t = useTranslations("apptweak");
  const locale = useLocale();
  const display = (entry: Value | null) =>
    entry === null
      ? t("unknown")
      : typeof entry === "number"
        ? entry
        : entry.state === "ranked"
          ? entry.position
          : t(entry.state);
  const sides = [
    ["native", value.nativeValue, value.nativeDataDate],
    ["name", value.appTweakValue, value.appTweakDataDate],
  ] as const;
  return (
    <div className="space-y-1">
      <p className="text-dense">
        <span className="text-muted-foreground">{t("effectiveValue")}</span>
        {": "}
        <span className="font-semibold tabular-nums">
          {display(value.value)}
        </span>
      </p>
      <dl className="grid grid-cols-2 gap-x-2 text-dense">
        {sides.map(([source, entry, day]) => (
          <div key={source}>
            <dt className="text-tick text-muted-foreground">
              <span>{t(source)}</span>
            </dt>
            <dd className="space-y-0.5">
              <span className="font-medium tabular-nums">{display(entry)}</span>
              {day ? (
                <span className="block text-tick text-muted-foreground">
                  {t("utcDay", { day: formatDay(day, locale) })}
                </span>
              ) : null}
              {source === "name" && value.appTweakStale ? (
                <span className="block text-tick">{t("stale")}</span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
      <SourceMarks value={value} />
    </div>
  );
}

export function CalibrationValue({
  appId,
  value,
  label,
}: {
  appId: string;
  value: AppTweakFusedValue<Value>;
  label: string;
}) {
  const t = useTranslations("apptweak");
  const { isOwner } = useAuth();
  const client = useQueryClient();
  const override = value.override;
  const snapshotId = value.appTweakSnapshotId;
  const usable =
    value.appTweakValue !== null &&
    (typeof value.appTweakValue === "number" ||
      value.appTweakValue.state !== "no_data");
  const action = useMutation({
    mutationFn: async (
      operation: { snapshotId: string } | { overrideId: string },
    ) => {
      if ("snapshotId" in operation) await appTweakApi.adopt(operation);
      else await appTweakApi.restore(operation.overrideId);
      invalidateAppTweak(client, [appId]);
    },
  });
  const operation = override
    ? { overrideId: override.id }
    : snapshotId && usable
      ? { snapshotId }
      : null;
  const pending =
    action.isPending ||
    (action.isSuccess &&
      Boolean(
        action.variables &&
        operation &&
        ("overrideId" in action.variables
          ? "overrideId" in operation
          : "snapshotId" in operation),
      ));
  return (
    <div className="space-y-2 rounded-md border p-3">
      <p className="font-medium">
        <span>{label}</span>
      </p>
      <FusedValue value={value} />
      {isOwner && operation ? (
        <Button
          variant="outline"
          size="sm"
          aria-disabled={pending}
          onClick={() => {
            if (!pending) action.mutate(operation);
          }}
        >
          <span>{t(override ? "restore" : "adopt")}</span>
        </Button>
      ) : null}
      {action.isError ? (
        <p role="alert">
          <span>{t(errorKey(action.error))}</span>
        </p>
      ) : null}
    </div>
  );
}
