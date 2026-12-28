import { createTranslator, useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { SOURCE_LOCALE } from "@asobeast/shared";
import setup from "../../../messages/en/setup.json";
import { formatNumber } from "@/lib/format";

export type SetupMessageKey = {
  [K in keyof typeof setup]: (typeof setup)[K] extends string ? K : never;
}[keyof typeof setup];

type Values = Record<string, string | number>;

export type SetupTranslate = (key: SetupMessageKey, values?: Values) => string;

type RawTranslate = (key: SetupMessageKey, values?: Values) => string;

function normalize(translate: RawTranslate, locale: string): SetupTranslate {
  return (key, values) => {
    if (!values) return translate(key);
    const message: string = setup[key];
    const normalized: Values = {};
    for (const [name, value] of Object.entries(values)) {
      if (typeof value === "number") {
        const formatted = formatNumber(value, locale);
        if (message.includes("{" + name + ", plural")) {
          normalized[name] = value;
          if (message.includes("{" + name + "Text}")) {
            normalized[name + "Text"] = formatted;
          }
        } else {
          normalized[name] = formatted;
        }
      } else {
        normalized[name] = value;
      }
    }
    return translate(key, normalized);
  };
}

export const englishSetup: SetupTranslate = normalize(
  createTranslator({
    locale: SOURCE_LOCALE,
    messages: { setup },
    namespace: "setup",
  }) as unknown as RawTranslate,
  SOURCE_LOCALE,
);

export function useSetupTranslations(): SetupTranslate {
  const t = useTranslations("setup");
  const locale = useLocale();
  return useMemo(
    () => normalize(t as unknown as RawTranslate, locale),
    [t, locale],
  );
}
