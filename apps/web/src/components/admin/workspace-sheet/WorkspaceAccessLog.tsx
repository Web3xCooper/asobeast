import { useAdminText } from "@/lib/admin-text";
import type { SupportAccessEntry, SupportOutcome } from "@asobeast/shared";
import { SheetSection } from "@/components/layout/SheetSection";
import { supportActionLabel, supportOutcomeLabel } from "@/lib/admin-support";
import { supportDetail } from "@/lib/admin-detail";
import { SectionNote } from "./SectionNote";

const OUTCOME_TONE: Record<SupportOutcome, string> = {
  attempted: "text-muted-foreground",
  succeeded: "text-foreground",
  failed: "text-destructive",
};

function AccessEntry({ entry }: { entry: SupportAccessEntry }) {
  const text = useAdminText();
  return (
    <li className="flex flex-col gap-1 py-2 text-dense">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-medium">
          {supportActionLabel(entry.action, text)}
        </span>
        <span className={OUTCOME_TONE[entry.outcome]}>
          {supportOutcomeLabel(entry.outcome, text)}
        </span>
      </div>
      <div className="flex flex-wrap gap-x-2 text-caption text-muted-foreground">
        <span translate="no" className="wrap-anywhere">
          {entry.actorEmail}
        </span>
        <span>{text.instant(entry.at)}</span>
      </div>
      {entry.reason ? (
        <blockquote
          dir="auto"
          className="border-l-2 border-border pl-3 wrap-anywhere"
        >
          {entry.reason}
        </blockquote>
      ) : null}
      {entry.detail ? (
        <p className="text-caption wrap-anywhere text-muted-foreground">
          {supportDetail(entry.detail, text)}
        </p>
      ) : null}
    </li>
  );
}

export function WorkspaceAccessLog({
  entries,
}: {
  entries: SupportAccessEntry[];
}) {
  const { t } = useAdminText();
  return (
    <SheetSection title={t("sheet.access")}>
      <ul
        aria-label={t("sheet.access")}
        className="flex flex-col divide-y divide-border-subtle"
      >
        {entries.map((entry, index) => (
          <AccessEntry
            key={`${entry.at}-${entry.action}-${index}`}
            entry={entry}
          />
        ))}
      </ul>
      <SectionNote>{t("sheet.accessHelp")}</SectionNote>
    </SheetSection>
  );
}
