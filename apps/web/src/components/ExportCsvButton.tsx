import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { Download } from "lucide-react";
import { SubjectButton } from "@/components/SubjectButton";

type ExportCsvButtonProps = Omit<
  ComponentProps<typeof SubjectButton>,
  "icon" | "label"
>;

export function ExportCsvButton(props: ExportCsvButtonProps) {
  const workspaceText = useTranslations("workspace");
  return (
    <SubjectButton
      icon={<Download aria-hidden />}
      label={workspaceText("exportCsvButtonExportCsv")}
      {...props}
    />
  );
}
