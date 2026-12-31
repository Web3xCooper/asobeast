import { Store } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  keywordClassifier,
  loadBrandProfile,
  marketProfiles,
} from './keyword-brand-profile';
import { brandProfileOf } from './keyword-class';

const prismaWith = (competitors: unknown[], raw: object | null = null) => {
  const findMany = jest.fn().mockResolvedValue(competitors);
  const queryRaw = jest
    .fn()
    .mockResolvedValue(raw === null ? [] : [{ appId: 'app1', raw }]);
  return {
    prisma: {
      app: { findMany },
      $queryRaw: queryRaw,
    } as unknown as PrismaService,
    findMany,
    queryRaw,
  };
};

describe('loadBrandProfile', () => {
  const app = { id: 'app1', name: 'Forest: Stay Focused', storeAppId: '1234' };
  const competitors = [
    { name: 'Todoist - To-Do List', storeAppId: 'rival-1' },
    { name: null, storeAppId: 'rival-2' },
  ];
  const raw = { developer: 'Seekrtech Inc.' };

  it('reads the newest home listing and the competitor names once each', async () => {
    const { prisma, findMany, queryRaw } = prismaWith(competitors, raw);
    await loadBrandProfile(prisma, { ...app, store: Store.APP_STORE });
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(findMany).toHaveBeenCalledWith({
      where: { primaryAppId: 'app1', isCompetitor: true },
      orderBy: { createdAt: 'asc' },
      select: { name: true, storeAppId: true },
    });
  });

  it.each([Store.APP_STORE, Store.GOOGLE_PLAY])(
    'builds the profile with the developer of a %s payload',
    async (store) => {
      const { prisma } = prismaWith(competitors, raw);
      await expect(
        loadBrandProfile(prisma, { ...app, store }),
      ).resolves.toEqual({
        profile: brandProfileOf({
          title: 'Forest: Stay Focused',
          developer: 'Seekrtech Inc.',
          storeAppId: '1234',
          competitorTitles: ['Todoist - To-Do List', null],
        }),
        competitors,
      });
    },
  );

  it('answers no own name for an app without a name or a listing', async () => {
    const { prisma } = prismaWith([]);
    await expect(
      loadBrandProfile(prisma, {
        id: 'app1',
        name: null,
        storeAppId: '1234',
        store: Store.APP_STORE,
      }),
    ).resolves.toEqual({
      profile: {
        own: [],
        competitors: [],
        categories: [],
        identity: { appIds: ['1234'], developerWords: [] },
      },
      competitors: [],
    });
  });
});

describe('keywordClassifier', () => {
  it('reads a competitor brand from the leaders it is handed', () => {
    const classOf = keywordClassifier(
      marketProfiles(
        brandProfileOf({ title: null, developer: null, competitorTitles: [] }),
        { snapshotText: '' },
      ),
    );
    const santander = {
      text: 'santander',
      country: 'mx',
      flags: [],
      serpRelevance: 0.3,
    };
    const leaders = [
      {
        title: 'App Santander',
        developer: 'Banco Santander Mexico SA - Mexico',
        storeAppId: '498944221',
      },
    ];
    expect(classOf({ ...santander, leaders })).toBe('competitorBrand');
    expect(classOf(santander)).toBe('generic');
  });

  const profile = brandProfileOf({
    title: null,
    developer: null,
    competitorTitles: ['Focus Timer: Pomodoro'],
  });
  const keyword = (country: string) => ({
    text: 'focus timer',
    country,
    flags: [],
    serpRelevance: null,
  });

  it('reads the listing of the keyword market and falls back to the home one', () => {
    const classOf = keywordClassifier(
      marketProfiles(profile, {
        snapshotText: 'Forest: a focus timer',
        marketTexts: new Map([['de', 'Wald: Konzentration']]),
      }),
    );
    expect(classOf(keyword('de'))).toBe('competitorBrand');
    expect(classOf(keyword('fr'))).toBe('generic');
    expect(classOf(keyword('us'))).toBe('generic');
  });

  it('reads the words of each market once', () => {
    const marketTexts = new Map([['de', 'Wald']]);
    const get = jest.spyOn(marketTexts, 'get');
    const classOf = keywordClassifier(
      marketProfiles(profile, {
        snapshotText: '',
        marketTexts,
      }),
    );
    classOf(keyword('de'));
    classOf(keyword('de'));
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('reads the title of the keyword market as an own name', () => {
    const classOf = keywordClassifier(
      marketProfiles(
        brandProfileOf({
          title: 'WeChat',
          developer: null,
          competitorTitles: [],
        }),
        {
          snapshotText: 'WeChat',
          marketTexts: new Map([['cn', '微信']]),
          marketTitles: new Map([['cn', ['微信']]]),
        },
      ),
    );

    expect(classOf({ ...keyword('cn'), text: '微信' })).toBe('ownBrand');
    expect(classOf({ ...keyword('us'), text: '微信' })).toBe('generic');
  });
});
