import {
  ADMIN_APP_BULK_LIMIT,
  ADMIN_APP_NAME_MAX,
  REVIEW_REPLY_GUIDELINES_MAX,
  type AdminAppChanges,
} from "@asobeast/shared";
import { supportReasonLength } from "@/lib/admin-support";

export function appPage(total: number, requested: number) {
  const pages = Math.max(1, Math.ceil(total / ADMIN_APP_BULK_LIMIT));
  const page = Math.min(Math.max(requested, 1), pages);
  const start = (page - 1) * ADMIN_APP_BULK_LIMIT;
  return { page, pages, start, end: start + ADMIN_APP_BULK_LIMIT };
}

export function appChanges(draft: AdminAppChanges): AdminAppChanges | null {
  const changes: AdminAppChanges = {};
  if (draft.name !== undefined) {
    const name = draft.name.trim();
    if (!name || supportReasonLength(name) > ADMIN_APP_NAME_MAX) return null;
    changes.name = name;
  }
  if (draft.replyGuidelines !== undefined) {
    const guidelines = draft.replyGuidelines.trim();
    if (supportReasonLength(guidelines) > REVIEW_REPLY_GUIDELINES_MAX)
      return null;
    changes.replyGuidelines = guidelines;
  }
  return Object.keys(changes).length ? changes : null;
}

export function toggleApp(ids: ReadonlySet<string>, id: string) {
  const next = new Set(ids);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}
