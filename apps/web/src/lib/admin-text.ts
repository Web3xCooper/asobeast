import { SOURCE_LOCALE, type Locale } from "@asobeast/shared";
import { createTranslator, useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import admin from "../../messages/en/admin.json";
import {
  formatNumber,
  formatMomentDate,
  formatMoment,
  TWELVE_HOUR,
} from "./format";

type TranslateAdmin = ReturnType<typeof useTranslations<"admin">>;

export function adminText(locale: Locale, t: TranslateAdmin) {
  const n = (value: number) => formatNumber(value, locale);
  return {
    locale,
    t,
    n,
    count: (count: number) => ({ count, value: n(count) }),
    date: (value: string) => formatMomentDate(value, "UTC", locale),
    instant: (value: string) => formatMoment(value, "UTC", TWELVE_HOUR, locale),
  };
}

export type AdminText = ReturnType<typeof adminText>;

export const englishAdmin = adminText(
  SOURCE_LOCALE,
  createTranslator({
    locale: SOURCE_LOCALE,
    messages: { admin },
    namespace: "admin",
  }),
);

export function useAdminText() {
  const locale = useLocale();
  const t = useTranslations("admin");
  return useMemo(() => adminText(locale, t), [locale, t]);
}
