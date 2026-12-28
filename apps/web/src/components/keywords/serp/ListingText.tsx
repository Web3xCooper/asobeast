import { useTranslations } from "next-intl";
import { MatchedText } from "@/components/keyword-match/MatchedText";
import { Separated } from "@/components/ui/separated";
import { formatDayMonth } from "@/lib/format";
import type { ListingLine } from "./listing-line";

export function ListingText({ line }: { line: ListingLine }) {
  const translateKeywords = useTranslations("keywords");
  return (
    <span
      dir="auto"
      className="text-caption whitespace-normal text-muted-foreground wrap-anywhere"
    >
      <Separated
        parts={[
          <span key="text" translate="no">
            <MatchedText
              segments={line.segments?.map((segment) => ({
                ...segment,
                surface: line.surface,
              }))}
              fallback={line.text}
            />
          </span>,
          ...(line.seenOn
            ? [
                <span key="seen" className="whitespace-nowrap">
                  {translateKeywords("asOf", {
                    date: formatDayMonth(line.seenOn),
                  })}
                </span>,
              ]
            : []),
        ]}
      />
    </span>
  );
}
