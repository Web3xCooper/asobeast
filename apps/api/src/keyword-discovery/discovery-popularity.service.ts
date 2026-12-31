import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { POPULARITY_MAX_AGE_DAYS } from '../scoring/official-popularity';
import { officialTraffic } from '../scoring/traffic';
import { PopularityTerm } from './popularity-terms';

const DAY_MS = 24 * 60 * 60 * 1000;
const GENRE_TERMS_LIMIT = 500;
const TERMS_PER_QUERY = 10_000;

@Injectable()
export class DiscoveryPopularity {
  constructor(private readonly prisma: PrismaService) {}

  async weekFor(country: string): Promise<Date | null> {
    const latest = await this.prisma.searchTermPopularity.findFirst({
      where: {
        country,
        week: { gte: new Date(Date.now() - POPULARITY_MAX_AGE_DAYS * DAY_MS) },
      },
      orderBy: { week: 'desc' },
      select: { week: true },
    });
    return latest?.week ?? null;
  }

  async genreTerms(country: string, genre: string): Promise<PopularityTerm[]> {
    const week = await this.weekFor(country);
    if (!week) return [];
    return this.prisma.searchTermPopularity.findMany({
      where: { country, week, genre },
      orderBy: { popularity: 'desc' },
      take: GENRE_TERMS_LIMIT,
      select: { term: true, popularity: true },
    });
  }

  async listedTraffic(
    country: string,
    texts: readonly string[],
  ): Promise<Map<string, number>> {
    const listed = await this.listedTrafficByCountry([country], () => texts);
    return listed.get(country) ?? new Map();
  }

  async listedTrafficByCountry(
    countries: readonly string[],
    textsOf: (country: string) => readonly string[],
  ): Promise<Map<string, Map<string, number>>> {
    const traffic = new Map<string, Map<string, number>>();
    const requested = countries.filter(
      (country) => textsOf(country).length > 0,
    );
    if (requested.length === 0) return traffic;
    const weeks = await Promise.all(
      requested.map(async (country) => ({
        country,
        week: await this.weekFor(country),
      })),
    );
    const filters = weeks.flatMap(({ country, week }) => {
      if (!week) return [];
      const texts = textsOf(country);
      return Array.from(
        { length: Math.ceil(texts.length / TERMS_PER_QUERY) },
        (_, index) => ({
          country,
          week,
          term: {
            in: [
              ...texts.slice(
                index * TERMS_PER_QUERY,
                (index + 1) * TERMS_PER_QUERY,
              ),
            ],
          },
        }),
      );
    });
    const batches: (typeof filters)[] = [];
    let batch: typeof filters = [];
    let batchTerms = 0;
    for (const filter of filters) {
      const count = filter.term.in.length;
      if (batch.length > 0 && batchTerms + count > TERMS_PER_QUERY) {
        batches.push(batch);
        batch = [];
        batchTerms = 0;
      }
      batch.push(filter);
      batchTerms += count;
    }
    if (batch.length > 0) batches.push(batch);
    const rows = (
      await Promise.all(
        batches.map((OR) =>
          this.prisma.searchTermPopularity.findMany({
            where: { OR },
            select: { country: true, term: true, popularity: true },
          }),
        ),
      )
    ).flat();
    const highest = new Map<string, Map<string, number>>();
    for (const { country, term, popularity } of rows) {
      const byTerm = highest.get(country) ?? new Map<string, number>();
      byTerm.set(term, Math.max(byTerm.get(term) ?? 0, popularity));
      highest.set(country, byTerm);
    }
    for (const [country, byTerm] of highest) {
      traffic.set(
        country,
        new Map(
          [...byTerm].map(([term, popularity]) => [
            term,
            officialTraffic(popularity),
          ]),
        ),
      );
    }
    return traffic;
  }
}
