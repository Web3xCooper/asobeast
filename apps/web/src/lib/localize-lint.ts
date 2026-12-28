import { SIMPLIFIED_CHINESE_LOCALE, type LintIssue } from "@asobeast/shared";
import english from "../../messages/en/setup.json";
import type chinese from "../../messages/zh-CN/setup.json";

type LintMessages = typeof chinese.lintIssues;
type LintMessageKey =
  | Exclude<keyof LintMessages, "severity">
  | `severity.${keyof LintMessages["severity"]}`;
export type TranslateLint = (
  key: `lintIssues.${LintMessageKey}`,
  values?: Record<string, string>,
) => string;

export function messagePattern(template: string): RegExp {
  const pattern = template
    .split(/(\{\w+\})/)
    .map((part) =>
      part.startsWith("{")
        ? `(?<${part.slice(1, -1)}>.+)`
        : part.replace(/[.*+?^$\{\}()|[\]\\]/g, "\\$&"),
    )
    .join("");
  return new RegExp(`^${pattern}$`, "s");
}

const messages = Object.entries(
  (english as unknown as typeof chinese).lintIssues,
).flatMap(([key, template]) => {
  if (typeof template !== "string" || key.startsWith("grouped")) return [];
  return [
    {
      key: key as Exclude<keyof LintMessages, "severity">,
      pattern: messagePattern(template),
    },
  ];
});

export function localizeLint(
  issue: LintIssue,
  locale: string,
  translate: TranslateLint,
): string {
  if (locale !== SIMPLIFIED_CHINESE_LOCALE) return issue.message;
  for (const { key, pattern } of messages) {
    const match = pattern.exec(issue.message);
    if (match) return translate(`lintIssues.${key}`, match.groups);
  }
  return localizeGroupedRepeat(issue, translate);
}

function localizeGroupedRepeat(
  issue: LintIssue,
  translate: TranslateLint,
): string {
  const title = issue.rule === "repeats-title-word";
  if (!title && issue.rule !== "repeats-subtitle-word") return issue.message;
  const field = title ? "title" : "subtitle";
  const suffix = ` already appear in the ${field}.`;
  if (!issue.message.endsWith(suffix)) return issue.message;
  const list = issue.message.slice(0, -suffix.length);
  const match = /^("[\s\S]*")(?: and (\d+) more)?$/.exec(list);
  if (!match) return issue.message;
  const [, listedWords, count] = match;
  const words = listedWords.replace(/"(?:, and | and |, )"/g, "”、“");
  const quoted = `“${words.slice(1, -1)}”`;
  if (count) {
    return translate(
      title ? "lintIssues.groupedTitleMore" : "lintIssues.groupedSubtitleMore",
      {
        words: quoted,
        count,
      },
    );
  }
  return translate(
    title ? "lintIssues.groupedTitle" : "lintIssues.groupedSubtitle",
    {
      words: quoted,
    },
  );
}
