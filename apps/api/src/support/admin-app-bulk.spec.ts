import { NotFoundException, ValidationPipe } from '@nestjs/common';
import type { User } from '@prisma/client';
import {
  ADMIN_APP_BULK_LIMIT,
  ADMIN_APP_NAME_MAX,
  REVIEW_REPLY_GUIDELINES_MAX,
} from '@asobeast/shared';
import type { AppsService } from '../apps/apps.service';
import { CrossTenantAccess } from '../common/tenancy/cross-tenant-access';
import { DEFAULT_WORKSPACE_ID } from '../common/tenancy/default-workspace';
import { WorkspaceContext } from '../common/tenancy/workspace-context';
import type { PrismaService } from '../prisma/prisma.service';
import { ReviewRepliesService } from '../reviews/review-replies.service';
import type { ReviewsService } from '../reviews/reviews.service';
import { AdminAppBulkController } from './admin-app-bulk.controller';
import { AdminAppBulkService } from './admin-app-bulk.service';
import {
  AdminAppBulkEditDto,
  AdminAppBulkDeleteDto,
} from './dto/admin-app-bulk.dto';
import { SupportAudit } from './support-audit.service';

const operator = {
  id: 'operator',
  email: 'operator@example.com',
  role: 'owner',
  workspaceId: DEFAULT_WORKSPACE_ID,
} as User;
const request = {
  confirm: true as const,
  reason: 'Customer request',
  appIds: ['a', 'b', 'a'],
};

function setup() {
  const workspace = new WorkspaceContext();
  const cross = new CrossTenantAccess(workspace);
  const create = jest
    .fn<Promise<{ id: string }>, [object]>()
    .mockResolvedValue({ id: 'audit' });
  const update = jest.fn().mockResolvedValue({});
  const scopes: (string | undefined)[] = [];
  const remove = jest.fn<Promise<void>, [string]>().mockImplementation(() => {
    scopes.push(workspace.current);
    return Promise.resolve();
  });
  const findMany = jest.fn(() => {
    expect(workspace.crossTenant).toBe(true);
    return Promise.resolve([
      { id: 'a', workspaceId: 'one' },
      { id: 'b', workspaceId: 'two' },
    ]);
  });
  const updateMany = jest
    .fn<Promise<{ count: number }>, [object]>()
    .mockImplementation(() => {
      scopes.push(workspace.current);
      return Promise.resolve({ count: 1 });
    });
  const tx = { app: { updateMany } };
  const withTransaction = jest.fn(
    (work: (client: typeof tx) => Promise<void>) => work(tx),
  );
  const prisma = {
    app: { findMany },
    withTransaction,
    supportAccess: { create, update },
  } as unknown as PrismaService;
  const audit = new SupportAudit(prisma, cross);
  const replies = new ReviewRepliesService(
    prisma,
    workspace,
    {} as ReviewsService,
  );
  const service = new AdminAppBulkService(
    prisma,
    cross,
    workspace,
    audit,
    { remove } as unknown as AppsService,
    replies,
  );
  return {
    controller: new AdminAppBulkController(service),
    findMany,
    remove,
    scopes,
    updateMany,
    withTransaction,
    create,
    update,
  };
}

describe('admin app operations', () => {
  it('hides both writes from members and other owners before resolving ids', () => {
    const { controller, findMany } = setup();
    for (const actor of [
      { ...operator, role: 'member' },
      { ...operator, workspaceId: 'tenant' },
    ]) {
      expect(() =>
        controller.edit(actor, { ...request, changes: { name: 'New' } }),
      ).toThrow(NotFoundException);
      expect(() => controller.remove(actor, request)).toThrow(
        NotFoundException,
      );
    }
    expect(findMany).not.toHaveBeenCalled();
  });

  it('edits each primary once in its own workspace, in one transaction per app', async () => {
    const {
      controller,
      scopes,
      updateMany,
      withTransaction,
      create,
      update,
      findMany,
    } = setup();
    await expect(
      controller.edit(operator, {
        ...request,
        changes: { name: 'New', replyGuidelines: 'Private instructions' },
      }),
    ).resolves.toEqual({ updatedCount: 2, succeeded: ['a', 'b'], failed: [] });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ['a', 'b'] }, isCompetitor: false },
      }),
    );
    expect(scopes).toEqual(['one', 'one', 'two', 'two']);
    expect(withTransaction).toHaveBeenCalledTimes(2);
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'a', isCompetitor: false },
      data: { name: 'New' },
    });
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'b' },
      data: { replyGuidelines: 'Private instructions' },
    });
    expect(create.mock.calls[1]?.[0]).toMatchObject({
      data: {
        actorUserId: operator.id,
        workspaceId: 'two',
        reason: request.reason,
        action: 'bulk-edit-app',
      },
    });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'audit' },
      data: { outcome: 'succeeded', detail: 'a: name, replyGuidelines' },
    });
  });

  it('clears only the requested guidelines and reports a concurrent deletion', async () => {
    const { controller, updateMany } = setup();
    updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      controller.edit(operator, {
        ...request,
        changes: { replyGuidelines: '' },
      }),
    ).resolves.toEqual({
      updatedCount: 1,
      succeeded: ['b'],
      failed: [{ id: 'a', reason: 'not_found' }],
    });
    expect(updateMany).toHaveBeenCalledTimes(2);
    expect(updateMany).toHaveBeenLastCalledWith({
      where: { id: 'b' },
      data: { replyGuidelines: null },
    });
  });

  it('audits missing and failed deletes and continues with the remaining primary', async () => {
    const { controller, remove, scopes, create, update } = setup();
    remove.mockRejectedValueOnce(new Error('internal database error'));
    await expect(
      controller.remove(operator, {
        ...request,
        appIds: ['a', 'missing', 'b', 'b'],
      }),
    ).resolves.toEqual({
      deletedCount: 1,
      succeeded: ['b'],
      failed: [
        { id: 'a', reason: 'operation_failed' },
        { id: 'missing', reason: 'not_found' },
      ],
    });
    expect(remove.mock.calls).toEqual([['a'], ['b']]);
    expect(scopes).toEqual(['two']);
    expect(create).toHaveBeenCalledTimes(3);
    expect(create.mock.calls[0]?.[0]).toMatchObject({
      data: { action: 'bulk-delete-app', workspaceId: 'one' },
    });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'audit' },
      data: { outcome: 'failed', detail: 'App a operation failed' },
    });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'audit' },
      data: { outcome: 'succeeded', detail: 'b' },
    });
  });

  it('does not delete when opening the audit record fails', async () => {
    const { controller, create, remove } = setup();
    create.mockRejectedValueOnce(new Error('unavailable'));
    await expect(controller.remove(operator, request)).resolves.toEqual({
      deletedCount: 1,
      succeeded: ['b'],
      failed: [{ id: 'a', reason: 'operation_failed' }],
    });
    expect(remove.mock.calls).toEqual([['b']]);
  });
});

const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
});
describe('admin bulk validation', () => {
  it.each([
    { appIds: [] },
    { appIds: [' '] },
    { appIds: [42] },
    { appIds: ['a', null] },
    {
      appIds: Array.from({ length: ADMIN_APP_BULK_LIMIT + 1 }, (_, index) =>
        String(index),
      ),
    },
    { confirm: false },
    { reason: '  short   ' },
    { reason: 'a'.repeat(201) },
  ])('refuses invalid selections or confirmations %p', async (invalid) => {
    await expect(
      pipe.transform(
        { ...request, ...invalid },
        { type: 'body', metatype: AdminAppBulkDeleteDto },
      ),
    ).rejects.toMatchObject({ status: 400 });
  });
  it.each([
    undefined,
    null,
    {},
    [],
    { country: 'gb' },
    { name: ' ' },
    { name: null },
    { replyGuidelines: null },
    { replyGuidelines: 'x'.repeat(REVIEW_REPLY_GUIDELINES_MAX + 1) },
    { name: 'x'.repeat(ADMIN_APP_NAME_MAX + 1) },
  ])('refuses invalid changes %p', async (changes) => {
    await expect(
      pipe.transform(
        { ...request, changes },
        { type: 'body', metatype: AdminAppBulkEditDto },
      ),
    ).rejects.toMatchObject({ status: 400 });
  });
  it('trims the reason and accepts a single edit', async () => {
    await expect(
      pipe.transform(
        {
          ...request,
          reason: '  Customer request ',
          changes: { name: '  App name  ' },
        },
        { type: 'body', metatype: AdminAppBulkEditDto },
      ),
    ).resolves.toMatchObject({ ...request, changes: { name: 'App name' } });
  });
});
