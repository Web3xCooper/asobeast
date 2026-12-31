import { Store } from '@prisma/client';
import {
  latestListingTexts,
  latestLocalizedTexts,
  LocalizedTexts,
  relevanceText,
} from '../apps/listing-texts';
import { judgeKeywordCoverage } from '../metadata/keyword-coverage-judge';
import { fieldPhrases } from '../metadata/listing-surfaces';
import { PrismaService } from '../prisma/prisma.service';
import {
  type BrandAppIdentity,
  keywordClassifier,
  loadBrandProfile,
  marketProfiles,
} from './keyword-brand-profile';
import { indexKeywordFields, storedKeywordFields } from './keyword-field-index';
import { keywordMarker } from './keyword-marks';
import { AppFacts } from './keywords.mapper';
import { KeywordApp } from './keywords.support';

const marketTitlesOf = (
  listings: ReadonlyMap<string, { title: string }>,
  localized: ReadonlyMap<string, readonly LocalizedTexts[]>,
): Map<string, string[]> =>
  new Map(
    [...listings].map(([market, listing]) => [
      market,
      [
        listing.title,
        ...(localized.get(market) ?? []).map(({ texts }) => texts.title),
      ],
    ]),
  );

interface ListingFacts extends AppFacts {
  brandCompetitors?: readonly { storeAppId: string }[];
}

export async function listingFacts(
  prisma: PrismaService,
  app: Pick<KeywordApp, 'id' | 'country' | 'defaultLocalization' | 'store'>,
  markets: readonly string[] = [],
  options: {
    coverage?: boolean;
    marks?: boolean;
    brand?: BrandAppIdentity;
  } = {},
): Promise<ListingFacts> {
  const [listings, stored, brand] = await Promise.all([
    latestListingTexts(prisma, app.id, app.country, [app.country, ...markets]),
    storedKeywordFields(prisma, app.id),
    options.brand
      ? loadBrandProfile(prisma, {
          id: app.id,
          store: app.store,
          name: options.brand.name,
          storeAppId: options.brand.storeAppId,
        })
      : null,
  ]);
  const home = listings.get(app.country);
  const marketTexts = new Map(
    [...listings]
      .filter(([market]) => market !== app.country)
      .map(([market, listing]) => [market, relevanceText(listing)]),
  );
  const snapshotText = home ? relevanceText(home) : '';
  const localized =
    app.store === Store.APP_STORE &&
    (options.coverage || options.marks || options.brand)
      ? await latestLocalizedTexts(prisma, app, [...listings.keys()])
      : new Map<string, LocalizedTexts[]>();
  const facts: ListingFacts = {
    snapshotText,
    marketTexts,
    inKeywordField: indexKeywordFields(app, stored),
  };
  if (brand) {
    const profileOf = marketProfiles(brand.profile, {
      snapshotText,
      marketTexts,
      marketTitles: marketTitlesOf(listings, localized),
    });
    facts.classOf = keywordClassifier(profileOf);
    facts.ownIdentityOf = (country) => profileOf(country).identity;
    facts.brandCompetitors = brand.competitors;
  }
  if (!options.coverage && !options.marks) {
    return facts;
  }
  const sources = {
    listings,
    localized,
    keywordFields: fieldPhrases(stored),
    importedFields: new Set<string>(),
  };
  return {
    ...facts,
    ...(options.coverage
      ? {
          uncovered: (keyword) =>
            judgeKeywordCoverage(app, keyword, sources).uncovered,
        }
      : {}),
    ...(options.marks ? { marks: keywordMarker(app, sources) } : {}),
  };
}
