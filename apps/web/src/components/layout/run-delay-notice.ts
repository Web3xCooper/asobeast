import type { WorkspaceRunStatus } from "@asobeast/shared";
import { storeLabel } from "@/lib/format";

export interface RunDelayNotice<T> {
  title: string;
  detail: T;
}

export interface RunDelayNoticeCopy<T> {
  allTitle: string;
  storesTitle: (stores: string[]) => string;
  emptyDetail: T;
  progressDetail: (captured: number, tracked: number) => T;
}

export function runDelayNotice<T>(
  status: WorkspaceRunStatus,
  copy: RunDelayNoticeCopy<T>,
): RunDelayNotice<T> | null {
  if (status.state !== "delayed") {
    return null;
  }

  const behind = status.stores.filter(
    (store) => store.captured < store.tracked,
  );
  const names = behind.map((store) => storeLabel(store.store));
  const everyStore =
    names.length === 0 || names.length === status.stores.length;

  return {
    title: everyStore ? copy.allTitle : copy.storesTitle(names),
    detail:
      status.captured === 0
        ? copy.emptyDetail
        : copy.progressDetail(status.captured, status.tracked),
  };
}
