import { useTranslations } from "next-intl";
import { LocalTime } from "@/components/layout/LocalTime";

export function AddedCell({ trackedAt }: { trackedAt: string | null }) {
  const translate = useTranslations("keywords");
  if (trackedAt === null) {
    return (
      <span
        className="text-muted-foreground"
        aria-label={translate("addedUnknown")}
      >
        —
      </span>
    );
  }
  return (
    <LocalTime
      value={trackedAt}
      form="date"
      className="numeric whitespace-nowrap"
    />
  );
}
