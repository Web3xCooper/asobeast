"use client";

import {
  DEVELOPMENT_LOCALES,
  LOCALE_COOKIE,
  RELEASED_LOCALES,
  type Locale,
} from "@asobeast/shared";
import { Languages, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { updateTimePreference } from "@/lib/api";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const LANGUAGE_NAMES: Partial<Record<Locale, string>> = {
  en: "English",
  "zh-CN": "简体中文",
};

function useInterfaceLanguage(signedIn: boolean, notifyOnFailure = false) {
  const locale = useLocale();
  const t = useTranslations("common");
  const saving = useRef(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function select(value: string) {
    const next = RELEASED_LOCALES.find((candidate) => candidate === value);
    if (!next || next === locale || saving.current) return;

    saving.current = true;
    setPending(true);
    setFailed(false);
    try {
      if (signedIn) {
        await updateTimePreference({ locale: next });
      } else {
        const secure = window.location.protocol === "https:" ? "; Secure" : "";
        document.cookie = `${LOCALE_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
      }
      window.location.reload();
    } catch {
      saving.current = false;
      setPending(false);
      setFailed(true);
      if (notifyOnFailure) toast.error(t("languageSaveFailed"));
    }
  }

  return { locale, t, pending, failed, select };
}

export function InterfaceLanguageSelect({
  signedIn = false,
}: {
  signedIn?: boolean;
}) {
  const { locale, t, pending, failed, select } = useInterfaceLanguage(signedIn);
  const developmentLocale = DEVELOPMENT_LOCALES.find(
    (candidate) => candidate === locale,
  );

  return (
    <div className="text-label">
      <label className="flex flex-wrap items-center gap-2">
        <span>{t("interfaceLanguage")}</span>
        <select
          className="max-w-full rounded-md border bg-background px-2 py-1"
          value={locale}
          aria-disabled={pending || undefined}
          onChange={(event) => void select(event.currentTarget.value)}
        >
          {developmentLocale ? (
            <option value={developmentLocale}>{developmentLocale}</option>
          ) : null}
          {RELEASED_LOCALES.map((option) => (
            <option key={option} value={option} lang={option}>
              {LANGUAGE_NAMES[option]}
            </option>
          ))}
        </select>
      </label>
      {failed ? <p role="alert">{t("languageSaveFailed")}</p> : null}
    </div>
  );
}

export function InterfaceLanguageMenuItem() {
  const { locale, t, pending, failed, select } = useInterfaceLanguage(
    true,
    true,
  );

  return (
    <div
      role="group"
      aria-label={t("interfaceLanguage")}
      aria-busy={pending || undefined}
      className="flex flex-col gap-1 px-1.5 py-1 text-dense"
    >
      <div className="flex items-center gap-1.5">
        {pending ? (
          <Loader2
            aria-hidden="true"
            className="size-4 shrink-0 animate-spin"
          />
        ) : (
          <Languages aria-hidden="true" className="size-4 shrink-0" />
        )}
        <span>{t("interfaceLanguage")}</span>
      </div>
      <div className="grid grid-cols-2 gap-0.5 rounded-md border border-border bg-muted p-0.5">
        {RELEASED_LOCALES.map((option) => {
          const active = option === locale;
          return (
            <DropdownMenuItem
              key={option}
              role="menuitemradio"
              aria-checked={active}
              aria-disabled={pending || undefined}
              lang={option}
              textValue={LANGUAGE_NAMES[option]}
              className={cn(
                "justify-center py-1 text-center",
                active &&
                  "bg-background font-medium text-foreground shadow-sm ring-1 ring-border",
              )}
              onSelect={(event) => {
                event.preventDefault();
                void select(option);
              }}
            >
              {LANGUAGE_NAMES[option]}
            </DropdownMenuItem>
          );
        })}
      </div>
      {failed ? (
        <p role="alert" className="text-caption text-destructive">
          {t("languageSaveFailed")}
        </p>
      ) : null}
    </div>
  );
}
