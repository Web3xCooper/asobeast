import { useTranslations } from "next-intl";
import type { ActionEvidence } from "@asobeast/shared";
import { LocalTime } from "@/components/layout/LocalTime";
import { UtcDaysNote } from "@/components/layout/UtcDaysNote";
import { Badge } from "@/components/ui/badge";
import { GradedNumber } from "@/components/ui/graded";
import { grade } from "@/lib/grade";
import {
  evidenceSections,
  type EvidenceFact,
  type EvidenceList,
} from "./evidence-sections";

const evidenceLabels = [
  ["Opportunity", "opportunity"],
  ["Volume", "volume"],
  ["Difficulty", "difficulty"],
  ["Best position", "bestPosition"],
  ["Market", "market"],
  ["Competitor", "competitor"],
  ["Ranked days", "rankedDays"],
  ["Checked days", "checkedDays"],
  ["Indexed fields", "indexedFields"],
  ["Uncovered in", "uncoveredIn"],
  ["Changed fields", "changedFields"],
  ["Keywords that fell", "keywordsThatFell"],
  ["Checks to fix", "checksToFix"],
  ["New in the top 10", "newInTopTen"],
  ["Also fell in", "alsoFellIn"],
  ["Problems to fix", "problemsToFix"],
  ["Strong fields", "strongFields"],
  ["Covered only by", "coveredOnlyBy"],
  ["Rules held back", "rulesHeldBack"],
  ["Keywords they passed you on", "overtakenKeywords"],
] as const;

const evidenceLabelKeys = new Map<string, (typeof evidenceLabels)[number][1]>(
  evidenceLabels,
);

function FactValue({ fact }: { fact: EvidenceFact }) {
  const { value } = fact;
  if (typeof value !== "string") {
    return <LocalTime value={value.moment} form={value.form} />;
  }
  if (!fact.grade) return <>{value}</>;
  return (
    <GradedNumber
      value={value}
      grade={grade(fact.grade.metric, fact.grade.value)}
      label={fact.label}
    />
  );
}

function EvidenceLists({ lists }: { lists: EvidenceList[] }) {
  return lists.map((list) => (
    <div key={list.label} className="flex flex-col gap-1.5">
      <p className="text-label text-muted-foreground">{list.label}</p>
      <ul className="flex list-none flex-wrap gap-1.5 p-0">
        {list.items.map((entry) => (
          <li key={`${entry.text}~${entry.detail ?? ""}`}>
            <Badge variant="outline" className="h-auto whitespace-normal">
              {entry.text}
              {entry.detail ? (
                <span className="numeric text-muted-foreground">
                  {entry.detail}
                </span>
              ) : null}
            </Badge>
          </li>
        ))}
      </ul>
    </div>
  ));
}

export function ActionEvidencePanel({
  evidence,
  seenAt,
}: {
  evidence: ActionEvidence | null;
  seenAt?: string;
}) {
  const t = useTranslations("actions.evidenceLabels");
  const summaryText = useTranslations("actions.evidenceSummary");
  if (!evidence) {
    return (
      <p className="text-dense text-muted-foreground">{t("unavailable")}</p>
    );
  }

  const { facts, lists, summary, utcDays } = evidenceSections(
    evidence,
    seenAt,
    summaryText,
  );
  const localizeLabel = (label: string) => {
    const key = evidenceLabelKeys.get(label);
    return key ? t(key) : label;
  };

  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-body @sm/sheet:grid-cols-3">
        {facts.map((fact) => (
          <div
            key={fact.label}
            className="flex flex-col gap-0.5 border-b border-dashed border-border/60 pb-1"
          >
            <dt className="text-caption text-muted-foreground">
              {localizeLabel(fact.label)}
            </dt>
            <dd className="numeric font-medium">
              <FactValue fact={{ ...fact, label: localizeLabel(fact.label) }} />
            </dd>
          </div>
        ))}
      </dl>
      {utcDays ? <UtcDaysNote /> : null}
      <EvidenceLists
        lists={lists.map((list) => ({
          ...list,
          label: localizeLabel(list.label),
        }))}
      />
      <p className="text-body">{summary}</p>
    </div>
  );
}
