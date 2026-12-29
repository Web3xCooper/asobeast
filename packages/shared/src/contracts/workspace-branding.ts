export const WORKSPACE_BRANDING_PATH = '/workspace/branding';
export const ADMIN_WORKSPACE_BRANDING_PATH =
  '/admin/support/workspaces/:workspaceId/branding';
export const WORKSPACE_BRAND_NAME_MAX = 80;
export const WORKSPACE_LOGO_MAX_BYTES = 1024 * 1024;
export const WORKSPACE_BRANDING_BODY_BYTES = WORKSPACE_LOGO_MAX_BYTES + 8192;
export const WORKSPACE_LOGO_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

export interface WorkspaceBranding {
  name: string | null;
  logo: string | null;
}

export interface WorkspaceBrandingFields {
  name?: string;
}

export function workspaceLogoType(bytes: Uint8Array) {
  const at = (offset: number, signature: number[]) =>
    signature.every((value, index) => bytes[offset + index] === value);
  if (at(0, [137, 80, 78, 71, 13, 10, 26, 10])) return 'image/png';
  if (at(0, [255, 216, 255])) return 'image/jpeg';
  if (at(0, [82, 73, 70, 70]) && at(8, [87, 69, 66, 80])) return 'image/webp';
  return null;
}

export function isWorkspaceBrandingPath(path: string): boolean {
  return (
    path === WORKSPACE_BRANDING_PATH ||
    /^\/admin\/support\/workspaces\/[^/]+\/branding$/.test(path)
  );
}

export function canEditWorkspaceBranding(role: string | undefined): boolean {
  return role === 'owner' || role === 'admin';
}
