"use client";

import { useLocale, useTranslations } from "next-intl";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CirclePause, Clock, OctagonX, type LucideIcon } from "lucide-react";
import {
  NOTICE_LINK,
  NoticeLine,
  type NoticeTone,
} from "@/components/layout/notice-line";
import {
  pausedNotice,
  pausedPlanOf,
  suspensionNotice,
  trialBannerLine,
  trialChargeDeclined,
} from "@/lib/plan-choice";
import { accountPlanOptions } from "@/lib/queries";
import { useViewerZone } from "@/lib/use-viewer-zone";
import { useAuth } from "./use-auth";

const DAY_MS = 24 * 60 * 60 * 1000;

function daysLeft(iso: string): number {
  return Math.max(
    0,
    Math.ceil((new Date(iso).getTime() - Date.now()) / DAY_MS),
  );
}

const TRIAL_ENDING_DAYS = 3;

const UPGRADE = "/upgrade";

function AccountBar({
  icon,
  tone,
  sentence,
  action,
}: {
  icon: LucideIcon;
  tone: NoticeTone;
  sentence: string;
  action?: { href: string; label: string };
}) {
  return (
    <NoticeLine
      icon={icon}
      tone={tone}
      data-slot="account-bar"
      className="border-b px-4 py-2.5 sm:px-6"
    >
      <p className="max-w-[110ch] wrap-anywhere">
        <span>{sentence}</span>
        {action ? (
          <>
            {" "}
            <Link href={action.href} className={NOTICE_LINK}>
              {action.label}
            </Link>
          </>
        ) : null}
      </p>
    </NoticeLine>
  );
}

function PausedBanner({ isMember }: { isMember: boolean }) {
  const t = useTranslations("billing");
  const { data, isFetching } = useQuery({
    ...accountPlanOptions,
    enabled: !isMember,
    refetchOnMount: "always",
  });
  const plan = pausedPlanOf(data);

  if (!plan && isFetching) {
    return <AccountBar icon={CirclePause} tone="warning" sentence="" />;
  }

  return (
    <AccountBar
      icon={CirclePause}
      tone="warning"
      sentence={pausedNotice(plan, isMember, t)}
      action={
        isMember
          ? undefined
          : trialChargeDeclined(plan)
            ? { href: "/settings#plan", label: t("manageBilling") }
            : { href: UPGRADE, label: t("choosePlan") }
      }
    />
  );
}

function TrialBanner({
  endsAt,
  isMember,
  card,
}: {
  endsAt: string;
  isMember: boolean;
  card: boolean;
}) {
  const t = useTranslations("billing");
  const { data: plan } = useQuery({ ...accountPlanOptions, enabled: card });
  const locale = useLocale();
  const zone = useViewerZone();
  const days = daysLeft(endsAt);
  const line = trialBannerLine(days, card ? plan : undefined, zone, {
    t,
    locale,
    isMember,
  });

  return (
    <AccountBar
      icon={Clock}
      tone={days <= TRIAL_ENDING_DAYS ? "warning" : "neutral"}
      sentence={line}
      action={
        isMember
          ? undefined
          : card
            ? { href: "/settings#plan", label: t("manageBilling") }
            : { href: UPGRADE, label: t("upgrade") }
      }
    />
  );
}

function SuspendedBanner({ reason }: { reason: string | null }) {
  const t = useTranslations("billing");
  return (
    <AccountBar
      icon={OctagonX}
      tone="critical"
      sentence={suspensionNotice(reason, t)}
    />
  );
}

function PlanNotice() {
  const { user, trialOnly, trialing, isMember } = useAuth();

  if (user && !user.entitled) return <PausedBanner isMember={isMember} />;
  if (trialOnly && user?.trialEndsAt) {
    return (
      <TrialBanner
        endsAt={user.trialEndsAt}
        isMember={isMember}
        card={trialing}
      />
    );
  }
  return null;
}

export function AccountNotice() {
  const { user } = useAuth();

  return (
    <>
      {user?.suspendedAt ? (
        <SuspendedBanner reason={user.suspendedReason ?? null} />
      ) : null}
      <PlanNotice />
    </>
  );
}
