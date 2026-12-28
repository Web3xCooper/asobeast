import { useAdminText } from "@/lib/admin-text";
import type { SupportFailedJob } from "@asobeast/shared";
import { SheetSection } from "@/components/layout/SheetSection";
import { queueLabel } from "@/lib/admin-support";
import { jobLabel, supportDetail } from "@/lib/admin-detail";
import { SectionEmpty, SectionNote } from "./SectionNote";

export function WorkspaceFailedJobs({
  jobs,
  unavailable,
}: {
  jobs: SupportFailedJob[];
  unavailable: boolean;
}) {
  const text = useAdminText();
  const { t, count, instant } = text;
  return (
    <SheetSection title={t("sheet.failed")}>
      {jobs.length === 0 ? (
        <SectionEmpty>
          {unavailable ? t("sheet.unavailable") : t("sheet.noFailures")}
        </SectionEmpty>
      ) : (
        <ul
          aria-label={t("sheet.failed")}
          className="flex flex-col divide-y divide-border-subtle"
        >
          {jobs.map((job) => (
            <li
              key={`${job.queue}-${job.id}`}
              className="flex flex-col gap-1 py-2 text-dense"
            >
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span title={job.name} className="text-caption">
                  {jobLabel(job.name, text)}
                </span>
                <span className="text-muted-foreground">
                  {`${queueLabel(job.queue)} · ${t("sheet.attempts", count(job.attempts))} · ${job.failedAt ? instant(job.failedAt) : t("sheet.noTime")}`}
                </span>
              </div>
              <p className="text-caption wrap-anywhere text-muted-foreground">
                {supportDetail(job.reason, text)}
              </p>
            </li>
          ))}
        </ul>
      )}
      <SectionNote>{t("sheet.jobHelp")}</SectionNote>
    </SheetSection>
  );
}
