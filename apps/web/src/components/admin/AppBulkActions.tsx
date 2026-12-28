"use client";

import { useId, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ADMIN_APP_NAME_MAX,
  REVIEW_REPLY_GUIDELINES_MAX,
  SUPPORT_REASON_MAX_LENGTH,
  SUPPORT_REASON_MIN_LENGTH,
  type AdminApp,
  type AdminAppChanges,
  type AdminAppFailure,
} from "@asobeast/shared";
import {
  closeUnlessPending,
  ConfirmActionFooter,
} from "@/components/ConfirmActionFooter";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  nextSupportReason,
  supportActionRequest,
  supportReasonLength,
  supportReasonReady,
} from "@/lib/admin-support";
import { useAdminText } from "@/lib/admin-text";
import { ApiError, bulkDeleteApps, bulkEditApps } from "@/lib/api";
import { useCloseFocusHandoff } from "@/lib/focus-handoff";
import { invalidateAdminApps } from "@/lib/queries";
import { useSingleFlight } from "@/lib/single-flight";
import { appChanges } from "./app-bulk";

interface Report {
  summary: string;
  failed: AdminAppFailure[];
}

export function AppBulkActions({
  apps,
  clear,
}: {
  apps: AdminApp[];
  clear: () => void;
}) {
  const { t, n } = useAdminText();
  const [report, setReport] = useState<Report | null>(null);
  const result = useRef<HTMLDivElement>(null);
  const done = (next: Report) => {
    setReport(next);
    clear();
    return result.current;
  };

  return (
    <>
      {apps.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
          <span className="me-auto text-dense font-medium" aria-live="polite">
            {t("bulk.selected", { count: n(apps.length) })}
          </span>
          <AppBulkDialog action="edit" apps={apps} done={done} />
          <AppBulkDialog action="delete" apps={apps} done={done} />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setReport(null);
              clear();
              result.current
                ?.closest("[data-app-list]")
                ?.querySelector<HTMLButtonElement>('thead [role="checkbox"]')
                ?.focus();
            }}
          >
            {t("bulk.clear")}
          </Button>
        </div>
      )}
      <div
        ref={result}
        tabIndex={-1}
        role="status"
        className="empty:hidden rounded-md text-dense"
      >
        {report && !apps.length && (
          <div className="flex flex-col gap-2 rounded-lg border p-3">
            <span className="font-medium">{report.summary}</span>
            {report.failed.length > 0 && (
              <ul className="max-h-44 overflow-auto text-caption text-destructive">
                {report.failed.map(({ id, reason }) => (
                  <li key={id} className="wrap-anywhere">
                    {t(`bulk.${reason}`, { id })}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function AppBulkDialog({
  action,
  apps,
  done,
}: {
  action: "edit" | "delete";
  apps: AdminApp[];
  done: (result: Report) => HTMLElement | null;
}) {
  const { t, n } = useAdminText();
  const queryClient = useQueryClient();
  const { handOff, onCloseAutoFocus } = useCloseFocusHandoff();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<AdminAppChanges>({});
  const [reason, setReason] = useState("");
  const reasonId = useId();
  const hintId = useId();
  const changes = appChanges(draft);
  const deleting = action === "delete";
  const blocked = !supportReasonReady(reason) || (!deleting && !changes);
  const mutation = useMutation({
    mutationFn: async () => {
      const request = {
        ...supportActionRequest(reason),
        appIds: apps.map((app) => app.id),
      };
      if (deleting) return bulkDeleteApps(request);
      if (!changes) throw new Error(t("bulk.choose"));
      return bulkEditApps({ ...request, changes });
    },
    onSuccess: (response) => {
      const count =
        "deletedCount" in response
          ? response.deletedCount
          : response.updatedCount;
      const { failed } = response;
      const summary = t(`bulk.${action}.done`, {
        count: n(count),
        failed: n(failed.length),
      });
      handOff(done({ summary, failed }));
      setOpen(false);
      invalidateAdminApps(queryClient);
    },
    onError: () => invalidateAdminApps(queryClient),
  });
  const pending = mutation.isPending;
  const send = useSingleFlight(mutation);
  const error = mutation.error;
  return (
    <AlertDialog
      open={open}
      onOpenChange={closeUnlessPending(pending, (next) => {
        if (next) {
          setReason("");
          setDraft({});
          mutation.reset();
        }
        setOpen(next);
      })}
    >
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={deleting ? "text-destructive" : undefined}
        >
          {t(`bulk.${action}.open`)}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain px-1 py-1">
          <AlertDialogHeader className="shrink-0">
            <AlertDialogTitle>
              {t(`bulk.${action}.title`, { count: n(apps.length) })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t(`bulk.${action}.body`)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="max-h-28 shrink-0 overflow-auto rounded-md bg-muted p-2 text-caption">
            {apps.slice(0, 5).map((app) => (
              <li key={app.id} className="wrap-anywhere">
                {t("bulk.preview", {
                  name: app.name ?? app.storeAppId,
                  workspace: app.workspaceName,
                })}
              </li>
            ))}
            {apps.length > 5 && (
              <li>{t("bulk.more", { count: n(apps.length - 5) })}</li>
            )}
          </ul>
          {!deleting && (
            <EditFields draft={draft} change={setDraft} pending={pending} />
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor={reasonId}>{t("table.reason")}</Label>
            <Textarea
              id={reasonId}
              dir="auto"
              value={reason}
              readOnly={pending}
              aria-describedby={hintId}
              onChange={(event) =>
                setReason(nextSupportReason(reason, event.target.value))
              }
            />
            <div
              id={hintId}
              className="flex justify-between gap-3 text-caption text-muted-foreground"
            >
              <span>
                {t("actions.hint", { min: n(SUPPORT_REASON_MIN_LENGTH) })}
              </span>
              <span className="numeric shrink-0">
                {t("actions.length", {
                  used: n(supportReasonLength(reason)),
                  max: n(SUPPORT_REASON_MAX_LENGTH),
                })}
              </span>
            </div>
          </div>
          {error && (
            <p role="alert" className="text-dense text-destructive">
              {error instanceof ApiError && error.envelope.statusCode === 400
                ? error.envelope.message
                : t("bulk.failed")}
            </p>
          )}
        </div>
        <ConfirmActionFooter
          pending={pending}
          variant={deleting ? "destructive" : "default"}
          label={t(`bulk.${action}.confirm`)}
          pendingLabel={t(`bulk.${action}.pending`)}
          blocked={blocked}
          onConfirm={() => send()}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}

function EditFields({
  draft,
  change,
  pending,
}: {
  draft: AdminAppChanges;
  change: (next: AdminAppChanges) => void;
  pending: boolean;
}) {
  const { t, n } = useAdminText();
  const prefix = useId();
  return (
    <div className="flex flex-col gap-3">
      {(["name", "replyGuidelines"] as const).map((field) => {
        const value = draft[field];
        const enabled = value !== undefined;
        const limit =
          field === "name" ? ADMIN_APP_NAME_MAX : REVIEW_REPLY_GUIDELINES_MAX;
        const id = prefix + field;
        const input = {
          value: value ?? "",
          readOnly: pending,
          "aria-label": t(`bulk.${field}`),
          "aria-describedby": id + "-hint",
          "aria-invalid": enabled && !appChanges({ [field]: value }),
        };
        return (
          <div key={field} className="flex flex-col gap-2">
            <Label htmlFor={id}>
              <Checkbox
                id={id}
                checked={enabled}
                disabled={pending}
                onCheckedChange={(checked) =>
                  change({ ...draft, [field]: checked ? "" : undefined })
                }
              />
              <span>{t(`bulk.${field}`)}</span>
            </Label>
            {enabled && (
              <>
                {field === "name" ? (
                  <Input
                    {...input}
                    onChange={(event) =>
                      change({ ...draft, name: event.target.value })
                    }
                  />
                ) : (
                  <Textarea
                    {...input}
                    dir="auto"
                    onChange={(event) =>
                      change({ ...draft, replyGuidelines: event.target.value })
                    }
                  />
                )}
                <span
                  id={id + "-hint"}
                  className="text-caption text-muted-foreground"
                >
                  {t(`bulk.${field}Hint`, { limit: n(limit) })}
                </span>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
