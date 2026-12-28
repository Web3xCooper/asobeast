import { useTranslations } from "next-intl";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LEDE } from "./panel-classes";

export function NotFoundCard({ backLabel }: { backLabel?: string }) {
  const navigationText = useTranslations("navigation");
  return (
    <div className="page-reading flex flex-col items-center gap-4 py-16 text-center">
      <div className="flex flex-col items-center gap-2">
        <h1 className="text-title text-balance">
          {navigationText("notFoundCardPageNotFound")}
        </h1>
        <p className={LEDE}>
          {navigationText("notFoundCardThereIsNothingAtThisAddress")}
        </p>
      </div>
      <Button asChild>
        <Link href="/">{backLabel ?? navigationText("backToDashboard")}</Link>
      </Button>
    </div>
  );
}
