import { useTranslations } from "next-intl";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { ClosedAdminAccess } from "@/lib/admin-access";

const GUIDE_URL =
  "https://docs.asobeast.com/security/admin-surfaces#when-the-operators-workspace-has-no-plan";

export function AdminAccessNotice({ access }: { access: ClosedAdminAccess }) {
  const t = useTranslations("admin");

  return (
    <section
      aria-labelledby="admin-access-title"
      className="flex flex-col items-center gap-4 py-16 text-center"
    >
      <div className="flex flex-col gap-1">
        <h2 id="admin-access-title" className="text-heading">
          {t(`access.${access}.title`)}
        </h2>
        <p className="max-w-lg text-body text-muted-foreground">
          {t(`access.${access}.body`)}
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link href="/upgrade">{t(`access.${access}.choose`)}</Link>
        </Button>
        <Button asChild variant="outline">
          <a href={GUIDE_URL} target="_blank" rel="noreferrer">
            <span>{t("access.guide")}</span>
            <span className="sr-only">{t("newTab")}</span>
          </a>
        </Button>
      </div>
    </section>
  );
}
