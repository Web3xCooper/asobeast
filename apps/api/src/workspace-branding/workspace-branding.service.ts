import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  WorkspaceBranding,
  WorkspaceBrandingFields,
} from '@asobeast/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  normalizeWorkspaceLogo,
  type LogoUpload,
} from './workspace-branding-upload';

const BRANDING = { branding: { select: { name: true, logo: true } } } as const;

function brandingOf(
  value: { name: string | null; logo: Uint8Array | null } | null,
): WorkspaceBranding {
  return {
    name: value?.name ?? null,
    logo: value?.logo
      ? `data:image/webp;base64,${Buffer.from(value.logo).toString('base64')}`
      : null,
  };
}

@Injectable()
export class WorkspaceBrandingService {
  constructor(private readonly prisma: PrismaService) {}

  async read(id: string): Promise<WorkspaceBranding> {
    const row = await this.prisma.workspace.findUnique({
      where: { id },
      select: BRANDING,
    });
    if (!row) throw new NotFoundException('Workspace not found');
    return brandingOf(row.branding);
  }

  async save(
    id: string,
    { name }: WorkspaceBrandingFields,
    file?: LogoUpload,
  ): Promise<WorkspaceBranding> {
    if (name === undefined && !file)
      throw new BadRequestException('Provide a name or logo');
    const logo = file ? await normalizeWorkspaceLogo(file) : undefined;
    const changes = {
      ...(name === undefined ? {} : { name }),
      ...(logo === undefined ? {} : { logo }),
    };
    try {
      const row = await this.prisma.workspaceBranding.upsert({
        where: { id },
        create: { id, ...changes },
        update: changes,
        select: { name: true, logo: true },
      });
      return brandingOf(row);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new NotFoundException('Workspace not found');
      }
      throw error;
    }
  }

  async reset(id: string): Promise<WorkspaceBranding> {
    await this.prisma.withTransaction(async (tx) => {
      const row = await tx.workspace.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!row) throw new NotFoundException('Workspace not found');
      await tx.workspaceBranding.deleteMany({ where: { id } });
    });
    return brandingOf(null);
  }
}
