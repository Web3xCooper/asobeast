"use client";

import {
  DEVELOPMENT_LOCALES,
  LOCALE_COOKIE,
  RELEASED_LOCALES,
  type Locale,
} from "@asobeast/shared";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { updateTimePreference } from "@/lib/api";

const LANGUAGE_NAMES: Partial<Record<Locale, string>> = {
  en: "English",
  "zh-CN": "简体中文",
};

export function InterfaceLanguageSelect({
  signedIn = false,
}: {
  signedIn?: boolean;
}) {
  const locale = useLocale();
  const developmentLocale = DEVELOPMENT_LOCALES.find(
    (candidate) => candidate === locale,
  );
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
    }
  }

  return (
    <div className="text-label">
      <label className="flex items-center gap-2">
        <span>{t("interfaceLanguage")}</span>
        <select
          className="rounded-md border bg-background px-2 py-1"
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
