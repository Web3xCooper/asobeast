import {
  ADMIN_WORKSPACE_BRANDING_PATH,
  WORKSPACE_BRANDING_PATH,
  type WorkspaceBranding,
  type WorkspaceBrandingFields,
} from "@asobeast/shared";
import { apiFetch } from "./client";

function pathOf(workspaceId?: string): string {
  return workspaceId === undefined
    ? WORKSPACE_BRANDING_PATH
    : ADMIN_WORKSPACE_BRANDING_PATH.replace(
        ":workspaceId",
        encodeURIComponent(workspaceId),
      );
}

export function readWorkspaceBranding(workspaceId?: string) {
  return apiFetch<WorkspaceBranding>(pathOf(workspaceId));
}

export function saveWorkspaceBranding(
  { name }: WorkspaceBrandingFields,
  logo: File | null,
  workspaceId?: string,
) {
  const body = new FormData();
  if (name !== undefined) body.set("name", name);
  if (logo) body.set("logo", logo);
  return apiFetch<WorkspaceBranding>(pathOf(workspaceId), {
    method: "POST",
    body,
  });
}

export function resetWorkspaceBranding(workspaceId?: string) {
  return apiFetch<WorkspaceBranding>(pathOf(workspaceId), { method: "DELETE" });
}
