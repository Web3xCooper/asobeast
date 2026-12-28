import { useTranslations } from "next-intl";
export function RowCount({
  shown,
  total,
  noun,
}: {
  shown: number;
  total: number;
  noun: string;
}) {
  const workspaceText = useTranslations("workspace");
  return (
    <p className="text-body text-muted-foreground" aria-live="polite">
      {workspaceText.rich("rowCountValueShownValueOfValueTotal", {
        shown: String(shown),
        total: String(total),
        value: (chunks) => (
          <span className="numeric font-medium text-foreground">{chunks}</span>
        ),
      })}
      <span>{` ${total === 1 ? noun : `${noun}s`}`}</span>
    </p>
  );
}
