import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  SESSION_COOKIE,
  WORKSPACE_BRANDING_PATH,
  WORKSPACE_LOGO_MAX_BYTES,
  type WorkspaceBranding,
} from '@asobeast/shared';
import type { PrismaClient } from '@prisma/client';
import sharp from 'sharp';
import request from 'supertest';
import type { App } from 'supertest/types';
import { configureAdminSurfaces } from '../src/admin-surfaces';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { DEFAULT_WORKSPACE_ID } from '../src/common/tenancy/default-workspace';
import { useCookies } from './helpers/session';
import { testDb } from './helpers/test-db';
import { obliterateQueues, pauseQueues } from './obliterate-queues';

const TENANT = 'branding-tenant';
const OTHER = 'branding-other';
const ADMIN_PATH = `/admin/support/workspaces/${TENANT}/branding`;
const DEFAULT_BRAND = { name: null, logo: null };

let app: INestApplication<App>;
let prisma: PrismaClient;
let owner: string;
let admin: string;
let member: string;
let other: string;
let operator: string;
let logo: Buffer;

async function session(workspaceId: string, role: string): Promise<string> {
  const user = await prisma.user.create({
    data: {
      email: `${workspaceId}-${role}@branding.example.com`,
      workspaceId,
      role,
      passwordHash: 'login-unused',
    },
  });
  return `${SESSION_COOKIE}=${await app.get(AuthService).openSession(user)}`;
}

beforeAll(async () => {
  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  app = module.createNestApplication();
  useCookies(app);
  configureAdminSurfaces(app);
  await app.init();
  await pauseQueues(app);
  prisma = testDb();
  await prisma.workspace.createMany({
    data: [{ id: TENANT, name: 'Tenant identity' }, { id: OTHER }],
    skipDuplicates: true,
  });
  await prisma.workspace.upsert({
    where: { id: DEFAULT_WORKSPACE_ID },
    create: { id: DEFAULT_WORKSPACE_ID },
    update: {},
  });
  owner = await session(TENANT, 'owner');
  admin = await session(TENANT, 'admin');
  member = await session(TENANT, 'member');
  other = await session(OTHER, 'owner');
  operator = await session(DEFAULT_WORKSPACE_ID, 'owner');
  logo = await sharp({
    create: { width: 12, height: 12, channels: 3, background: '#198452' },
  })
    .png()
    .toBuffer();
});

afterAll(async () => {
  if (prisma) {
    await prisma.supportAccess.deleteMany({ where: { workspaceId: TENANT } });
    await prisma.workspace.deleteMany({
      where: { id: { in: [TENANT, OTHER] } },
    });
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@branding.example.com' } },
    });
    await prisma.$disconnect();
  }
  if (app) {
    await obliterateQueues(app);
    await app.close();
  }
});

it('rejects anonymous and foreign reads, and returns 403 for member writes', async () => {
  const http = request(app.getHttpServer());
  await http.get(WORKSPACE_BRANDING_PATH).expect(401);
  await http.get(ADMIN_PATH).set('Cookie', other).expect(404);
  await http
    .post(ADMIN_PATH)
    .set('Cookie', other)
    .field('name', 'Foreign')
    .expect(404);
  await http
    .post(WORKSPACE_BRANDING_PATH)
    .set('Cookie', member)
    .field('name', 'Member')
    .expect(403);
  await http.delete(WORKSPACE_BRANDING_PATH).set('Cookie', member).expect(403);
});

it('rejects blank and overlong names, SVG and files over one MiB', async () => {
  const http = request(app.getHttpServer());
  for (const name of ['   ', 'a'.repeat(81)]) {
    await http
      .post(WORKSPACE_BRANDING_PATH)
      .set('Cookie', owner)
      .field('name', name)
      .expect(400);
  }
  await http
    .post(WORKSPACE_BRANDING_PATH)
    .set('Cookie', owner)
    .attach('logo', Buffer.from('<svg/>'), {
      filename: 'mark.svg',
      contentType: 'image/svg+xml',
    })
    .expect(400);
  await http
    .post(WORKSPACE_BRANDING_PATH)
    .set('Cookie', owner)
    .attach('logo', Buffer.alloc(WORKSPACE_LOGO_MAX_BYTES + 1), 'mark.png')
    .expect(413);
});

it('stores a trimmed name and logo, isolates tenants and restores defaults', async () => {
  const http = request(app.getHttpServer());
  await http
    .get(WORKSPACE_BRANDING_PATH)
    .set('Cookie', owner)
    .expect(200, DEFAULT_BRAND);
  const saved = await http
    .post(WORKSPACE_BRANDING_PATH)
    .set('Cookie', owner)
    .field('name', '  Tenant brand  ')
    .attach('logo', logo, 'mark.png')
    .expect(200);
  const savedBrand = saved.body as WorkspaceBranding;
  expect(savedBrand.name).toBe('Tenant brand');
  expect(savedBrand.logo).toMatch(/^data:image\/webp;base64,/);
  const stored = await prisma.workspaceBranding.findUniqueOrThrow({
    where: { id: TENANT },
  });
  expect(stored.name).toBe('Tenant brand');
  expect(await sharp(stored.logo ?? new Uint8Array()).metadata()).toMatchObject(
    { format: 'webp' },
  );
  await http
    .get(WORKSPACE_BRANDING_PATH)
    .set('Cookie', member)
    .expect('Cache-Control', 'private, no-store')
    .expect(200, savedBrand);
  await http
    .get(WORKSPACE_BRANDING_PATH)
    .set('Cookie', other)
    .expect(200, DEFAULT_BRAND);
  await http
    .post(WORKSPACE_BRANDING_PATH)
    .set('Cookie', admin)
    .field('name', 'Admin brand')
    .expect(200, { ...savedBrand, name: 'Admin brand' });
  await http
    .get(ADMIN_PATH)
    .set('Cookie', operator)
    .expect(200, { ...savedBrand, name: 'Admin brand' });
  await http
    .post(ADMIN_PATH)
    .set('Cookie', operator)
    .field('name', 'Operator brand')
    .attach('logo', logo, 'replacement.png')
    .expect(200, { ...savedBrand, name: 'Operator brand' });
  await http
    .delete(ADMIN_PATH)
    .set('Cookie', operator)
    .expect(200, DEFAULT_BRAND);
  await http
    .delete(WORKSPACE_BRANDING_PATH)
    .set('Cookie', owner)
    .expect(200, DEFAULT_BRAND);
  await http
    .get(WORKSPACE_BRANDING_PATH)
    .set('Cookie', owner)
    .expect(200, DEFAULT_BRAND);
  await expect(
    prisma.workspaceBranding.findUnique({ where: { id: TENANT } }),
  ).resolves.toBeNull();
  await expect(
    prisma.workspace.findUnique({
      where: { id: TENANT },
      select: { name: true },
    }),
  ).resolves.toEqual({ name: 'Tenant identity' });
});
