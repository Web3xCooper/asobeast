import { createTranslator, type useTranslations } from "next-intl";
import { SOURCE_LOCALE } from "@asobeast/shared";
import { ENGLISH } from "@/i18n/english";

export type ReplyComposerText = ReturnType<
  typeof useTranslations<"workspace.queue.composer">
>;

export const englishReplyComposerText = createTranslator({
  locale: SOURCE_LOCALE,
  messages: ENGLISH,
  namespace: "workspace.queue.composer",
});
