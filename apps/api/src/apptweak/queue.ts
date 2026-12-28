import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { TimedOutError, withTimeout } from '../common/async/with-timeout';
import { FailFastRedis } from '../redis/fail-fast-redis';
import { AppTweakError } from './errors';

export const APPTWEAK_QUEUE = 'apptweak';
const QUEUE_WAIT_MS = 1_000;

export interface RefreshJob {
  workspaceId: string;
  connectionId: string;
  refreshId: string;
}

@Injectable()
export class AppTweakQueue {
  constructor(
    @InjectQueue(APPTWEAK_QUEUE) private readonly queue: Queue<RefreshJob>,
    private readonly redis: FailFastRedis,
  ) {}

  async enqueue(job: RefreshJob): Promise<void> {
    await this.redis.run((client) => client.ping());
    try {
      await withTimeout(
        this.queue.add('refresh', job, {
          jobId: job.refreshId,
          attempts: 1,
          removeOnComplete: true,
          removeOnFail: { age: 86_400, count: 1_000 },
        }),
        QUEUE_WAIT_MS,
      );
    } catch (error) {
      if (error instanceof TimedOutError)
        throw new AppTweakError('APPTWEAK_UPSTREAM_FAILED');
      throw error;
    }
  }

  async remove(ids: string[]): Promise<void> {
    if (!ids.length) return;
    await this.redis
      .runOpen(async (client) => {
        if ((await client.ping()) !== 'PONG') return;
        await withTimeout(
          Promise.all(ids.map((id) => this.queue.remove(id))),
          QUEUE_WAIT_MS,
        ).catch(() => undefined);
      }, undefined)
      .catch(() => undefined);
  }
}
