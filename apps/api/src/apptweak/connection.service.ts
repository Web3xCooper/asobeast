import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { ExternalDataConnection, Prisma } from '@prisma/client';
import type {
  AppTweakBalanceResponse,
  AppTweakConnection,
  AppTweakConnectionState,
} from '@asobeast/shared';
import type { SecretBox } from '../common/crypto/secret-box';
import { WorkspaceContext } from '../common/tenancy/workspace-context';
import { PrismaService } from '../prisma/prisma.service';
import { SECRET_BOX } from '../store-connect/secret-box.provider';
import { AppTweakClient, type ProviderReply } from './apptweak.client';
import { BudgetStore, cancelPending, stateOf } from './budget.store';
import { balanceView, parseBalance, ZERO, type Balance } from './credits';
import { AppTweakError, errorCode } from './errors';
import { PRICE_VERSION, type FreeEndpoint } from './pricing';
import { AppTweakQueue } from './queue';

export type CredentialRef = Pick<
  ExternalDataConnection,
  'id' | 'credentialVersion'
>;

export function assertConnection(
  row: ExternalDataConnection | null,
  ref?: CredentialRef,
  allowRejected = false,
): ExternalDataConnection {
  if (
    ref &&
    (row?.id !== ref.id || row.credentialVersion !== ref.credentialVersion)
  )
    throw new AppTweakError('CONNECTION_CHANGED');
  if (
    !row ||
    row.status === 'disconnected' ||
    (!allowRejected && row.status === 'rejected')
  )
    throw new AppTweakError('NOT_CONNECTED');
  return row;
}

@Injectable()
export class AppTweakConnectionService {
  constructor(
    @Inject(SECRET_BOX) private readonly box: SecretBox | null,
    private readonly workspace: WorkspaceContext,
    private readonly prisma: PrismaService,
    private readonly budgets: BudgetStore,
    private readonly client: AppTweakClient,
    private readonly queue: AppTweakQueue,
  ) {}

  get available(): boolean {
    return this.box !== null;
  }

  async state(): Promise<AppTweakConnectionState> {
    const { connection, budget } = await this.prisma.withTransaction(stateOf);
    return {
      available: this.available,
      ...(budget?.csvConnectionId && { hasCsvData: true }),
      connection:
        this.available && connection ? connectionView(connection) : null,
    };
  }

  async balance(): Promise<AppTweakBalanceResponse> {
    return this.available
      ? balanceView((await this.prisma.withTransaction(stateOf)).connection)
      : null;
  }

  async current(): Promise<ExternalDataConnection> {
    this.requireBox();
    return assertConnection(
      (await this.prisma.withTransaction(stateOf)).connection,
    );
  }

  async connect(token: string, actor: string): Promise<AppTweakConnection> {
    const box = this.requireBox();
    const context = this.context();
    const before = await this.prisma.withTransaction(stateOf);
    const started = new Date();
    const reply = await this.client.free(token, 'balance');
    if (reply.error) throw new AppTweakError(reply.error);
    if (!reply.charge || !reply.charge.cost.isZero())
      throw new AppTweakError('APPTWEAK_UPSTREAM_FAILED');
    const balance = parseBalance(reply.result);
    const sealed = box.seal(token, context);
    const { row, cancelledIds } = await this.budgets.locked(
      async (tx, workspaceId) => {
        const current = await stateOf(tx);
        if (
          +(before.budget?.updatedAt ?? 0) !==
            +(current.budget?.updatedAt ?? 0) ||
          !sameRef(before.connection, current.connection)
        )
          throw new AppTweakError('CONNECTION_CHANGED');
        const cancelledIds = await cancelPending(tx, 'CONNECTION_CHANGED');
        const existing = current.connection;
        const data = {
          ...balance,
          credentialCiphertext: sealed,
          status: 'active' as const,
          verifiedAt: balance.balanceCheckedAt,
          lastErrorCode: null,
        };
        const row =
          existing && this.sameToken(existing, token, context)
            ? await tx.externalDataConnection.update({
                where: { id: existing.id },
                data: { ...data, credentialVersion: { increment: 1 } },
              })
            : await tx.externalDataConnection.create({
                data: {
                  ...data,
                  workspaceId,
                  credentialFingerprint: createHash('sha256')
                    .update(token)
                    .digest('hex')
                    .slice(0, 12),
                },
              });
        if (existing && row.id !== existing.id) await retire(tx, existing.id);
        if (current.budget)
          await tx.externalDataBudget.updateMany({
            data: { activeConnectionId: row.id },
          });
        else
          await tx.externalDataBudget.create({
            data: { workspaceId, activeConnectionId: row.id },
          });
        await logFree(tx, workspaceId, row, actor, 'balance', started, reply);
        return { row, cancelledIds };
      },
    );
    await this.queue.remove(cancelledIds);
    return connectionView(row);
  }

  async verify(actor: string): Promise<AppTweakConnection> {
    this.requireBox();
    const row = assertConnection(
      (await this.prisma.withTransaction(stateOf)).connection,
      undefined,
      true,
    );
    await this.freshBalance(row, actor, true);
    return connectionView(
      assertConnection(
        (await this.prisma.withTransaction(stateOf)).connection,
        row,
      ),
    );
  }

  async disconnect(deleteData: boolean): Promise<void> {
    const cancelledIds = await this.budgets.locked(async (tx, workspaceId) => {
      const { budget, connection } = await stateOf(tx);
      const ids = await cancelPending(tx, 'CONNECTION_CHANGED');
      if (budget)
        await tx.externalDataBudget.updateMany({
          data: { activeConnectionId: null },
        });
      else await tx.externalDataBudget.create({ data: { workspaceId } });
      if (connection) await retire(tx, connection.id);
      if (deleteData)
        await tx.externalDataSnapshot.deleteMany({
          where: budget?.csvConnectionId
            ? { connectionId: { not: budget.csvConnectionId } }
            : {},
        });
      return ids;
    });
    await this.queue.remove(cancelledIds);
  }

  async freshBalance(
    ref: CredentialRef,
    actor: string,
    verify = false,
  ): Promise<Balance> {
    return this.free(ref, actor, 'balance', undefined, parseBalance, verify);
  }

  async free<T>(
    ref: CredentialRef,
    actor: string,
    endpoint: FreeEndpoint,
    sourceWorkspace: string | undefined,
    parse: (result: unknown) => T,
    verify = false,
  ): Promise<T> {
    const started = new Date();
    const { pending } = await this.budgets.locked(async (tx) => {
      const row = assertConnection((await stateOf(tx)).connection, ref, verify);
      return {
        pending: this.client.free(this.open(row), endpoint, sourceWorkspace),
      };
    });
    const reply = await pending;
    const parsed = parseFree(reply, parse);
    const { changed, cancelledIds } = await this.budgets.locked(
      async (tx, workspaceId) => {
        const { connection } = await stateOf(tx);
        const current = sameRef(connection, ref);
        await logFree(
          tx,
          workspaceId,
          ref,
          actor,
          endpoint,
          started,
          reply,
          parsed.error,
          sourceWorkspace,
        );
        if (reply.charge?.cost.gt(0)) {
          await tx.externalDataBudget.updateMany({
            data: { paidCallsPaused: true },
          });
          return {
            changed: !current,
            cancelledIds: await cancelPending(tx, 'CREDIT_COST_CHANGED'),
          };
        }
        if (!current) return { changed: true, cancelledIds: [] };
        if (parsed.error === 'CREDENTIAL_REJECTED') {
          await tx.externalDataConnection.updateMany({
            where: { id: ref.id },
            data: { status: 'rejected', lastErrorCode: parsed.error },
          });
          return {
            changed: false,
            cancelledIds: await cancelPending(tx, parsed.error),
          };
        }
        if (parsed.error === null && endpoint === 'balance') {
          const balance = parsed.value as Balance;
          await tx.externalDataConnection.updateMany({
            where: {
              id: ref.id,
              OR: [
                { balanceCheckedAt: null },
                { balanceCheckedAt: { lte: balance.balanceCheckedAt } },
              ],
            },
            data: {
              ...balance,
              ...(verify
                ? {
                    status: 'active',
                    verifiedAt: balance.balanceCheckedAt,
                    lastErrorCode: null,
                  }
                : {}),
            },
          });
        }
        return { changed: false, cancelledIds: [] };
      },
    );
    await this.queue.remove(cancelledIds);
    if (changed) throw new AppTweakError('CONNECTION_CHANGED');
    if (parsed.error === null) return parsed.value;
    throw new AppTweakError(parsed.error);
  }

  open(row: ExternalDataConnection): string {
    const box = this.requireBox();
    if (!row.credentialCiphertext)
      throw new AppTweakError('CREDENTIAL_UNREADABLE');
    try {
      return box.open(row.credentialCiphertext, this.context());
    } catch {
      throw new AppTweakError('CREDENTIAL_UNREADABLE');
    }
  }

  private sameToken(
    row: ExternalDataConnection,
    token: string,
    context: string,
  ): boolean {
    try {
      return Boolean(
        row.credentialCiphertext &&
        this.box?.open(row.credentialCiphertext, context) === token,
      );
    } catch {
      return false;
    }
  }

  private context(): string {
    return `external-integration:${this.workspace.require('AppTweak credentials')}:apptweak:api`;
  }

  private requireBox(): SecretBox {
    if (!this.box) throw new AppTweakError('APPTWEAK_UNAVAILABLE');
    return this.box;
  }
}

function parseFree<T>(
  reply: ProviderReply,
  parse: (result: unknown) => T,
): { value: T; error: null } | { error: NonNullable<ProviderReply['error']> } {
  if (reply.charge?.cost.gt(0))
    return { error: 'CREDIT_COST_CHANGED' as const };
  if (reply.error) return { error: reply.error };
  if (!reply.charge) return { error: 'APPTWEAK_UPSTREAM_FAILED' as const };
  try {
    return { value: parse(reply.result), error: null };
  } catch (error) {
    if (error instanceof AppTweakError) return { error: error.code };
    throw error;
  }
}

function sameRef(a: CredentialRef | null, b: CredentialRef | null): boolean {
  return a?.id === b?.id && a?.credentialVersion === b?.credentialVersion;
}

async function retire(tx: Prisma.TransactionClient, id: string): Promise<void> {
  await tx.externalDataConnection.updateMany({
    where: { id },
    data: {
      status: 'disconnected',
      disconnectedAt: new Date(),
      credentialCiphertext: null,
      credentialVersion: { increment: 1 },
    },
  });
}

async function logFree(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  ref: CredentialRef,
  actor: string,
  endpoint: FreeEndpoint,
  startedAt: Date,
  reply: ProviderReply,
  error = reply.error,
  sourceWorkspace?: string,
): Promise<void> {
  const now = new Date();
  await tx.externalDataUsage.create({
    data: {
      workspaceId,
      connectionId: ref.id,
      credentialVersion: ref.credentialVersion,
      actorUserId: actor,
      kind: 'request',
      endpoint,
      cacheHit: false,
      priceVersion: PRICE_VERSION,
      status: error ? 'failed' : 'completed',
      chargeType: reply.charge?.type ?? 'free',
      errorCode: error,
      actualCredits: reply.charge?.cost ?? ZERO,
      startedAt,
      settledAt: now,
      durationMs: +now - +startedAt,
      parameters: sourceWorkspace
        ? { workspace_ids: sourceWorkspace }
        : undefined,
    },
  });
}

function connectionView(row: ExternalDataConnection): AppTweakConnection {
  return {
    id: row.id,
    status: row.status,
    credentialFingerprint: row.credentialFingerprint,
    createdAt: row.createdAt.toISOString(),
    verifiedAt: row.verifiedAt.toISOString(),
    lastSyncedAt: row.lastSyncedAt?.toISOString() ?? null,
    lastErrorCode: errorCode(row.lastErrorCode),
  };
}
