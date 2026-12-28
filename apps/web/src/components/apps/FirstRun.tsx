import { useTranslations } from "next-intl";
import { CheckCircle2 } from "lucide-react";
import { LEDE } from "@/components/layout/panel-classes";
import { Button } from "@/components/ui/button";
import { FreeImportButton } from "@/components/apptweak/FreeImport";
import { ImportAppDialog } from "./ImportAppDialog";

const DELIVERIES = [
  "firstRunPositions",
  "firstRunComparison",
  "firstRunActions",
] as const;

export function FirstRun() {
  const translate = useTranslations("appManagement");
  return (
    <div className="page-reading flex flex-col items-center gap-4 py-20 text-center">
      <div className="flex flex-col items-center gap-2">
        <h1 className="text-title text-balance">
          {translate("trackYourFirstApp")}
        </h1>
        <p className={LEDE}>
          {translate("typeYourAppsNameOrPasteItsStoreURL")}
        </p>
      </div>
      <ul
        aria-label={translate("whatYouGet")}
        className="flex max-w-md flex-col gap-2 text-left"
      >
        {DELIVERIES.map((delivery) => (
          <li
            key={delivery}
            className="flex items-start gap-2 text-body text-muted-foreground"
          >
            <CheckCircle2
              aria-hidden
              className="mt-0.5 size-4 shrink-0 text-success"
            />
            <span>{translate(delivery)}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <ImportAppDialog>
          <Button size="lg">{translate("importApp")}</Button>
        </ImportAppDialog>
        <FreeImportButton />
      </div>
    </div>
  );
}
