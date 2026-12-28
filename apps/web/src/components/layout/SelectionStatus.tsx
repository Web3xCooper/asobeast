import { useTranslations } from "next-intl";
import { formatNumber } from "@/lib/format";

export function SelectionStatus({ count }: { count: number }) {
  const navigationText = useTranslations("navigation");
  return (
    <p role="status" className="sr-only">
      {count > 0
        ? navigationText("selectionStatusCountSelected", {
            count: formatNumber(count),
          })
        : null}
    </p>
  );
}
