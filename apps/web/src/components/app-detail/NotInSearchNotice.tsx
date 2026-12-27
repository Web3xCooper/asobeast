import { useTranslations } from "next-intl";
import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function NotInSearchNotice() {
  const translate = useTranslations("appManagement");
  return (
    <Alert variant="warning" role="note">
      <TriangleAlert aria-hidden="true" />
      <AlertTitle>{translate("notListedInIPhoneSearch")}</AlertTitle>
      <AlertDescription>
        {translate(
          "thisAppIsNotAvailableOnIPhoneAndAsoBeastReadsIPhoneSearchSoItsKeywordsAreNeverFoundWithinTheCheckedDepthAndItsVisibilityStaysAt0",
        )}
      </AlertDescription>
    </Alert>
  );
}
