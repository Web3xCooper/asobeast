"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  canEditWorkspaceBranding,
  WORKSPACE_BRAND_NAME_MAX,
  WORKSPACE_LOGO_MAX_BYTES,
  WORKSPACE_LOGO_TYPES,
  workspaceLogoType,
} from "@asobeast/shared";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth/use-auth";
import {
  failedRead,
  InlineQueryError,
} from "@/components/layout/InlineQueryError";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  resetWorkspaceBranding,
  saveWorkspaceBranding,
} from "@/lib/api/workspace-branding";
import { PRODUCT_NAME } from "@/lib/brand";
import { workspaceBrandingOptions } from "@/lib/queries";
import { useSingleFlight } from "@/lib/single-flight";
import { PanelBody, SettingsPanel } from "./SettingsPanel";

export function WorkspaceBrandingCard({
  workspaceId,
}: {
  workspaceId?: string;
}) {
  const { user } = useAuth();
  if (
    !user ||
    (workspaceId === undefined && !canEditWorkspaceBranding(user.role))
  )
    return null;
  return (
    <BrandingEditor
      key={workspaceId ?? user.id}
      viewerId={user.id}
      workspaceId={workspaceId}
    />
  );
}

function BrandingEditor({
  viewerId,
  workspaceId,
}: {
  viewerId: string;
  workspaceId?: string;
}) {
  const t = useTranslations("workspace.branding");
  const key = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const client = useQueryClient();
  const options = workspaceBrandingOptions(viewerId, workspaceId);
  const read = useQuery(options);
  const [draft, setDraft] = useState<string | null>(null);
  const [logo, setLogo] = useState<File | null>(null);
  const [invalid, setInvalid] = useState<"invalidLogo" | "largeLogo" | null>(
    null,
  );
  const [checking, setChecking] = useState(false);
  const name = draft ?? read.data?.name ?? "";
  const cleanName = name.trim();
  const emptyName = draft !== null && cleanName.length === 0;
  const changedName = draft !== null && cleanName !== (read.data?.name ?? "");

  const mutation = useMutation({
    mutationFn: (action: "save" | "reset") =>
      action === "reset"
        ? resetWorkspaceBranding(workspaceId)
        : saveWorkspaceBranding(
            changedName ? { name: cleanName } : {},
            logo,
            workspaceId,
          ),
    onSuccess: (data, action) => {
      client.setQueryData(options.queryKey, data);
      if (workspaceId !== undefined)
        void client.invalidateQueries(workspaceBrandingOptions(viewerId));
      setDraft(null);
      setLogo(null);
      setInvalid(null);
      if (fileInput.current) fileInput.current.value = "";
      toast.success(t(action === "reset" ? "restored" : "saved"));
    },
    onError: () => toast.error(t("writeFailed")),
  });
  const mutateOnce = useSingleFlight(mutation);
  const busy = checking || mutation.isPending;
  const canSave =
    !busy && !invalid && !emptyName && (changedName || logo !== null);
  const canReset = !busy && Boolean(read.data?.name || read.data?.logo);

  async function chooseLogo(file: File | undefined) {
    setLogo(null);
    setInvalid(null);
    if (!file) return;
    if (file.size > WORKSPACE_LOGO_MAX_BYTES) {
      setInvalid("largeLogo");
      return;
    }
    setChecking(true);
    try {
      const type = workspaceLogoType(
        new Uint8Array(await file.slice(0, 12).arrayBuffer()),
      );
      if (!type || file.type !== type) setInvalid("invalidLogo");
      else setLogo(file);
    } catch {
      setInvalid("invalidLogo");
    } finally {
      setChecking(false);
    }
  }

  return (
    <SettingsPanel title={t("title")} as="h2">
      <PanelBody>
        {failedRead(read) ? (
          <InlineQueryError read={read} message={t("readFailed")} />
        ) : null}
        {read.data ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (canSave) mutateOnce("save");
            }}
          >
            <div className="flex items-center gap-3">
              <Image
                src={read.data.logo ?? "/brand/mark.png"}
                unoptimized={Boolean(read.data.logo)}
                alt=""
                width={40}
                height={40}
                className="size-10 shrink-0 rounded-md object-contain"
              />
              <span dir="auto" translate="no" className="min-w-0 truncate">
                {read.data.name ?? PRODUCT_NAME}
              </span>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${key}-name`}>{t("name")}</Label>
              <Input
                id={`${key}-name`}
                dir="auto"
                value={name}
                placeholder={PRODUCT_NAME}
                maxLength={WORKSPACE_BRAND_NAME_MAX}
                aria-invalid={emptyName}
                aria-describedby={emptyName ? `${key}-name-error` : undefined}
                readOnly={busy}
                onChange={(event) => setDraft(event.target.value)}
              />
              {emptyName ? (
                <p
                  id={`${key}-name-error`}
                  className="text-caption text-destructive"
                >
                  {t("emptyName")}
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${key}-logo`}>{t("logo")}</Label>
              <Input
                id={`${key}-logo`}
                ref={fileInput}
                type="file"
                accept={WORKSPACE_LOGO_TYPES.join(",")}
                aria-disabled={busy}
                aria-invalid={invalid !== null}
                aria-describedby={`${key}-logo-help`}
                onClick={(event) => {
                  if (busy) event.preventDefault();
                }}
                onChange={(event) => void chooseLogo(event.target.files?.[0])}
              />
              <p
                id={`${key}-logo-help`}
                className="text-caption text-muted-foreground"
              >
                {t("logoHelp")}
              </p>
              {invalid ? (
                <p role="alert" className="text-caption text-destructive">
                  {t(invalid)}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="outline" aria-disabled={!canSave}>
                <span>{t("save")}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                aria-disabled={!canReset}
                onClick={() => {
                  if (canReset) mutateOnce("reset");
                }}
              >
                <span>{t("reset")}</span>
              </Button>
            </div>
          </form>
        ) : read.isPending ? (
          <p role="status" className="text-caption text-muted-foreground">
            {t("loading")}
          </p>
        ) : null}
      </PanelBody>
    </SettingsPanel>
  );
}
