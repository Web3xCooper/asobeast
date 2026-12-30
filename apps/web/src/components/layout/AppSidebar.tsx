import { useTranslations } from "next-intl";
import { BookOpen, Code2 } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { latestShown } from "@/lib/whats-new/release-notes";
import { OPEN_SOURCE_RELEASES } from "@/lib/whats-new/releases";
import {
  appVersion,
  appVersionLabel,
  releaseNotesUrl,
  sourceCodeUrl,
} from "./app-version";
import { WorkspaceBrandLink } from "./WorkspaceBrandLink";
import { AppSwitcher } from "./AppSwitcher";
import { SidebarLegalLinks } from "./SidebarLegalLinks";
import { SidebarNav } from "./SidebarNav";
import { WhatsNewMenuItem } from "./WhatsNewMenuItem";

const DOCUMENTATION_URL = "https://docs.asosage.com";

export function AppSidebar() {
  const t = useTranslations("navigation");
  const version = appVersionLabel();
  const latest = latestShown(OPEN_SOURCE_RELEASES, appVersion());

  return (
    <Sidebar collapsible="icon">
      <nav aria-label={t("mainNav")} className="flex min-h-0 flex-1 flex-col">
        <SidebarHeader>
          <WorkspaceBrandLink />
          <AppSwitcher />
        </SidebarHeader>

        <SidebarContent>
          <SidebarNav />
        </SidebarContent>

        <SidebarFooter>
          <SidebarMenu>
            <WhatsNewMenuItem latest={latest} />
            <SidebarMenuItem>
              <SidebarMenuButton asChild tooltip={t("documentation")}>
                <a
                  href={DOCUMENTATION_URL}
                  rel="noreferrer noopener"
                  target="_blank"
                >
                  <BookOpen />
                  <span>{t("documentation")}</span>
                </a>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton asChild tooltip={t("sourceCode")}>
                <a
                  href={sourceCodeUrl(appVersion())}
                  rel="noreferrer noopener"
                  target="_blank"
                >
                  <Code2 />
                  <span>{t("sourceCode")}</span>
                </a>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          <div className="px-2 pb-1 text-caption text-faint-foreground group-data-[collapsible=icon]:hidden">
            <p>{t("projectDescription")}</p>
            <SidebarLegalLinks />
            {version ? (
              <p>
                <a
                  href={releaseNotesUrl(version)}
                  rel="noreferrer noopener"
                  target="_blank"
                  title={t("releaseNotes")}
                  aria-label={t("releaseLinkLabel", { version })}
                  className="rounded-sm underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none"
                >
                  <span translate="no">{version}</span>
                </a>
              </p>
            ) : null}
          </div>
        </SidebarFooter>
      </nav>

      <SidebarRail />
    </Sidebar>
  );
}
