import { RATE_CLASS_KEY } from '../auth/rate-limit/rate-class';
import { READ_ONLY_KEY } from '../auth/read-access';
import { QUEUES_WORK_KEY } from '../redis/queues-work.decorator';
import { KeywordsController } from './keywords.controller';
import { KeywordsService } from './keywords.service';

it('does not enable AppTweak keyword reads for API tokens even when requested', async () => {
  const keywords = { listTracked: jest.fn(), compare: jest.fn() };
  const unused = undefined as never;
  const controller = new KeywordsController(
    keywords as unknown as KeywordsService,
    unused,
    unused,
    unused,
    unused,
    unused,
    unused,
    unused,
  );

  await controller.list('app', {}, 'read');
  await controller.compare(
    'app',
    { onlyGaps: true, includeAppTweak: true },
    'read',
  );
  expect(keywords.listTracked).toHaveBeenCalledWith(
    'app',
    undefined,
    undefined,
    expect.objectContaining({ includeAppTweak: false }),
  );
  expect(keywords.compare).toHaveBeenLastCalledWith('app', true, false, false);

  await controller.compare('app', { onlyGaps: true, includeAppTweak: true });
  expect(keywords.compare).toHaveBeenLastCalledWith('app', true, true, true);
});

const marker = (key: string, handler: keyof KeywordsController): unknown =>
  Reflect.getMetadata(
    key,
    Object.getOwnPropertyDescriptor(KeywordsController.prototype, handler)
      ?.value as object,
  );

describe('KeywordsController import markers', () => {
  it('prices the preview as a read and lets a read only token call it', () => {
    expect(marker(RATE_CLASS_KEY, 'previewImport')).toBe('read');
    expect(marker(READ_ONLY_KEY, 'previewImport')).toBe(true);
  });

  it('leaves the import a write', () => {
    expect(marker(RATE_CLASS_KEY, 'importKeywords')).toBeUndefined();
    expect(marker(READ_ONLY_KEY, 'importKeywords')).toBeUndefined();
  });
});

describe('KeywordsController bulk change markers', () => {
  it('is a write that queues work', () => {
    expect(marker(RATE_CLASS_KEY, 'bulk')).toBeUndefined();
    expect(marker(READ_ONLY_KEY, 'bulk')).toBeUndefined();
    expect(marker(QUEUES_WORK_KEY, 'bulk')).toBe(true);
  });
});
