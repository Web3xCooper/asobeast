"use client";

import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Upload } from "lucide-react";
import {
  APPTWEAK_CSV_BYTES,
  APPTWEAK_CSV_MAX_FILES,
  type AppTweakCsvPreview,
  type AppTweakCsvConfirmation,
} from "@asobeast/shared";
import { useAuth } from "@/components/auth/use-auth";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { appTweakApi } from "@/lib/api/apptweak";
import { ApiError } from "@/lib/api/client";
import { formatCountryForLocale, formatNumber } from "@/lib/format";
import { useSingleFlight } from "@/lib/single-flight";
import { invalidateAppTweak, invalidateKeywordImport } from "@/lib/queries";
import { errorKey } from "./model";

export function CsvSummary({ preview }: { preview: AppTweakCsvPreview }) {
  const t = useTranslations("apptweak");
  const locale = useLocale();
  return (
    <div className="min-w-0 space-y-3 text-dense">
      <p role="status" className="font-medium tabular-nums">
        <span>
          {t("csvTotals", {
            app: preview.storeAppId,
            metrics: formatNumber(preview.metrics, locale),
            ranks: formatNumber(preview.rankings, locale),
            suggestions: formatNumber(preview.suggestions, locale),
            credits: preview.estimatedCredits,
          })}
        </span>
      </p>
      <ul className="max-h-[35dvh] divide-y overflow-auto rounded-lg border px-3">
        {preview.files.map((file, index) => (
          <li key={index} className="space-y-1 py-3 wrap-anywhere">
            <p className="font-medium">
              <span dir="auto">{file.name}</span>
            </p>
            <p className="text-muted-foreground">
              <span>{t(`csvCategories.${file.category}`)}</span>
            </p>
            {file.skipped ? (
              <span>{t("csvSkipped")}</span>
            ) : (
              <>
                <p>
                  <span>
                    {file.markets.length
                      ? t("csvRows", {
                          metrics: formatNumber(file.metrics, locale),
                          ranks: formatNumber(file.rankings, locale),
                          suggestions: formatNumber(file.suggestions, locale),
                          words: formatNumber(file.newKeywords, locale),
                        })
                      : t("csvEmpty")}
                  </span>
                </p>
                {file.markets.map((market, i) => (
                  <span
                    key={i}
                    className="me-2 inline-block rounded-md bg-muted px-2 py-1 text-tick"
                  >
                    {t("marketOption", {
                      country: formatCountryForLocale(market.country, locale),
                      language: market.language,
                      device: t(market.device),
                    })}
                  </span>
                ))}
                {file.ignoredRows ? (
                  <p className="text-muted-foreground">
                    <span>
                      {t("csvIgnored", {
                        count: formatNumber(file.ignoredRows, locale),
                      })}
                    </span>
                  </p>
                ) : null}
                {file.ignoredColumns.length ? (
                  <details className="text-muted-foreground">
                    <summary>
                      <span>
                        {t("csvColumns", {
                          count: formatNumber(
                            file.ignoredColumns.length,
                            locale,
                          ),
                        })}
                      </span>
                    </summary>
                    <span>{file.ignoredColumns.join(", ")}</span>
                  </details>
                ) : null}
              </>
            )}
          </li>
        ))}
      </ul>
      {preview.overQuota ? (
        <p>
          <span>
            {t("csvQuota", { count: formatNumber(preview.overQuota, locale) })}
          </span>
        </p>
      ) : null}
    </div>
  );
}

function CsvForm({
  appId,
  onBusy,
}: {
  appId: string;
  onBusy: (value: boolean) => void;
}) {
  const t = useTranslations("apptweak");
  const locale = useLocale();
  const client = useQueryClient();
  const picker = useRef<HTMLInputElement>(null);
  const [track, setTrack] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const preview = useMutation({
    mutationFn: (files: File[]) => appTweakApi.csvPreview({ appId }, files),
    gcTime: 0,
  });
  const execute = useMutation({
    mutationFn: (input: AppTweakCsvConfirmation) =>
      appTweakApi.csvImport(input, preview.variables ?? []),
    onMutate: () => onBusy(true),
    onSettled: () => onBusy(false),
    onSuccess: () => {
      invalidateAppTweak(client);
      invalidateKeywordImport(client, appId);
    },
  });
  const submit = useSingleFlight(execute);
  const error = execute.error ?? preview.error;
  const busy = preview.isPending || execute.isPending;
  function select(selection: FileList | null) {
    if (busy || !selection?.length) return;
    const files = Array.from(selection);
    const refused =
      files.length > APPTWEAK_CSV_MAX_FILES ||
      files.reduce((n, file) => n + file.size, 0) > APPTWEAK_CSV_BYTES ||
      !(
        files.every((file) => /\.csv$/i.test(file.name)) ||
        (files.length === 1 && /\.zip$/i.test(files[0].name))
      );
    setTrack(false);
    setInvalid(refused);
    execute.reset();
    preview.reset();
    if (!refused) preview.mutate(files);
  }
  const data = preview.data;
  const ready =
    data &&
    data.metrics + data.rankings + data.suggestions > 0 &&
    !busy &&
    !execute.isSuccess;
  return (
    <div className="min-w-0 space-y-4">
      <input
        hidden
        ref={picker}
        type="file"
        multiple
        accept=".csv,.zip"
        onChange={(event) => {
          select(event.target.files);
          event.target.value = "";
        }}
      />
      <button
        type="button"
        aria-disabled={busy}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          select(event.dataTransfer.files);
        }}
        onClick={() => {
          if (!busy) picker.current?.click();
        }}
        className="flex w-full flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-4 text-dense hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Upload aria-hidden className="size-5" />
        <span>{t(preview.isPending ? "csvReading" : "csvChoose")}</span>
        <span className="text-tick text-muted-foreground">{t("csvLimit")}</span>
      </button>
      {data ? (
        <>
          <CsvSummary preview={data} />
          {data.newKeywords ? (
            <label className="flex items-start gap-2 text-dense">
              <input
                type="checkbox"
                checked={track}
                disabled={busy || execute.isSuccess}
                onChange={(event) => setTrack(event.target.checked)}
                className="mt-1 accent-primary"
              />
              <span>
                {t("csvTrack", {
                  count: formatNumber(data.newKeywords, locale),
                })}
              </span>
            </label>
          ) : null}
        </>
      ) : null}
      {invalid || preview.isError || execute.isError ? (
        <p role="alert" className="text-dense text-destructive">
          <span>
            {t(
              invalid ||
                (error instanceof ApiError && error.envelope.statusCode === 413)
                ? "INVALID_CSV"
                : errorKey(error),
            )}
          </span>
        </p>
      ) : null}
      {execute.data ? (
        <p role="status" className="text-dense">
          <span>
            {t("csvDone", {
              count: formatNumber(execute.data.tracked, locale),
            })}
          </span>
        </p>
      ) : null}
      <div className="flex justify-end">
        <Button
          type="button"
          aria-disabled={!ready}
          onClick={() => {
            if (ready && data)
              submit({
                appId,
                previewId: data.previewId,
                trackKeywords: track,
              });
          }}
        >
          <span>{t(execute.isPending ? "csvSaving" : "csvConfirm")}</span>
        </Button>
      </div>
    </div>
  );
}

export function CsvImportDialog({
  appId,
  ownerWhileLoading = false,
}: {
  appId: string;
  ownerWhileLoading?: boolean;
}) {
  const t = useTranslations("apptweak");
  const auth = useAuth();
  const isOwner = auth.isLoading ? ownerWhileLoading : auth.isOwner;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!isOwner) return null;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline">
          <Upload aria-hidden />
          <span>{t("csvTitle")}</span>
        </Button>
      </DialogTrigger>
      {open ? (
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogTitle>
            <span>{t("csvTitle")}</span>
          </DialogTitle>
          <DialogDescription>
            <span>{t("csvIntro")}</span>
          </DialogDescription>
          <CsvForm key={appId} appId={appId} onBusy={setBusy} />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
