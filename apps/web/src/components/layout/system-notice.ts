import type {
  StoreHealthReport,
  WorkspaceDeletionStatus,
  WorkspaceRunStatus,
} from "@asobeast/shared";
import { storeLabel } from "@/lib/format";
import { runDelayNotice, type RunDelayNoticeCopy } from "./run-delay-notice";

export const WORKSPACE_DELETION_HREF = "/settings#workspace";

export const SCRAPER_BREAKAGE_URL =
  "https://docs.asobeast.com/operations/scraper-breakage";

export type SystemNoticeVariant = "destructive" | "warning";

export interface SystemNoticeText<T> {
  title: string;
  detail: T;
  linkLabel: string;
}

export interface SystemNoticeCopy<T> {
  deletion: (dueAt: string) => SystemNoticeText<T>;
  breakage: (stores: string[]) => SystemNoticeText<T>;
  delay: RunDelayNoticeCopy<T>;
}

export interface SystemNotice<T> {
  variant: SystemNoticeVariant;
  title: string;
  detail: T;
  href: string | null;
  linkLabel: string | null;
}

export function systemNotice<T>(
  input: {
    stores: StoreHealthReport | undefined;
    run: WorkspaceRunStatus | undefined;
    deletion?: WorkspaceDeletionStatus;
  },
  copy: SystemNoticeCopy<T>,
): SystemNotice<T> | null {
  if (input.deletion?.scheduled && input.deletion.dueAt) {
    return {
      variant: "destructive",
      href: WORKSPACE_DELETION_HREF,
      ...copy.deletion(input.deletion.dueAt),
    };
  }

  const broken = (input.stores?.stores ?? []).filter(
    (store) => store.state === "broken",
  );
  if (broken.length > 0) {
    return {
      variant: "destructive",
      href: SCRAPER_BREAKAGE_URL,
      ...copy.breakage(broken.map((store) => storeLabel(store.store))),
    };
  }

  const delay = input.run ? runDelayNotice(input.run, copy.delay) : null;
  return delay
    ? {
        variant: "warning",
        title: delay.title,
        detail: delay.detail,
        href: null,
        linkLabel: null,
      }
    : null;
}
