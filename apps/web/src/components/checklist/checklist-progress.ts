import { createTranslator, type useTranslations } from "next-intl";
import { SOURCE_LOCALE } from "@asobeast/shared";
import setup from "../../../messages/en/setup.json";
import type {
  WorkspaceChecklist,
  WorkspaceChecklistItem,
  WorkspaceChecklistItemId,
} from "@asobeast/shared";

export interface ChecklistProgress {
  done: number;
  total: number;
}

export const pillVisible = (checklist: WorkspaceChecklist): boolean =>
  checklist.dismissedAt === null &&
  checklist.total > 0 &&
  checklist.done < checklist.total;

const english = createTranslator({
  locale: SOURCE_LOCALE,
  messages: { setup },
  namespace: "setup.checklist",
});
type ChecklistTranslation = ReturnType<
  typeof useTranslations<"setup.checklist">
>;
export const pillLabel = (
  done: number,
  total: number,
  t: ChecklistTranslation = english,
): string => t("progress", { done: String(done), total: String(total) });

export function progressAnnouncement(
  previous: ChecklistProgress | null,
  current: ChecklistProgress,
  t: ChecklistTranslation = english,
): string | null {
  if (previous === null) return null;
  if (previous.done === current.done && previous.total === current.total) {
    return null;
  }
  return t("announce", {
    done: String(current.done),
    total: String(current.total),
  });
}

export const nextItemId = (
  items: readonly WorkspaceChecklistItem[],
): WorkspaceChecklistItemId | null =>
  items.find((item) => !item.done)?.id ?? null;

export const ringFraction = (done: number, total: number): number =>
  total === 0 ? 0 : done / total;
