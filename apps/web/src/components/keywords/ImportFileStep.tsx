"use client";

import { useTranslations } from "next-intl";
import { Download, FileUp } from "lucide-react";
import { KEYWORD_IMPORT_LIMIT } from "@asobeast/shared";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { downloadCsv, toCsv } from "@/lib/csv";
import { formatNumber } from "@/lib/format";

const TEMPLATE = toCsv(
  ["keyword", "country", "tags", "note"],
  [
    ["habit tracker", "us", "core; brand", "Launch keyword"],
    ["streak counter", "pl", "testing", null],
  ],
);

export function ImportFileStep({
  fileName,
  onChoose,
  disabled,
}: {
  fileName: string | null;
  onChoose: (file: File | undefined) => void;
  disabled: boolean;
}) {
  const translateKeywords = useTranslations("keywords");
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="keyword-import-file">
        {translateKeywords("keywordFile")}
      </Label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id="keyword-import-file"
          type="file"
          accept=".csv,.tsv,.txt,text/csv,text/plain"
          className="peer sr-only"
          disabled={disabled}
          onChange={(event) => onChoose(event.target.files?.[0])}
        />
        <Button
          asChild
          variant="outline"
          size="sm"
          className="cursor-pointer peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-disabled:pointer-events-none peer-disabled:text-muted-foreground"
        >
          <label htmlFor="keyword-import-file">
            <FileUp aria-hidden />
            {fileName
              ? translateKeywords("chooseAnotherFile")
              : translateKeywords("chooseAFile")}
          </label>
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => downloadCsv("keyword-import-template.csv", TEMPLATE)}
        >
          <Download aria-hidden />
          {translateKeywords("downloadTemplate")}
        </Button>
      </div>
      <p className="text-caption text-muted-foreground">
        {fileName
          ? translateKeywords("reading", {
              fileName,
              limit: formatNumber(KEYWORD_IMPORT_LIMIT),
            })
          : translateKeywords("utf8OrUtf16Separated", {
              limit: formatNumber(KEYWORD_IMPORT_LIMIT),
            })}
      </p>
    </div>
  );
}
