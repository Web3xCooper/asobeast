"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import type { AppTweakImportItem } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  InlineQueryError,
  failedRead,
} from "@/components/layout/InlineQueryError";
import { appTweakApi } from "@/lib/api/apptweak";
import {
  appTweakImportWorkspacesOptions,
  appsOptions,
  invalidateAppTweak,
} from "@/lib/queries";
import { errorKey } from "./model";

function parentAvailable(
  item: AppTweakImportItem,
  items: AppTweakImportItem[],
  selected: Set<string>,
) {
  if (item.kind === "app") return true;
  const parent = items.find((entry) => entry.itemId === item.parentItemId);
  return (
    parent?.kind === "app" &&
    (parent.existingAppId !== null || selected.has(parent.itemId))
  );
}

function ImportForm({ onBusy }: { onBusy: (busy: boolean) => void }) {
  const t = useTranslations("apptweak");
  const client = useQueryClient();
  const [workspace, setWorkspace] = useState("");
  const [checked, setChecked] = useState<string[]>([]);
  const workspaces = useQuery(appTweakImportWorkspacesOptions);
  const preview = useMutation({ mutationFn: appTweakApi.importPreview });
  const execute = useMutation({
    mutationFn: appTweakApi.import,
    onMutate: () => onBusy(true),
    onSettled: () => onBusy(false),
    onSuccess: (result) => {
      void client.invalidateQueries({ queryKey: appsOptions.queryKey });
      invalidateAppTweak(
        client,
        result.items.flatMap((item) => (item.appId ? [item.appId] : [])),
      );
    },
  });
  const items = preview.data?.items ?? [];
  const selected = new Set(checked);
  const eligible = items.filter(
    (item) =>
      item.status === "ready" &&
      selected.has(item.itemId) &&
      parentAvailable(item, items, selected),
  );
  const slots = preview.data?.remainingKeywordSlots;
  const over =
    slots != null &&
    eligible.filter((item) => item.kind === "keyword").length > slots;
  const busy = preview.isPending || execute.isPending;
  const result = new Map(
    execute.data?.items.map((item) => [item.itemId, item.status]),
  );
  return (
    <div className="space-y-3">
      {failedRead(workspaces) ? (
        <InlineQueryError
          message={t(errorKey(workspaces.error))}
          read={workspaces}
        />
      ) : null}
      <label className="grid gap-1 text-dense">
        <span>{t("workspace")}</span>
        <select
          className="rounded-md border bg-background p-2"
          value={workspace}
          disabled={busy}
          onChange={(event) => {
            setWorkspace(event.target.value);
            preview.reset();
            execute.reset();
            setChecked([]);
          }}
        >
          <option value="">{t("choose")}</option>
          {workspaces.data?.workspaces.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <Button
        variant="outline"
        aria-disabled={!workspace || busy}
        onClick={() => {
          if (workspace && !busy) {
            execute.reset();
            setChecked([]);
            preview.mutate({ appTweakWorkspaceId: workspace });
          }
        }}
      >
        <span>{t("preview")}</span>
      </Button>
      {preview.data ? (
        <>
          <p className="text-dense">
            <span>
              {t("keywordSlots", {
                slots: slots == null ? t("unlimited") : String(slots),
              })}
            </span>
          </p>
          <ul className="max-h-72 divide-y overflow-y-auto rounded-md border">
            {items.map((item) => {
              const parentReady = parentAvailable(item, items, selected);
              const status = result.get(item.itemId) ?? item.status;
              return (
                <li key={item.itemId} className="p-2 text-dense">
                  <label className="flex gap-2">
                    <input
                      type="checkbox"
                      checked={selected.has(item.itemId) && parentReady}
                      disabled={
                        busy ||
                        Boolean(execute.data) ||
                        item.status !== "ready" ||
                        !parentReady
                      }
                      onChange={(event) =>
                        setChecked((previous) =>
                          event.target.checked
                            ? [...previous, item.itemId]
                            : previous.filter(
                                (id) =>
                                  id !== item.itemId &&
                                  !items.some(
                                    (child) =>
                                      child.itemId === id &&
                                      child.kind !== "app" &&
                                      child.parentItemId === item.itemId,
                                  ),
                              ),
                        )
                      }
                    />
                    <span className="min-w-0 break-words">
                      <span>{item.name}</span>
                      {" · "}
                      <span>{t(item.kind)}</span>
                      {" · "}
                      <span>{t(status)}</span>
                      {" · "}
                      <span>{item.sourceCountry}</span>
                      {item.sourceLanguage ? <> {item.sourceLanguage}</> : null}
                      {!parentReady && item.status === "ready" ? (
                        <span className="block text-muted-foreground">
                          {t("importParent")}
                        </span>
                      ) : null}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          {over ? (
            <p role="alert">
              <span>{t("IMPORT_SELECTION_INVALID")}</span>
            </p>
          ) : null}
          <Button
            aria-disabled={
              !eligible.length || over || busy || Boolean(execute.data)
            }
            onClick={() => {
              if (
                !preview.data ||
                !eligible.length ||
                over ||
                busy ||
                execute.data
              )
                return;
              execute.mutate({
                connectionId: preview.data.connectionId,
                appTweakWorkspaceId: preview.data.appTweakWorkspaceId,
                itemIds: eligible.map((item) => item.itemId),
              });
            }}
          >
            <span>{t("importConfirm")}</span>
          </Button>
        </>
      ) : null}
      {preview.isError || execute.isError ? (
        <p role="alert">
          <span>{t(errorKey(execute.error ?? preview.error))}</span>
        </p>
      ) : null}
    </div>
  );
}

export function ImportDialog({ label }: { label?: string }) {
  const t = useTranslations("apptweak");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          <span>{label ?? t("importTitle")}</span>
        </Button>
      </DialogTrigger>
      {open ? (
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogTitle>
            <span>{t("importTitle")}</span>
          </DialogTitle>
          <DialogDescription>
            <span>{t("importIntro")}</span>
          </DialogDescription>
          <ImportForm onBusy={setBusy} />
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
