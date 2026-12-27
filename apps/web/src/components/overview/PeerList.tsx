"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import type { PeerComparisonApp } from "@asobeast/shared";
import { AppIcon } from "@/components/AppIcon";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { formatPoints } from "./peer-sentence";

const TAG =
  "inline-flex min-h-[18px] max-w-full items-center rounded-sm border border-border px-1 text-tick font-medium text-muted-foreground";

const LIST_ICON = 16;

function byPoolThenKeywords(a: PeerComparisonApp, b: PeerComparisonApp) {
  return Number(b.pooled) - Number(a.pooled) || b.keywords - a.keywords;
}

function PeerRow({ peer }: { peer: PeerComparisonApp }) {
  const t = useTranslations("appManagement.overview");
  const reason = peer.pooled
    ? null
    : t(peer.sameDeveloper ? "peerSameDeveloper" : "peerFewShared");
  return (
    <li className="flex items-center gap-2 py-1.5 text-dense">
      <AppIcon src={peer.iconUrl} size={LIST_ICON} />
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="wrap-anywhere">{peer.title ?? peer.storeAppId}</span>
        {peer.competitorId ? (
          <span className={TAG}>{t("peerCompetitor")}</span>
        ) : null}
        {reason ? <span className={TAG}>{reason}</span> : null}
      </span>
      <span
        className={cn(
          "numeric shrink-0",
          peer.pooled ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {peer.change === null
          ? t("peerNoChange")
          : formatPoints(peer.change, t)}
      </span>
    </li>
  );
}

export function PeerList({
  peers,
  hasLine,
}: {
  peers: PeerComparisonApp[];
  hasLine: boolean;
}) {
  const t = useTranslations("appManagement.overview");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  if (peers.length === 0) return null;
  const count = peers.length;
  const pooled = peers.filter((peer) => peer.pooled).length;
  const value = formatNumber(count, locale);
  const showLabel =
    hasLine && pooled < count
      ? t("peerShowPooled", { value, pooled: formatNumber(pooled, locale) })
      : t(pooled === count ? "peerShowPeer" : "peerShowApp", { count, value });
  const ordered = [...peers].sort(byPoolThenKeywords);
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <Button variant="ghost" size="sm" className="-ml-2 print:hidden">
          {open ? t("peerHide") : showLabel}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul aria-label={t("peerListLabel")} className="divide-y divide-border">
          {ordered.map((peer) => (
            <PeerRow key={peer.storeAppId} peer={peer} />
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
