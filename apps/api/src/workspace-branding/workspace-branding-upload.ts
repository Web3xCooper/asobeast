import {
  applyDecorators,
  BadRequestException,
  CanActivate,
  ExecutionContext,
  HttpCode,
  PayloadTooLargeException,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import {
  WORKSPACE_BRAND_NAME_MAX,
  WORKSPACE_BRANDING_BODY_BYTES,
  WORKSPACE_LOGO_MAX_BYTES,
  workspaceLogoType,
} from '@asobeast/shared';
import type { Request } from 'express';
import sharp from 'sharp';

export interface LogoUpload {
  buffer: Buffer;
  mimetype: string;
}

export class BrandingLengthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const size = Number(request.headers['content-length']);
    if (
      !Number.isSafeInteger(size) ||
      size <= 0 ||
      size > WORKSPACE_BRANDING_BODY_BYTES
    ) {
      throw new PayloadTooLargeException();
    }
    return true;
  }
}

export function BrandingUpload() {
  return applyDecorators(
    HttpCode(200),
    UseGuards(BrandingLengthGuard),
    UseInterceptors(
      FileInterceptor('logo', {
        limits: {
          fileSize: WORKSPACE_LOGO_MAX_BYTES + 1,
          files: 1,
          fields: 1,
          fieldSize: 1024,
          fieldNameSize: 32,
        },
      }),
    ),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            minLength: 1,
            maxLength: WORKSPACE_BRAND_NAME_MAX,
            description: 'Trimmed display name',
          },
          logo: {
            type: 'string',
            format: 'binary',
            description: 'PNG, JPEG or WebP, up to 1 MiB. SVG is rejected.',
          },
        },
        anyOf: [{ required: ['name'] }, { required: ['logo'] }],
      },
    }),
  );
}

export async function normalizeWorkspaceLogo({
  buffer,
  mimetype,
}: LogoUpload): Promise<Uint8Array<ArrayBuffer>> {
  if (buffer.length > WORKSPACE_LOGO_MAX_BYTES)
    throw new PayloadTooLargeException();
  const type = workspaceLogoType(buffer);
  if (!type || type !== mimetype)
    throw new BadRequestException('Upload a PNG, JPEG or WebP logo');
  try {
    return Uint8Array.from(
      await sharp(buffer, { limitInputPixels: 16_000_000, failOn: 'warning' })
        .rotate()
        .resize({
          width: 512,
          height: 512,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp()
        .toBuffer(),
    );
  } catch {
    throw new BadRequestException('The logo could not be decoded');
  }
}
