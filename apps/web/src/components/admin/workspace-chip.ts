import type { AdminText } from "@/lib/admin-text";
import type { FilterChip } from "@/components/data-table/FilterChips";

export function workspaceChip(
  { t }: AdminText,
  workspaceId: string | null,
  rows: readonly { workspaceId: string; workspaceName: string }[],
  onRemove: () => void,
): FilterChip[] {
  if (workspaceId === null) return [];
  const name =
    rows.find((row) => row.workspaceId === workspaceId)?.workspaceName ??
    workspaceId;
  return [
    { key: "workspace", label: t("table.filterWorkspace", { name }), onRemove },
  ];
}
