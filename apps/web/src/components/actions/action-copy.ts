import { createTranslator, type useTranslations } from "next-intl";
import actions from "../../../messages/en/actions.json";
import {
  RANK_DEPTH,
  type ActionCategory,
  type ActionEvidence,
  type ActionPriority,
  type ActionRule,
  type ActionStatus,
  type ConversionInvestigateDropEvidence,
  type KeywordPruneEvidence,
  type RankInvestigateDropEvidence,
  type ReviewsInvestigateRatingDeclineEvidence,
} from "@asobeast/shared";
import {
  formatCountryForLocale,
  formatDay,
  formatList,
  formatMeasure,
} from "@/lib/format";

const measure = (value: number | null): string =>
  value === null ? "—" : formatMeasure(value);

export const percent = (ratio: number | null): string =>
  ratio === null ? "—" : `${(ratio * 100).toFixed(1)}%`;

export const ACTION_RULE_LABEL: Record<ActionRule, string> = {
  "keyword.add_uncovered": "Uncovered keywords",
  "keyword.defend": "Keywords to defend",
  "keyword.prune": "Keywords to prune",
  "rank.investigate_drop": "Rank drops",
  "serp.hold_volatile": "Volatile results",
  "audit.fix_factor": "Weak audit factors",
  "reviews.investigate_theme": "Review themes",
  "market.improve_country": "Underperforming markets",
  "keyword.push_to_top10": "Near the top 10",
  "metadata.fix_lint": "Store rule problems",
  "rank.investigate_unexplained_drop": "Unexplained drops",
  "competitor.investigate_overtake": "Competitor overtakes",
  "reviews.investigate_rating_decline": "Rating declines",
  "reviews.reply_negative": "Unanswered reviews",
  "listing.ship_update": "Stale listings",
  "conversion.investigate_drop": "Conversion drops",
  "listing.cpp_underperforms": "Weak product pages",
};

export const ACTION_PRIORITY_LABEL: Record<ActionPriority, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

export const ACTION_PRIORITY_TONE: Record<ActionPriority, string> = {
  critical: "text-priority-critical",
  high: "text-priority-high",
  medium: "text-priority-medium",
  low: "text-priority-low",
};

export const ACTION_CATEGORY_LABEL: Record<ActionCategory, string> = {
  metadata: "Metadata",
  competition: "Competition",
  regression: "Regression",
  conversion: "Conversion",
  reputation: "Reputation",
  markets: "Markets",
  hygiene: "Hygiene",
};

export const ACTION_STATUS_LABEL: Record<ActionStatus, string> = {
  OPEN: "Open",
  SNOOZED: "Snoozed",
  DONE: "Done",
  DISMISSED: "Dismissed",
  RESOLVED: "Resolved",
};

export function reportedSince(
  evidence: ActionEvidence,
  seenAt?: string,
): string | null {
  if (!("since" in evidence) || !evidence.since || !seenAt) return null;
  return evidence.since < seenAt.slice(0, 10) ? evidence.since : null;
}

const TRAFFIC_ROSE_SHARE = 0.1;

function dropSummary(
  evidence: RankInvestigateDropEvidence,
  t: EvidenceTranslation,
  locale?: string,
): string {
  const fields = formatList(
    evidence.fields.map((field) => t(`field_${field}`).toLowerCase()),
    locale,
  );
  const day = formatDay(evidence.changedAt, locale);
  const fell = evidence.droppedKeywords.length;
  if (fell === 0) {
    return t("changeVisibility", {
      fields: fields,
      day: day,
      before: measure(evidence.visibilityBefore),
      after: measure(evidence.visibilityAfter),
    });
  }
  return t("changeKeywords", {
    fields: fields,
    day: day,
    count: fell,
    value: measure(fell),
  });
}

function ratingSummary(
  evidence: ReviewsInvestigateRatingDeclineEvidence,
  t: EvidenceTranslation,
  locale?: string,
): string {
  const { recentDays, release } = evidence;
  const figures = {
    days: String(recentDays),
    recent: measure(evidence.recentAverage),
    baseline: measure(evidence.baselineAverage),
  };
  const count = evidence.markets?.length ?? 0;
  const markets = { count, value: measure(count) };
  if (release) {
    const released = {
      ...figures,
      version: release.version,
      day: formatDay(release.releasedOn, locale),
    };
    return count > 0
      ? t("ratingReleaseMarkets", { ...released, ...markets })
      : t("ratingRelease", released);
  }
  return count > 0
    ? t("ratingMarkets", { ...figures, ...markets })
    : t("ratingNoTheme", figures);
}

function conversionSummary(
  evidence: ConversionInvestigateDropEvidence,
  t: EvidenceTranslation,
): string {
  const before = evidence.pageViewConversionBefore;
  const after = evidence.pageViewConversionAfter;
  if (typeof before !== "number" || typeof after !== "number") {
    return t("conversionCounts", {
      after: measure(evidence.getsAfter),
      before: measure(evidence.getsBefore),
      viewsAfter: measure(evidence.pageViewsAfter),
      viewsBefore: measure(evidence.pageViewsBefore),
      days: String(evidence.windowDays),
    });
  }
  const rate = {
    before: percent(before),
    after: percent(after),
    days: String(evidence.windowDays),
  };
  const rose =
    evidence.pageViewsAfter >
    evidence.pageViewsBefore * (1 + TRAFFIC_ROSE_SHARE);
  return rose
    ? t("conversionTraffic", {
        ...rate,
        viewsBefore: measure(evidence.pageViewsBefore),
        viewsAfter: measure(evidence.pageViewsAfter),
      })
    : t("conversionRate", rate);
}

type EvidenceTranslation = ReturnType<
  typeof useTranslations<"actions.evidenceSummary">
>;

const englishEvidenceSummary = createTranslator({
  locale: "en",
  timeZone: "UTC",
  messages: { actions },
  namespace: "actions.evidenceSummary",
});

export function summarizeEvidence(
  evidence: ActionEvidence,
  seenAt?: string,
  t: EvidenceTranslation = englishEvidenceSummary,
  locale?: string,
): string {
  const since = reportedSince(evidence, seenAt);
  switch (evidence.rule) {
    case "keyword.add_uncovered":
      return t("uncovered", {
        opportunity: String(measure(evidence.opportunity)),
        volume: String(measure(evidence.volume)),
      });
    case "keyword.defend":
      return t("defend", {
        entrants: String(measure(evidence.entrants.length)),
        ahead: String(measure(evidence.entrantsAtOrAbove)),
      });
    case "keyword.prune":
      return t("prune", {
        ranked: String(measure(evidence.rankedDays)),
        checked: String(measure(evidence.checkedDays)),
        requests: String(measure(evidence.dailyRequestsSaved)),
      });
    case "rank.investigate_drop":
      return dropSummary(evidence, t, locale);
    case "serp.hold_volatile":
      return t("volatile", {
        volatility: String(measure(evidence.volatility)),
      });
    case "audit.fix_factor":
      return t("auditFactor", {
        factor: evidence.factorLabel,
        score: measure(evidence.score),
        weight: measure(evidence.weight),
        day: evidence.auditDate,
      });
    case "reviews.investigate_theme": {
      const { theme, version, mentions, previousMentions } = evidence;
      const args = {
        theme,
        mentions: measure(mentions),
        before: measure(previousMentions),
      };
      return version == null
        ? t("themeLatest", args)
        : t("themeVersion", { ...args, version });
    }
    case "market.improve_country":
      return t("country", {
        market: String(evidence.country.toUpperCase()),
        gap: String(measure(evidence.gap)),
        home: String(evidence.homeCountry.toUpperCase()),
      });
    case "keyword.push_to_top10":
      return t("push", {
        position: String(evidence.latestPosition),
        volume: String(measure(evidence.volume)),
        inBand: String(measure(evidence.daysInBand)),
        days: String(measure(evidence.windowDays)),
      });
    case "rank.investigate_unexplained_drop":
      if (since) {
        return t("visibilitySince", {
          market: formatCountryForLocale(evidence.country, locale),
          day: formatDay(since, locale),
          before: measure(evidence.visibilityBefore),
          after: measure(evidence.visibilityAfter),
        });
      }
      return t("visibilityDrop", {
        market: evidence.country.toUpperCase(),
        before: measure(evidence.visibilityBefore),
        after: measure(evidence.visibilityAfter),
        count: evidence.droppedKeywords.length,
        value: measure(evidence.droppedKeywords.length),
      });
    case "competitor.investigate_overtake": {
      const { competitorName, changedAt, keywords } = evidence;
      const args = {
        day: formatDay(changedAt, locale),
        count: keywords.length,
        value: measure(keywords.length),
      };
      return competitorName == null
        ? t("overtakeUnnamed", args)
        : t("overtakeNamed", { ...args, competitor: competitorName });
    }
    case "reviews.investigate_rating_decline":
      if (since) {
        return t("ratingSince", {
          day: formatDay(since, locale),
          before: measure(evidence.baselineAverage),
          recent: measure(evidence.recentAverage),
          days: String(evidence.recentDays),
        });
      }
      return ratingSummary(evidence, t, locale);
    case "reviews.reply_negative":
      return t("reply", {
        unanswered: String(measure(evidence.unanswered)),
        checked: String(measure(evidence.checked)),
        days: String(evidence.windowDays),
      });
    case "listing.ship_update":
      return evidence.competitorMedianDays === null
        ? t("shipOnly", { days: measure(evidence.daysSinceUpdate) })
        : t("shipMedian", {
            days: measure(evidence.daysSinceUpdate),
            median: measure(evidence.competitorMedianDays),
          });
    case "conversion.investigate_drop":
      if (since) {
        return t("conversionSince", {
          day: formatDay(since, locale),
          before: measure(evidence.getsBefore),
          after: measure(evidence.getsAfter),
          days: String(evidence.windowDays),
        });
      }
      return conversionSummary(evidence, t);
    case "listing.cpp_underperforms":
      return t("cpp", {
        page: String(evidence.pageTitle),
        rate: String(percent(evidence.pageConversion)),
        defaultRate: String(percent(evidence.defaultConversion)),
        days: String(evidence.windowDays),
      });
    case "metadata.fix_lint": {
      const { field, issues, chars, limit } = evidence;
      return t("metadataLint", {
        field: t(`field_${field}`),
        count: issues.length,
        value: measure(issues.length),
        chars: measure(chars),
        limit: measure(limit),
      });
    }
    default: {
      const never: never = evidence;
      return never;
    }
  }
}

export function searchedDepth(evidence: KeywordPruneEvidence): number | null {
  const depth = evidence.checkedDepth;
  return typeof depth === "number" && depth < RANK_DEPTH ? depth : null;
}

export const ACTION_EVIDENCE_UNAVAILABLE =
  "Evidence unavailable for this stored action — it will be rebuilt on the next run.";

export const ACTION_IMPACT_CAPTION =
  "Estimated impact, computed from the evidence below. It is not a prediction of downloads, revenue or rank.";

export const ACTION_AI_DISCLAIMER =
  "AI summary of the evidence above. The recommendation, priority and impact are computed deterministically.";
