import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { AdminSection } from "@/lib/admin-sections";
import { viewerAdminAccess } from "@/lib/viewer";

export async function adminMetadata(
  section: AdminSection["label"],
): Promise<Metadata> {
  if ((await viewerAdminAccess()) === "denied") return {};
  const t = await getTranslations("admin");
  return {
    title: t("meta.title", { section: t(`sections.${section}`) }),
    description: t("meta.description"),
  };
}
