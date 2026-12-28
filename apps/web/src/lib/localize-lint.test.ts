import { SIMPLIFIED_CHINESE_LOCALE, SOURCE_LOCALE } from "@asobeast/shared";
import { createTranslator } from "next-intl";
import { expect, it } from "vitest";
import setup from "../../messages/zh-CN/setup.json";
import { localizeLint } from "./localize-lint";

const translate = createTranslator({
  locale: SIMPLIFIED_CHINESE_LOCALE,
  messages: { setup },
  namespace: "setup",
});

it("translates limits and preserves original English and unknown hints", () => {
  const issue = {
    rule: "over-limit",
    severity: "error" as const,
    message: "Exceeds the 30 character limit (36).",
  };
  expect(localizeLint(issue, SIMPLIFIED_CHINESE_LOCALE, translate)).toBe(
    "超出 30 个字符的上限（当前 36 个）。",
  );
  expect(localizeLint(issue, SOURCE_LOCALE, translate)).toBe(issue.message);
  expect(
    localizeLint(
      { ...issue, message: "New hint" },
      SIMPLIFIED_CHINESE_LOCALE,
      translate,
    ),
  ).toBe("New hint");
});

it("translates grouped repeats and preserves listed words and the remaining count", () => {
  const issue = {
    rule: "repeats-title-word",
    severity: "error" as const,
    message: '"one", "two" and 2 more already appear in the title.',
  };
  expect(localizeLint(issue, SIMPLIFIED_CHINESE_LOCALE, translate)).toBe(
    "标题中已包含“one”、“two”及另外 2 个词。",
  );
});
