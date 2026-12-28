import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";

export function SessionCheck() {
  const t = useTranslations("navigation");
  return (
    <div role="status" aria-label={t("checkingSession")}>
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
    </div>
  );
}
