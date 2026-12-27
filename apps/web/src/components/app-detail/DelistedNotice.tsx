import { useTranslations } from "next-intl";
import { TriangleAlert } from "lucide-react";
import type { AppDetail } from "@asobeast/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { LocalTime } from "@/components/layout/LocalTime";
import { formatCountry, storeLabel } from "@/lib/format";

export function DelistedNotice({
  detail,
  since,
}: {
  detail: AppDetail;
  since: string;
}) {
  const store = storeLabel(detail.store);
  const t = useTranslations("appManagement");
  return (
    <Alert variant="warning" role="note">
      <TriangleAlert aria-hidden="true" />
      <AlertTitle>{t("delistedTitle", { store })}</AlertTitle>
      <AlertDescription>
        <p>
          {t.rich("delistedHistory", {
            text: (value) => <span>{value}</span>,
            date: () => <LocalTime value={since} form="date" />,
            store,
            appId: detail.storeAppId,
            market: formatCountry(detail.country),
          })}
        </p>
        <p>
          {t(
            detail.isCompetitor ? "delistedCompetitorHelp" : "delistedAppHelp",
          )}
        </p>
      </AlertDescription>
    </Alert>
  );
}
