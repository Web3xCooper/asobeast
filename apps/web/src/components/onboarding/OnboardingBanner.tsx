"use client";

import { useSetupTranslations } from "@/components/onboarding/setup-translate";

import { useLocale } from "next-intl";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ListChecks } from "lucide-react";
import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { portfolioOptions } from "@/lib/queries";
import {
  bannerApps,
  progressPercent,
  progressSentence,
  progressValueLabel,
  type AppInSetup,
} from "./setup-progress";
import { useSetupDismissal } from "./use-setup-dismissal";

export function OnboardingBanner() {
  const { data } = useSuspenseQuery(portfolioOptions);
  const picked = bannerApps(data.apps);
  return picked ? <SetupBanner app={picked.app} more={picked.more} /> : null;
}

function SetupBanner({ app, more }: { app: AppInSetup; more: number }) {
  const translate = useSetupTranslations();
  const locale = useLocale();
  const dismiss = useSetupDismissal(app.id);

  return (
    <Alert
      role="status"
      className="items-center gap-y-3 sm:grid-cols-[auto_1fr_auto]"
    >
      <ListChecks />
      <AlertDescription className="flex flex-col gap-2">
        <span>
          {progressSentence(app.name, app.setup, translate, locale)}
          {more > 0 ? (
            <>
              {" · "}
              <Link href="/?view=cards" className="link-underline">
                {translate("bannerMore", { count: more })}
              </Link>
            </>
          ) : null}
        </span>
        <Progress
          value={progressPercent(app.setup)}
          aria-label={translate("setupProgress")}
          getValueLabel={() => progressValueLabel(app.setup, translate)}
          className="max-w-xs"
        />
      </AlertDescription>
      <div className="col-span-full flex flex-wrap gap-2 sm:col-span-1 sm:col-start-3 sm:row-span-2">
        <Button asChild size="sm">
          <Link href={`/apps/${app.id}/setup`}>{translate("resumeSetup")}</Link>
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={dismiss.isPending}
          onClick={() => dismiss.mutate()}
        >
          {translate("dismiss")}
        </Button>
      </div>
    </Alert>
  );
}
