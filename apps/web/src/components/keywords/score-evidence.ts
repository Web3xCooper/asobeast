import type { TrackedKeywordItem } from "@asobeast/shared";
import {
  hasFloorAnswer,
  isScoreOutdated,
  scoreValue,
} from "@/lib/keyword-scores";
import {
  difficultySignalLines,
  lowerConfidenceLines,
  popularitySignalLines,
} from "./score-signals";

export function popularityEvidence(row: TrackedKeywordItem) {
  const value = scoreValue(row, "traffic");
  const native = !row.appTweak || row.appTweak.volume.source === "native";
  return {
    value,
    label: "Popularity",
    metric: "popularity",
    provenance: native ? row.scoreProvenance : null,
    details: native
      ? popularitySignalLines(
          row.scoreSignals ?? null,
          row.scoreProvenance?.source,
          value,
        )
      : [],
    outdated: native && isScoreOutdated(row),
    floorAnswer: native && hasFloorAnswer(row),
  } as const;
}

export function difficultyEvidence(row: TrackedKeywordItem) {
  const native = !row.appTweak || row.appTweak.difficulty.source === "native";
  return {
    value: scoreValue(row, "difficulty"),
    label: "Difficulty",
    metric: "difficulty",
    provenance: native ? row.scoreProvenance : null,
    details: native ? difficultySignalLines(row.scoreSignals ?? null) : [],
    outdated: native && isScoreOutdated(row),
  } as const;
}

export function opportunityEvidence(row: TrackedKeywordItem) {
  return {
    value: scoreValue(row, "opportunity"),
    label: "Opportunity",
    metric: "opportunity",
    emphasize: true,
    lowerConfidence: hasFloorAnswer(row),
    details: lowerConfidenceLines("opportunity", row.scoreSignals ?? null),
  } as const;
}
