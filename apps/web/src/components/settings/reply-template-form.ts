import {
  countChars,
  REVIEW_REPLY_LIMITS,
  type Store,
  type UpdateReviewReplyTemplateRequest,
} from "@asobeast/shared";

export const REPLY_TEMPLATE_EXAMPLES = [
  { name: "exampleThanksName", text: "exampleThanksText" },
  { name: "exampleBugName", text: "exampleBugText" },
  { name: "exampleFixedName", text: "exampleFixedText" },
  { name: "exampleBillingName", text: "exampleBillingText" },
] as const;

interface TemplateFields {
  name: string;
  text: string;
  store: Store | null;
}

export function changedFields(
  before: TemplateFields,
  after: TemplateFields,
): UpdateReviewReplyTemplateRequest | null {
  const changes = {
    ...(after.name === before.name ? {} : { name: after.name }),
    ...(after.text === before.text ? {} : { text: after.text }),
    ...(after.store === before.store ? {} : { store: after.store }),
  };
  return Object.keys(changes).length > 0 ? changes : null;
}

export function playLimitNote(
  text: string,
  store: Store | null,
  wording: (limit: number) => string,
): string | null {
  const limit = REVIEW_REPLY_LIMITS.GOOGLE_PLAY;
  return store === "APP_STORE" || countChars(text.trim()) <= limit
    ? null
    : wording(limit);
}
