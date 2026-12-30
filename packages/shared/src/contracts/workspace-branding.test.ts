import { describe, expect, it } from 'vitest';
import {
  canEditWorkspaceBranding,
  isWorkspaceBrandingPath,
  workspaceLogoType,
} from './workspace-branding';

describe('workspaceLogoType', () => {
  it.each([
    ['image/png', [137, 80, 78, 71, 13, 10, 26, 10]],
    ['image/jpeg', [255, 216, 255]],
    ['image/webp', [82, 73, 70, 70, 4, 0, 0, 0, 87, 69, 66, 80]],
  ] as const)('recognizes the %s signature', (type, signature) => {
    expect(workspaceLogoType(Uint8Array.from(signature))).toBe(type);
  });

  it('rejects incomplete signatures and RIFF files that are not WebP', () => {
    expect(workspaceLogoType(Uint8Array.of(255, 216))).toBeNull();
    expect(
      workspaceLogoType(new TextEncoder().encode('RIFF0000WAVE')),
    ).toBeNull();
  });
});

describe('isWorkspaceBrandingPath', () => {
  it.each(['/workspace/branding', '/admin/support/workspaces/ws-1/branding'])(
    'matches %s',
    (path) => {
      expect(isWorkspaceBrandingPath(path)).toBe(true);
    },
  );

  it.each([
    '/workspace/branding/preview',
    '/admin/support/workspaces//branding',
    '/admin/support/workspaces/ws-1/branding/logo',
  ])('rejects %s', (path) => {
    expect(isWorkspaceBrandingPath(path)).toBe(false);
  });
});

describe('canEditWorkspaceBranding', () => {
  it.each(['owner', 'admin'])('allows %s', (role) => {
    expect(canEditWorkspaceBranding(role)).toBe(true);
  });

  it.each(['member', 'viewer', undefined])('rejects %s', (role) => {
    expect(canEditWorkspaceBranding(role)).toBe(false);
  });
});
