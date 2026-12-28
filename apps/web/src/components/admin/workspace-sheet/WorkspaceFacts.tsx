import { useAdminText } from "@/lib/admin-text";
import { Fragment } from "react";
import type { SupportWorkspaceSummary } from "@asobeast/shared";
import { SheetSection } from "@/components/layout/SheetSection";
import { workspaceFacts } from "./workspace-facts";

export function WorkspaceFacts({
  workspace,
}: {
  workspace: SupportWorkspaceSummary;
}) {
  const text = useAdminText();
  const { t } = text;
  return (
    <SheetSection title={t("sheet.facts")}>
      <dl className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-x-4 gap-y-2 text-dense">
        {workspaceFacts(workspace, text).map((fact) => (
          <Fragment key={fact.label}>
            <dt className="text-muted-foreground">{fact.label}</dt>
            <dd className="wrap-anywhere">{fact.value}</dd>
          </Fragment>
        ))}
      </dl>
      {workspace.suspendedReason ? (
        <figure className="flex flex-col gap-1">
          <figcaption className="text-label text-muted-foreground">
            {t("sheet.suspension")}
          </figcaption>
          <blockquote
            dir="auto"
            className="border-l-2 border-border pl-3 text-dense wrap-anywhere"
          >
            {workspace.suspendedReason}
          </blockquote>
        </figure>
      ) : null}
    </SheetSection>
  );
}
