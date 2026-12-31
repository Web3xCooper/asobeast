import { PrismaService } from '../prisma/prisma.service';
import { POPULARITY_MAX_AGE_DAYS } from '../scoring/official-popularity';
import { DiscoveryPopularity } from './discovery-popularity.service';

const NOW = new Date('2026-11-04T09:00:00.000Z');
const WEEK = new Date('2026-11-02T00:00:00.000Z');
const DAY_MS = 86_400_000;

const setup = (week: Date | null = WEEK) => {
  const findFirst = jest.fn().mockResolvedValue(week ? { week } : null);
  const findMany = jest
    .fn<Promise<unknown[]>, [unknown]>()
    .mockResolvedValue([]);
  const popularity = new DiscoveryPopularity({
    searchTermPopularity: { findFirst, findMany },
  } as unknown as PrismaService);
  return { popularity, findFirst, findMany };
};

describe('DiscoveryPopularity', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(NOW);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('weekFor', () => {
    it('answers the newest week no older than the popularity age limit', async () => {
      const { popularity, findFirst } = setup();

      await expect(popularity.weekFor('us')).resolves.toEqual(WEEK);
      expect(findFirst).toHaveBeenCalledWith({
        where: {
          country: 'us',
          week: {
            gte: new Date(NOW.getTime() - POPULARITY_MAX_AGE_DAYS * DAY_MS),
          },
        },
        orderBy: { week: 'desc' },
        select: { week: true },
      });
    });

    it('answers null when no recent week is stored', async () => {
      const { popularity } = setup(null);

      await expect(popularity.weekFor('us')).resolves.toBeNull();
    });
  });

  describe('genreTerms', () => {
    it("reads the genre's most popular terms of the newest week", async () => {
      const { popularity, findMany } = setup();
      findMany.mockResolvedValue([{ term: 'habit tracker', popularity: 52 }]);

      await expect(
        popularity.genreTerms('us', 'HEALTH_FITNESS'),
      ).resolves.toEqual([{ term: 'habit tracker', popularity: 52 }]);
      expect(findMany).toHaveBeenCalledWith({
        where: { country: 'us', week: WEEK, genre: 'HEALTH_FITNESS' },
        orderBy: { popularity: 'desc' },
        take: 500,
        select: { term: true, popularity: true },
      });
    });

    it('reads nothing without a recent week', async () => {
      const { popularity, findMany } = setup(null);

      await expect(
        popularity.genreTerms('us', 'HEALTH_FITNESS'),
      ).resolves.toEqual([]);
      expect(findMany).not.toHaveBeenCalled();
    });
  });

  describe('listedTraffic', () => {
    it("answers each listed term's highest popularity on the traffic scale", async () => {
      const { popularity, findMany } = setup();
      findMany.mockResolvedValue([
        { country: 'us', term: 'habit tracker', popularity: 40 },
        { country: 'us', term: 'habit tracker', popularity: 52 },
        { country: 'us', term: 'mood journal', popularity: 18 },
      ]);

      const traffic = await popularity.listedTraffic('us', [
        'habit tracker',
        'mood journal',
        'unlisted',
      ]);

      expect([...traffic]).toEqual([
        ['habit tracker', 5.2],
        ['mood journal', 1.8],
      ]);
      expect(findMany).toHaveBeenCalledWith({
        where: {
          OR: [
            {
              country: 'us',
              week: WEEK,
              term: { in: ['habit tracker', 'mood journal', 'unlisted'] },
            },
          ],
        },
        select: { country: true, term: true, popularity: true },
      });
    });

    it('reads the terms of every requested country in one query', async () => {
      const { popularity, findFirst, findMany } = setup();
      findMany.mockResolvedValue([
        { country: 'us', term: 'habit tracker', popularity: 52 },
        { country: 'de', term: 'habit tracker', popularity: 30 },
      ]);

      const traffic = await popularity.listedTrafficByCountry(
        ['us', 'de'],
        () => ['habit tracker'],
      );

      expect(traffic.get('us')?.get('habit tracker')).toBe(5.2);
      expect(traffic.get('de')?.get('habit tracker')).toBe(3);
      expect(findFirst).toHaveBeenCalledTimes(2);
      expect(findMany).toHaveBeenCalledTimes(1);
    });

    it('splits an oversized term list into bounded queries', async () => {
      const { popularity, findMany } = setup();
      const texts = Array.from(
        { length: 10_001 },
        (_, index) => `term ${index}`,
      );

      await popularity.listedTraffic('us', texts);

      expect(findMany).toHaveBeenCalledTimes(2);
      const first = findMany.mock.calls[0][0] as {
        where: { OR: { term: { in: string[] } }[] };
      };
      const second = findMany.mock.calls[1][0] as {
        where: { OR: { term: { in: string[] } }[] };
      };
      expect(first.where.OR[0].term.in).toHaveLength(10_000);
      expect(second.where.OR[0].term.in).toHaveLength(1);
    });

    it('makes no query for no texts', async () => {
      const { popularity, findFirst, findMany } = setup();

      await expect(popularity.listedTraffic('us', [])).resolves.toEqual(
        new Map(),
      );
      expect(findFirst).not.toHaveBeenCalled();
      expect(findMany).not.toHaveBeenCalled();
    });

    it('answers nothing without a recent week', async () => {
      const { popularity, findMany } = setup(null);

      await expect(
        popularity.listedTraffic('us', ['habit tracker']),
      ).resolves.toEqual(new Map());
      expect(findMany).not.toHaveBeenCalled();
    });
  });
});
