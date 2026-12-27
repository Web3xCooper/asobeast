import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export function FilteredEmpty({
  title,
  body = "Change or clear the filters to see the rows again.",
  onClear,
  clearLabel = "Clear filters",
}: {
  title: string;
  body?: string;
  onClear: () => void;
  clearLabel?: string;
}) {
  return (
    <EmptyState
      title={title}
      body={body}
      className="border-0"
      action={
        <Button variant="outline" size="sm" onClick={onClear}>
          <span>{clearLabel}</span>
        </Button>
      }
    />
  );
}
