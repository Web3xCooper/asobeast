import type { AppSetupSummary } from "@asobeast/shared";

export function setupChipText(
  setup: AppSetupSummary | undefined,
  progress?: (done: number, total: number) => string,
): string | null {
  if (setup?.status !== "in_progress") return null;
  return progress
    ? progress(setup.done, setup.total)
    : `Setup ${setup.done} of ${setup.total}`;
}
