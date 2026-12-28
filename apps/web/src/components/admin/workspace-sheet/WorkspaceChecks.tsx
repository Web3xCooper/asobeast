import { useAdminText } from "@/lib/admin-text";
import type { SupportRunDay } from "@asobeast/shared";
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
import { formatDayMonth } from "@/lib/format";
import { SectionEmpty, SectionNote } from "./SectionNote";

export function WorkspaceChecks({ days }: { days: SupportRunDay[] }) {
  const { t, n, locale } = useAdminText();
  return (
    <SheetSection title={t("sheet.checks")}>
      {days.length === 0 ? (
        <SectionEmpty>{t("sheet.noChecks")}</SectionEmpty>
      ) : (
        <Table density="compact">
          <TableCaption className="sr-only">
            {t("sheet.checksCaption")}
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>{t("sheet.day")}</TableHead>
              <TableHead numeric>{t("sheet.checked")}</TableHead>
              <TableHead numeric>{t("sheet.missing")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {days.map((day) => (
              <TableRow key={day.date}>
                <TableCell>
                  <span>{formatDayMonth(day.date, locale)}</span>
                </TableCell>
                <TableCell numeric>
                  <span>{n(day.captured)}</span>
                </TableCell>
                <TableCell numeric>
                  <span>{n(day.unresolved)}</span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <SectionNote>{t("sheet.checkHelp")}</SectionNote>
    </SheetSection>
  );
}
