import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { DelayedError, type Job } from 'bullmq';
import { AppTweakError } from './errors';
import {
  BudgetStore,
  cancelPending,
  checkEnabled,
  stateOf,
} from './budget.store';
import { assertConnection } from './connection.service';
import { selectedMetrics } from './fetch-plan';
import { planId } from './fetch.service';
import { FetchPlanner } from './fetch-planner.service';
import { PaidCallExecutor } from './paid-call.service';
import { APPTWEAK_QUEUE, type RefreshJob } from './queue';
import { releaseAbandoned, savedPlan, settleRefresh } from './refresh-ledger';
import { WorkspaceContext } from '../common/tenancy/workspace-context';

@Processor(APPTWEAK_QUEUE, { concurrency: 1, maxStalledCount: 0 })
export class AppTweakWorker extends WorkerHost {
  private readonly logger = new Logger(AppTweakWorker.name);

  constructor(
    private readonly workspace: WorkspaceContext,
    private readonly budgets: BudgetStore,
    private readonly planner: FetchPlanner,
    private readonly paid: PaidCallExecutor,
  ) {
    super();
  }

  async process(job: Job<RefreshJob>, token?: string): Promise<void> {
    const { workspaceId, connectionId, refreshId } = job.data;
    await this.workspace.run(workspaceId, async () => {
      const claimed = await this.claim(refreshId, connectionId);
      if (!claimed) return;
      if (claimed === 'busy') {
        await job.moveToDelayed(Date.now() + 1_500, token);
        throw new DelayedError();
      }
      const { row, plan, children } = claimed;
      try {
        for (const [index, call] of plan.calls.entries()) {
          const request = children.find(
            ({ parameters }) =>
              parameters &&
              typeof parameters === 'object' &&
              !Array.isArray(parameters) &&
              parameters.index === index,
          );
          if (!request) throw new AppTweakError('ESTIMATE_CHANGED');
          const stop = await this.paid.run(row, call, index, request.id);
          if (stop) throw new AppTweakError(stop);
        }
        await this.finish(row.id, null);
      } catch (error) {
        const code =
          error instanceof AppTweakError
            ? error.code
            : 'APPTWEAK_REFRESH_INTERRUPTED';
        await this.finish(row.id, code);
        if (!(error instanceof AppTweakError)) throw new AppTweakError(code);
      }
    });
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<RefreshJob> | undefined): void {
    if (!job) return;
    const { workspaceId, refreshId } = job.data;
    void this.workspace
      .run(workspaceId, () =>
        this.budgets.locked(async (tx) => {
          await cancelPending(tx, 'APPTWEAK_UPSTREAM_FAILED', [refreshId]);
          await settleRefresh(tx, refreshId, 'APPTWEAK_UPSTREAM_FAILED', true);
        }),
      )
      .catch(() => undefined);
  }

  private async finish(
    refreshId: string,
    code: Parameters<typeof settleRefresh>[2],
  ): Promise<void> {
    const result = await this.budgets.locked((tx) =>
      settleRefresh(tx, refreshId, code, code !== null),
    );
    if (result)
      this.logger.log({
        event: 'apptweak.refresh.settled',
        refreshId,
        ...result,
      });
  }

  private claim(id: string, connectionId: string) {
    return this.budgets.locked(async (tx) => {
      const now = new Date();
      await releaseAbandoned(tx, now);
      const row = await tx.externalDataUsage.findFirst({
        where: {
          id,
          connectionId,
          kind: 'refresh',
          status: 'queued',
          confirmedAt: { not: null },
          reservedCredits: { gt: 0 },
        },
      });
      if (!row) return null;
      if (
        await tx.externalDataUsage.findFirst({
          where: { kind: 'refresh', status: 'running' },
          select: { id: true },
        })
      )
        return 'busy' as const;
      try {
        const { budget, connection } = await stateOf(tx);
        assertConnection(connection, {
          id: row.connectionId,
          credentialVersion: row.credentialVersion,
        });
        const stored = savedPlan(row);
        checkEnabled(budget, selectedMetrics(stored.input.metrics));
        const plan = await this.planner.build(
          tx,
          connectionId,
          stored.input,
          now,
        );
        if (planId(plan) !== stored.identity)
          throw new AppTweakError('ESTIMATE_CHANGED');
        const children = await tx.externalDataUsage.findMany({
          where: { refreshId: id, kind: 'request', status: 'reserved' },
          select: { id: true, parameters: true },
        });
        await tx.externalDataUsage.updateMany({
          where: { id, status: 'queued' },
          data: { status: 'running', startedAt: now },
        });
        return { row, plan, children };
      } catch (error) {
        if (!(error instanceof AppTweakError)) throw error;
        await cancelPending(tx, error.code, [id]);
        return null;
      }
    });
  }
}
