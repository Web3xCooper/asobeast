import { useAdminText } from "@/lib/admin-text";
import type { SupportWorkspaceDetail } from "@asobeast/shared";
import { SheetSection } from "@/components/layout/SheetSection";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  onDemandRows,
  usageRows,
  type LabelledValue,
} from "@/lib/admin-support";

function LimitTable({
  caption,
  captionClassName,
  valueHeader,
  rows,
}: {
  caption: string;
  captionClassName: string;
  valueHeader: string;
  rows: LabelledValue[];
}) {
  const { t } = useAdminText();
  return (
    <Table density="compact">
      <TableCaption className={captionClassName}>{caption}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{t("sheet.limit")}</TableHead>
          <TableHead numeric>{valueHeader}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.label}>
            <TableCell className="whitespace-normal">
              <span>{row.label}</span>
            </TableCell>
            <TableCell numeric className="whitespace-normal">
              <span>{row.value}</span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function WorkspaceLimits({
  workspace,
}: {
  workspace: SupportWorkspaceDetail;
}) {
  const text = useAdminText();
  const { t } = text;
  const onDemand = onDemandRows(workspace.limits.onDemand, text);
  return (
    <SheetSection title={t("sheet.limits")}>
      <LimitTable
        caption={t("sheet.limits")}
        captionClassName="sr-only"
        valueHeader={t("sheet.used")}
        rows={usageRows(workspace.limits, workspace, text)}
      />
      {onDemand.length > 0 ? (
        <LimitTable
          caption={t("sheet.demand")}
          captionClassName="mt-2 mb-2 caption-top text-left text-label text-muted-foreground"
          valueHeader={t("sheet.allowed")}
          rows={onDemand}
        />
      ) : null}
    </SheetSection>
  );
}
