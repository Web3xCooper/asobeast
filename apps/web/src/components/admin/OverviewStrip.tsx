"use client";

import { useAdminText } from "@/lib/admin-text";
import {
  ACTIVATION_WINDOW_DAYS,
  TRIAL_ENDING_SOON_DAYS,
  type AdminActivation,
  type AdminConversion,
  type AdminOverview,
} from "@asobeast/shared";
import { TrendChip } from "@/components/ui/delta-chip";
import { InfoTip } from "@/components/ui/info-tip";
import { MetricStrip, StatTile } from "@/components/ui/stat-tile";
import { formatShare, rateChange, trialRate } from "@/lib/admin-conversion";
import { countOf } from "@/lib/admin-stages";

const ACTIVATION_GUIDE =
  "https://docs.asobeast.com/security/admin-surfaces#activation";

const signedUp = (conversion: AdminConversion) =>
  countOf(conversion.funnel, "signed-up");

function SignupsTile({ conversion }: { conversion: AdminConversion }) {
  const { t, n } = useAdminText();
  return (
    <StatTile
      label={t("overview.signups")}
      value={n(signedUp(conversion))}
      note={t("overview.signupDays", { days: n(conversion.days) })}
    />
  );
}

function ActivationTile({ activation }: { activation?: AdminActivation }) {
  const { t, n } = useAdminText();
  return (
    <StatTile
      label={t("overview.activation")}
      value={
        activation
          ? t("overview.activated", {
              ranked: n(activation.rankedWithinADay),
              total: n(activation.importedLast30Days),
            })
          : "—"
      }
      note={
        activation
          ? t("overview.activatedNote", {
              completed: n(activation.completedSetup),
            })
          : undefined
      }
      info={
        <InfoTip
          label={t("overview.explain")}
          title={t("overview.activation")}
          summary={t("overview.activationHelp", {
            days: n(ACTIVATION_WINDOW_DAYS),
          })}
        >
          <a
            href={ACTIVATION_GUIDE}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-foreground link-underline"
          >
            {t("overview.guide")}
          </a>
        </InfoTip>
      }
    />
  );
}

function BillingTiles({
  overview,
  conversion,
}: {
  overview: AdminOverview;
  conversion: AdminConversion;
}) {
  const { t, n, count } = useAdminText();
  const canceling = overview.workspaces.canceling ?? 0;
  const trials = conversion.trials ?? { inProgress: 0, endingSoon: 0 };
  const rates = conversion.trialToPaid;
  const rate = rates ? trialRate(rates.current) : null;
  const change = rates ? rateChange(rates.current, rates.previous) : null;

  return (
    <>
      <StatTile
        label={t("overview.paying")}
        value={n(countOf(overview.workspaces.byStage, "paying"))}
        note={
          canceling > 0
            ? t("overview.canceling", { count: n(canceling) })
            : t("overview.total", count(overview.workspaces.total))
        }
      />
      <StatTile
        label={t("overview.trials")}
        value={n(trials.inProgress)}
        note={t("overview.ending", {
          count: n(trials.endingSoon),
          days: n(TRIAL_ENDING_SOON_DAYS),
        })}
      />
      <StatTile
        label={t("overview.trialRate")}
        value={rate === null ? "—" : formatShare(rate)}
        delta={
          change === null ? undefined : (
            <TrendChip
              label={t("overview.points")}
              value={change}
              form="pill"
            />
          )
        }
        note={
          rates
            ? t("overview.rate", {
                paid: n(rates.current.paid),
                trials: rates.current.ended,
                ended: n(rates.current.ended),
                days: n(conversion.days),
              })
            : undefined
        }
      />
      <SignupsTile conversion={conversion} />
    </>
  );
}

function SelfHostedTiles({
  overview,
  conversion,
}: {
  overview: AdminOverview;
  conversion: AdminConversion;
}) {
  const { t, n } = useAdminText();
  const { workspaces, users } = overview;
  return (
    <>
      <StatTile
        label={t("overview.workspaces")}
        value={n(workspaces.total)}
        note={t("overview.deleting", { count: n(workspaces.pendingDeletion) })}
      />
      <StatTile
        label={t("overview.accountsLabel")}
        value={n(users.total)}
        note={t("overview.accounts", {
          confirmed: n(users.emailVerified),
          joined: n(users.joinedLast7Days),
        })}
      />
      <SignupsTile conversion={conversion} />
      <ActivationTile activation={overview.activation} />
    </>
  );
}

export function OverviewStrip({
  overview,
  conversion,
}: {
  overview: AdminOverview;
  conversion: AdminConversion;
}) {
  const { t } = useAdminText();
  return (
    <MetricStrip columns={4} label={t("overview.summary")}>
      {overview.billing ? (
        <BillingTiles overview={overview} conversion={conversion} />
      ) : (
        <SelfHostedTiles overview={overview} conversion={conversion} />
      )}
    </MetricStrip>
  );
}
