import { useTranslations } from "next-intl";
import Link from "next/link";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ActionDetail, ActionItem } from "@asobeast/shared";
import { LocalTime } from "@/components/layout/LocalTime";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isNotFound } from "@/lib/api";
import { ACTION_STEPS_NOTICE } from "@/lib/suggestion-copy";
import { workbenchDraftLink } from "./action-links";
import { ActionEvidencePanel } from "./ActionEvidencePanel";
import { ActionExplain } from "./ActionExplain";
import { ActionImpactMeter } from "./ActionImpactMeter";
import { ActionHistory } from "./ActionHistory";
import { ActionNote } from "./ActionNote";
import { ActionOutcome } from "./ActionOutcome";
import { ActionSteps } from "./ActionSteps";
import { ActionTrendChart } from "./ActionTrendChart";

export const ACTION_NOT_FOUND =
  "This action no longer exists. It may have been pruned after 180 days.";

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-heading">{title}</h3>
      {children}
    </section>
  );
}

function SampleReviews({ item }: { item: ActionItem }) {
  const translate = useTranslations("actions");
  if (item.evidence?.rule !== "reviews.investigate_theme") return null;
  return (
    <Link
      href={`/apps/${item.scope.appId}/reviews`}
      className="self-start text-dense font-medium underline-offset-4 hover:underline"
    >
      {translate("readTheSampleReviews")}
    </Link>
  );
}

function TryInWorkbench({ item }: { item: ActionItem }) {
  const translate = useTranslations("actions");
  const href = workbenchDraftLink(item);
  if (!href) return null;
  return (
    <Link
      href={href}
      className="self-start text-dense font-medium underline-offset-4 hover:underline"
    >
      {translate("tryItInTheWorkbench")}
    </Link>
  );
}

export function ActionDetailBodySkeleton() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

export function ActionDetailBody({
  detail,
  item,
}: {
  detail: UseQueryResult<ActionDetail>;
  item: ActionItem | undefined;
}) {
  const translate = useTranslations("actions");
  if (isNotFound(detail.error)) return null;
  if (detail.error) {
    return (
      <div className="p-4">
        <Alert variant="destructive">
          <AlertTitle>{translate("theActionCouldNotBeLoaded")}</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2">
            {detail.error.message}
            <Button
              variant="outline"
              size="sm"
              onClick={() => void detail.refetch()}
            >
              {translate("tryAgain")}
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }
  const shown = detail.data ?? item;
  if (!shown) return <ActionDetailBodySkeleton />;

  return (
    <div className="@container/sheet flex flex-col gap-6 p-4">
      <ActionImpactMeter impact={shown.impact} />
      <Section title={translate("whyThis")}>
        <ActionEvidencePanel
          evidence={shown.evidence}
          seenAt={shown.lastSeenAt}
        />
        <SampleReviews item={shown} />
      </Section>
      <Section title={translate("howToFix")}>
        <ActionSteps item={shown} />
        <TryInWorkbench item={shown} />
        <p className="text-caption text-muted-foreground">
          {ACTION_STEPS_NOTICE}
        </p>
      </Section>
      {detail.data?.trend ? (
        <Section title={translate("trend")}>
          <ActionTrendChart trend={detail.data.trend} item={shown} />
        </Section>
      ) : null}
      {detail.data?.outcome ? (
        <Section title={translate("outcome")}>
          <ActionOutcome
            outcome={detail.data.outcome}
            depth={detail.data.trend?.depth ?? null}
          />
        </Section>
      ) : null}
      {detail.data ? (
        <Section title={translate("history")}>
          <ActionHistory events={detail.data.events} />
        </Section>
      ) : null}
      <Section title={translate("note")}>
        <ActionNote key={shown.id} item={shown} />
      </Section>
      <ActionExplain item={shown} />
      <p className="text-caption text-muted-foreground">
        <span>{translate("evidenceLastConfirmed")}</span>
        <LocalTime value={shown.lastSeenAt} form="date" />
        <span>
          {translate("actionDetailBodyFormulaVersion", {
            version: shown.formulaVersion,
          })}
        </span>
      </p>
    </div>
  );
}
