"use client";

import type { StoreConnectionItem } from "@asobeast/shared";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { LocalTime, PhraseText } from "@/components/layout/LocalTime";
import { FactList } from "@/components/settings/FactList";
import { PanelBody } from "@/components/settings/SettingsPanel";
import { formatMomentDate } from "@/lib/format";
import {
  connectionStatusLine,
  replyAccessLine,
  reviewAccessLine,
  type StatusLine,
  useStoreConsole,
} from "@/lib/store-connection-copy";
import { useViewerZone } from "@/lib/use-viewer-zone";
import { StoreConnectionApps } from "./StoreConnectionApps";

function AccessValue({ line }: { line: StatusLine }) {
  return (
    <span
      className={
        line.tone === "warning" ? "text-warning" : "text-muted-foreground"
      }
    >
      {line.text}
    </span>
  );
}

export function ConnectionDetails({
  item,
  actions,
}: {
  item: StoreConnectionItem;
  actions: ReactNode;
}) {
  const zone = useViewerZone();
  const locale = useLocale();
  const translate = useTranslations("workspace.integrations");
  const copy = useStoreConsole(item.store, locale);
  const status = connectionStatusLine(item, copy);
  const reading = reviewAccessLine(item, translate);
  const syncedAt =
    status.tone !== "warning" && item.apps.some((app) => app.lastDate !== null)
      ? item.lastSyncedAt
      : null;
  const warned = status.tone === "warning";

  return (
    <>
      <PanelBody className="gap-4">
        <FactList
          facts={[
            ...copy.facts(item, zone).map(([term, value]) => ({
              term,
              value,
              identifier: term !== translate("connectionConnected"),
            })),
            {
              term: translate("reviewRepliesTerm"),
              value: <AccessValue line={replyAccessLine(item, translate)} />,
            },
            ...(reading
              ? [
                  {
                    term: translate("appStoreRepliesTerm"),
                    value: <AccessValue line={reading} />,
                  },
                ]
              : []),
          ]}
        />
        <p
          role="status"
          className={
            warned
              ? "max-w-[70ch] text-body text-warning"
              : "text-caption text-muted-foreground"
          }
        >
          {syncedAt ? (
            translate.rich("lastSynced", {
              moment: () => <LocalTime value={syncedAt} />,
            })
          ) : (
            <PhraseText phrase={status.text} />
          )}
        </p>
        {actions}
      </PanelBody>
      <StoreConnectionApps
        store={item.store}
        apps={item.apps}
        lastSyncedAt={item.lastSyncedAt}
      />
    </>
  );
}

export function ConnectionFooter({
  item,
  guide,
}: {
  item: StoreConnectionItem;
  guide: ReactNode;
}) {
  const zone = useViewerZone();
  const locale = useLocale();
  const translate = useTranslations("workspace.integrations");
  const verified = item.verifiedAt
    ? translate("connectionVerifiedOn", {
        day: formatMomentDate(item.verifiedAt, zone, locale),
      })
    : null;
  return (
    <>
      {verified ? <p className="min-w-0 flex-1 basis-64">{verified}</p> : null}
      <span className="ml-auto">{guide}</span>
    </>
  );
}
