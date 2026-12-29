import {
  BadRequestException,
  ForbiddenException,
  type ExecutionContext,
  PayloadTooLargeException,
} from '@nestjs/common';
import { WORKSPACE_LOGO_MAX_BYTES } from '@asobeast/shared';
import sharp from 'sharp';
import { WorkspaceBrandingEditorGuard } from './workspace-branding.controller';
import { normalizeWorkspaceLogo } from './workspace-branding-upload';

const image = () =>
  sharp({ create: { width: 2, height: 2, channels: 4, background: '#0000' } });

describe('workspace logo validation', () => {
  it.each(['png', 'jpeg', 'webp'] as const)(
    'converts valid %s to WebP',
    async (format) => {
      const buffer = await image().toFormat(format).toBuffer();
      const logo = await normalizeWorkspaceLogo({
        buffer,
        mimetype: `image/${format}`,
      });
      expect(await sharp(logo).metadata()).toMatchObject({
        format: 'webp',
        width: 2,
        height: 2,
      });
    },
  );

  it('rejects SVG even if it is declared as a permitted image type', async () => {
    const buffer = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>',
    );
    await expect(
      normalizeWorkspaceLogo({ buffer, mimetype: 'image/svg+xml' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      normalizeWorkspaceLogo({ buffer, mimetype: 'image/png' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('checks the byte limit and rejects a corrupt raster with a valid signature', async () => {
    const buffer = await image().png().toBuffer();
    await expect(
      normalizeWorkspaceLogo({
        buffer: Buffer.alloc(WORKSPACE_LOGO_MAX_BYTES + 1),
        mimetype: 'image/png',
      }),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    await expect(
      normalizeWorkspaceLogo({
        buffer: buffer.subarray(0, 16),
        mimetype: 'image/png',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('WorkspaceBrandingEditorGuard', () => {
  const guard = new WorkspaceBrandingEditorGuard();
  const contextFor = (role: string | undefined) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ user: role ? { role } : undefined }),
      }),
    }) as unknown as ExecutionContext;

  it.each(['owner', 'admin'])('permits %s', (role) => {
    expect(guard.canActivate(contextFor(role))).toBe(true);
  });

  it.each(['member', undefined])('returns 403 for %s', (role) => {
    expect(() => guard.canActivate(contextFor(role))).toThrow(
      ForbiddenException,
    );
  });
});
