import type {
  CategoryCollection,
  ChartAppLink,
  ChartEntryItem,
  ChartPage,
} from "@asobeast/shared";
import {
  formatCountryForLocale,
  formatDay,
  formatDayMonth,
} from "@/lib/format";
import { chartCopy, type ChartCopy } from "./chart-copy";

export interface MovementCounts {
  climbed: number;
  entered: number;
  held: number;
  fell: number;
}

const NO_MOVEMENT: MovementCounts = {
  climbed: 0,
  entered: 0,
  held: 0,
  fell: 0,
};

const COUNTED: Partial<
  Record<ChartEntryItem["movement"], keyof MovementCounts>
> = { up: "climbed", new: "entered", same: "held", down: "fell" };

export function movementCounts(
  entries: readonly Pick<ChartEntryItem, "movement">[],
): MovementCounts {
  const counts = { ...NO_MOVEMENT };
  for (const { movement } of entries) {
    const key = COUNTED[movement];
    if (key) counts[key] += 1;
  }
  return counts;
}

export function movementTotal(counts: MovementCounts): number {
  return counts.climbed + counts.entered + counts.held + counts.fell;
}

export function movementText(
  counts: MovementCounts,
  { t, number }: ChartCopy = chartCopy,
): string {
  return t("movementSummary", {
    climbed: number(counts.climbed),
    entered: number(counts.entered),
    held: number(counts.held),
    fell: number(counts.fell),
  });
}

type SummaryPage = Pick<
  ChartPage,
  "chart" | "capture" | "comparison" | "entries" | "apps" | "dates"
>;

export interface LedePart {
  text: string;
  strong?: boolean;
  app?: boolean;
}

interface Standing {
  entry: ChartEntryItem;
  collection: CategoryCollection;
  since: string | null;
}

function linksOf(
  pages: readonly Pick<ChartPage, "apps">[],
): Map<string, ChartAppLink> {
  return new Map(
    pages.flatMap((page) => page.apps.map((link) => [link.storeAppId, link])),
  );
}

export function ownStanding(pages: readonly SummaryPage[]): Standing | null {
  for (const page of pages) {
    const own = new Set(
      page.apps
        .filter((link) => link.role === "own")
        .map((link) => link.storeAppId),
    );
    const entry = [...page.entries]
      .sort((a, b) => a.position - b.position)
      .find((candidate) => own.has(candidate.storeAppId));
    if (entry) {
      return {
        entry,
        collection: page.chart.collection,
        since: page.comparison?.date ?? null,
      };
    }
  }
  return null;
}

function ledeParts(
  render: (tags: {
    strong: (text: string) => string;
    app: () => string;
  }) => string,
  title = "",
): LedePart[] {
  const parts: LedePart[] = [];
  const mark = (part: LedePart) => `\u0000${parts.push(part) - 1}\u0000`;
  const sentence = render({
    strong: (text) =>
      mark({ text: Array.isArray(text) ? text.join("") : text, strong: true }),
    app: () => mark({ text: title, strong: true, app: true }),
  });
  return sentence
    .split(/\u0000(\d+)\u0000/)
    .flatMap((text, index) =>
      index % 2 ? [parts[Number(text)]] : text ? [{ text }] : [],
    );
}

function uncapturedLede(
  pages: readonly SummaryPage[],
  day: string | null,
  { t, locale }: ChartCopy,
): LedePart[] {
  const [{ chart, dates }] = pages;
  return [
    {
      text: t("uncapturedCategory", {
        state: dates.length === 0 || !day ? "never" : "missing",
        category: chart.genreName,
        country: formatCountryForLocale(chart.country, locale),
        day: day ? formatDay(day, locale) : "",
      }),
    },
  ];
}

const isDated = (
  standing: Standing | null,
): standing is Standing & { since: string } =>
  standing !== null &&
  standing.since !== null &&
  standing.entry.movement !== "none";

function leadParts(
  standing: Standing | null,
  several: boolean,
  { t, number, locale }: ChartCopy,
): LedePart[] {
  if (!standing)
    return [
      { text: t("noOwnStanding", { scope: several ? "several" : "single" }) },
    ];
  const { entry, collection } = standing;
  return ledeParts(
    (tags) =>
      t.markup(`standing_${entry.movement}`, {
        ...tags,
        kind: t(collection),
        rank: number(entry.position),
        rankMark: "#",
        moved: number(Math.abs(entry.delta ?? 0)),
        dated: isDated(standing) ? "yes" : "no",
        day: isDated(standing) ? formatDayMonth(standing.since, locale) : "",
      }),
    entry.title,
  );
}

function movedParts(
  compared: readonly SummaryPage[],
  standing: Standing | null,
  { t, number, locale }: ChartCopy,
): LedePart[] {
  const days = new Set(compared.map((page) => page.comparison?.date));
  const [only] = days;
  const sameDate = days.size === 1 && only;
  const { climbed, fell, entered } = movementCounts(
    compared.flatMap((page) => page.entries),
  );
  const mask =
    Number(climbed > 0) + 2 * Number(fell > 0) + 4 * Number(entered > 0);
  const since = sameDate
    ? mask && isDated(standing) && sameDate === standing.since
      ? "same"
      : "date"
    : "earlier";
  return ledeParts((tags) => {
    const values = {
      ...tags,
      since,
      scope:
        compared.length === 2 ? "two" : compared.length === 3 ? "three" : "one",
      day: sameDate ? formatDayMonth(sameDate, locale) : "",
      climbed,
      fell,
      entered,
      climbedText: number(climbed),
      fellText: number(fell),
      enteredText: number(entered),
    };
    switch (mask) {
      case 0:
        return t.markup("moved0", values);
      case 1:
        return t.markup("moved1", values);
      case 2:
        return t.markup("moved2", values);
      case 3:
        return t.markup("moved3", values);
      case 4:
        return t.markup("moved4", values);
      case 5:
        return t.markup("moved5", values);
      case 6:
        return t.markup("moved6", values);
      default:
        return t.markup("moved7", values);
    }
  });
}

export function chartLede(
  pages: readonly SummaryPage[],
  shown: string | null,
  copy: ChartCopy = chartCopy,
): LedePart[] {
  const captured = pages.filter((page) => page.capture);
  if (captured.length === 0) return uncapturedLede(pages, shown, copy);
  const standing = ownStanding(captured);
  const compared = captured.filter((page) => page.comparison);
  const lead = leadParts(standing, pages.length > 1, copy);
  return compared.length === 0
    ? lead
    : [...lead, ...movedParts(compared, standing, copy)];
}

export interface TrackedPlace {
  collection: CategoryCollection;
  entry: ChartEntryItem | null;
  depth: number | null;
}

export interface TrackedRow {
  storeAppId: string;
  title: string;
  iconUrl: string | null;
  link: ChartAppLink;
  places: TrackedPlace[];
}

function bestPosition(row: TrackedRow): number {
  return Math.min(
    ...row.places.map((place) => place.entry?.position ?? Infinity),
  );
}

export function trackedRows(pages: readonly SummaryPage[]): TrackedRow[] {
  const rows: TrackedRow[] = [];
  for (const [storeAppId, link] of linksOf(pages)) {
    const places = pages.map((page) => ({
      collection: page.chart.collection,
      entry:
        page.entries.find((entry) => entry.storeAppId === storeAppId) ?? null,
      depth: page.capture?.depth ?? null,
    }));
    const listed = places.find((place) => place.entry)?.entry;
    if (listed) {
      rows.push({
        storeAppId,
        title: listed.title,
        iconUrl: listed.iconUrl,
        link,
        places,
      });
    }
  }
  return rows.sort(
    (a, b) =>
      Number(b.link.role === "own") - Number(a.link.role === "own") ||
      bestPosition(a) - bestPosition(b),
  );
}

export const HISTORY_DAYS = 7;
export const HISTORY_APPS = 10;
export const HISTORY_MIN_DAYS = 4;

export function historyReady(dates: readonly string[], shown: string): boolean {
  return historyDates(dates, shown).length >= HISTORY_MIN_DAYS;
}

export function historyDates(
  dates: readonly string[],
  shown: string,
): string[] {
  return [...new Set([...dates, shown])]
    .filter((date) => date <= shown)
    .sort()
    .slice(-HISTORY_DAYS);
}

export interface HistorySeries {
  id: string;
  title: string;
  own: boolean;
}

export interface ChartHistory {
  series: HistorySeries[];
  rows: Array<{ date: string } & Record<string, number | string | null>>;
}

export function chartHistory(
  days: readonly Pick<ChartPage, "capture" | "entries">[],
  shown: Pick<ChartPage, "entries" | "apps">,
): ChartHistory {
  const own = new Set(
    shown.apps
      .filter((link) => link.role === "own")
      .map((link) => link.storeAppId),
  );
  const series = [...shown.entries]
    .sort((a, b) => a.position - b.position)
    .slice(0, HISTORY_APPS)
    .map((entry) => ({
      id: entry.storeAppId,
      title: entry.title,
      own: own.has(entry.storeAppId),
    }));
  const rows = days.flatMap((day) => {
    if (!day.capture) return [];
    const positions = new Map(
      day.entries.map((entry) => [entry.storeAppId, entry.position]),
    );
    return [
      {
        date: day.capture.date,
        ...Object.fromEntries(
          series.map(({ id }) => [id, positions.get(id) ?? null]),
        ),
      },
    ];
  });
  return { series, rows };
}
