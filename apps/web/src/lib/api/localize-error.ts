import { SIMPLIFIED_CHINESE_LOCALE } from "@asobeast/shared";
import { createTranslator } from "next-intl";
import { messagePattern } from "@/lib/localize-lint";
import { currentLocale } from "@/i18n/current-locale";
import english from "../../../messages/en/common.json";
import chinese from "../../../messages/zh-CN/common.json";

const translate = createTranslator({
  locale: SIMPLIFIED_CHINESE_LOCALE,
  messages: chinese,
  namespace: "apiErrors",
});

const errors = Object.entries(
  (english as unknown as typeof chinese).apiErrors,
).map(([key, template]) => {
  return {
    key: key as keyof typeof chinese.apiErrors,
    pattern: messagePattern(template),
  };
});

export function localizeError(
  message: string,
  locale = currentLocale(),
): string {
  if (locale !== SIMPLIFIED_CHINESE_LOCALE) return message;
  for (const { key, pattern } of errors) {
    const match = pattern.exec(message);
    if (match) return translate(key, match.groups);
  }
  return message;
}
