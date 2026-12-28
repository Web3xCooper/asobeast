import { useTranslations } from "next-intl";
import { markedParts } from "./density-marks";

export function HighlightedText({ text, row }: { text: string; row: string }) {
  const translate = useTranslations("metadata");
  return (
    <div
      role="region"
      aria-label={translate("highlightedText.descriptionWithMarked", { row })}
      className="rounded-lg border border-border-subtle px-3 py-2"
    >
      <p dir="auto" className="text-body whitespace-pre-wrap text-foreground">
        {markedParts(text, row).map((part) =>
          part.marked ? (
            <mark
              key={part.start}
              className="rounded-sm bg-brand-subtle text-foreground underline decoration-brand-mark decoration-2 underline-offset-2"
            >
              {part.text}
            </mark>
          ) : (
            <span key={part.start}>{part.text}</span>
          ),
        )}
      </p>
    </div>
  );
}
