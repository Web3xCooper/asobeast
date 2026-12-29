import { WorkspaceBrandingCard } from "@/components/settings/WorkspaceBrandingCard";
import { getTranslations } from "next-intl/server";
import { InterfaceLanguageSelect } from "@/components/layout/InterfaceLanguageSelect";
import { Suspense } from "react";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { PlanSection } from "@/components/settings/PlanSection";
import { TeamCard } from "@/components/settings/TeamCard";
import { TimeCard } from "@/components/settings/TimeCard";
import { ChecklistSettingsCard } from "@/components/checklist/ChecklistSettingsCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { ReplyTemplatesCard } from "@/components/settings/ReplyTemplatesCard";
import { SettingsIndex } from "@/components/settings/SettingsIndex";
import { SettingsSection } from "@/components/settings/SettingsSection";
import { BudgetCard } from "@/components/settings/BudgetCard";
import { DeliveryCard } from "@/components/settings/DeliveryCard";
import { EmailAlertsCard } from "@/components/settings/EmailAlertsCard";
import { WebhooksCard } from "@/components/settings/WebhooksCard";
import { WorkspaceDeletionCard } from "@/components/settings/WorkspaceDeletionCard";
import {
  BudgetCardSkeleton,
  DeliveryCardSkeleton,
  EmailAlertsCardSkeleton,
  WebhooksCardSkeleton,
} from "@/components/settings/skeletons";
import { pageReturnedFromCheckout } from "@/lib/checkout-return";
import { getQueryClient } from "@/lib/get-query-client";
import {
  accountPlanOptions,
  alertDeliveryOptions,
  alertsConfigOptions,
  budgetOptions,
  emailAlertsOptions,
  replyTemplatesOptions,
  webhooksOptions,
} from "@/lib/queries";
import { viewerIsOperator } from "@/lib/viewer";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const t = await getTranslations("navigation");
  const returnedFromCheckout = pageReturnedFromCheckout(await searchParams);
  const queryClient = getQueryClient();
  const [operator] = await Promise.all([
    viewerIsOperator(),
    returnedFromCheckout
      ? undefined
      : queryClient.prefetchQuery(accountPlanOptions),
    queryClient.prefetchQuery(webhooksOptions),
    queryClient.prefetchQuery(emailAlertsOptions),
    queryClient.prefetchQuery(alertsConfigOptions),
    queryClient.prefetchQuery(alertDeliveryOptions),
    queryClient.prefetchQuery(budgetOptions),
    queryClient.prefetchQuery(replyTemplatesOptions),
  ]);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <div className="@container/settings">
        <div className="mx-auto grid w-full max-w-[59rem] grid-cols-1 gap-x-12 @[59rem]/settings:grid-cols-[11rem_minmax(0,1fr)]">
          <SettingsIndex
            operator={operator}
            className="hidden @[59rem]/settings:block"
          />
          <div className="page-reading flex flex-col gap-8">
            <PageHeader title={t("settings")} />

            <PlanSection />

            {operator ? (
              <SettingsSection
                id="daily-capacity"
                title={t("capacity")}
                headed={false}
              >
                <Suspense fallback={<BudgetCardSkeleton />}>
                  <BudgetCard />
                </Suspense>
              </SettingsSection>
            ) : null}

            <SettingsSection
              id="getting-started"
              title={t("getStarted")}
              headed={false}
            >
              <ChecklistSettingsCard />
            </SettingsSection>

            <SettingsSection id="alerts" title={t("alerts")}>
              <Suspense fallback={<DeliveryCardSkeleton />}>
                <DeliveryCard />
              </Suspense>
              <div id="webhooks" className="scroll-mt-20">
                <Suspense fallback={<WebhooksCardSkeleton />}>
                  <WebhooksCard />
                </Suspense>
              </div>
              <div id="email-alerts" className="scroll-mt-20">
                <Suspense fallback={<EmailAlertsCardSkeleton />}>
                  <EmailAlertsCard />
                </Suspense>
              </div>
            </SettingsSection>

            <SettingsSection
              id="reply-templates"
              title={t("replyTemplates")}
              headed={false}
            >
              <ReplyTemplatesCard />
            </SettingsSection>

            <SettingsSection id="time" title={t("timeSettings")} headed={false}>
              <TimeCard />
              <InterfaceLanguageSelect signedIn />
            </SettingsSection>

            <SettingsSection id="team" title={t("team")} headed={false}>
              <TeamCard />
            </SettingsSection>

            <SettingsSection
              id="workspace"
              title={t("workspace")}
              headed={false}
            >
              <WorkspaceBrandingCard />
              <WorkspaceDeletionCard />
            </SettingsSection>
          </div>
        </div>
      </div>
    </HydrationBoundary>
  );
}
