"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Clock, TriangleAlert } from "lucide-react";
import { formatList, formatNumber } from "@/lib/format";
import {
  runStatusOptions,
  storeHealthOptions,
  workspaceDeletionOptions,
} from "@/lib/queries";
import { LocalTime } from "./LocalTime";
import { NOTICE_LINK, NoticeLine } from "./notice-line";
import { systemNotice, type SystemNoticeCopy } from "./system-notice";

export function SystemBanner() {
  const translate = useTranslations("common.system");
  const locale = useLocale();
  const { data: stores } = useQuery(storeHealthOptions);
  const { data: run } = useQuery(runStatusOptions);
  const { data: deletion } = useQuery(workspaceDeletionOptions);
  const copy: SystemNoticeCopy<ReactNode> = {
    deletion: (dueAt) => ({
      title: translate("deletionTitle"),
      detail: translate.rich("deletionDetail", {
        due: () => <LocalTime value={dueAt} />,
      }),
      linkLabel: translate("deletionLink"),
    }),
    breakage: (names) => {
      const storeNames = formatList(names, locale);
      return {
        title: translate("breakageTitle", { stores: storeNames }),
        detail: translate("breakageDetail", { stores: storeNames }),
        linkLabel: translate("breakageLink"),
      };
    },
    delay: {
      allTitle: translate("delayAllTitle"),
      storesTitle: (names) =>
        translate("delayStoresTitle", {
          stores: formatList(names, locale),
        }),
      emptyDetail: translate("delayEmptyDetail"),
      progressDetail: (captured, tracked) =>
        translate("delayProgressDetail", {
          captured: formatNumber(captured, locale),
          tracked: formatNumber(tracked, locale),
        }),
    },
  };
  const notice = systemNotice({ stores, run, deletion }, copy);

  if (!notice) {
    return null;
  }

  const breakage = notice.variant === "destructive";
  const internal = notice.href?.startsWith("/") ?? false;

  return (
    <NoticeLine
      icon={breakage ? TriangleAlert : Clock}
      tone={breakage ? "critical" : "warning"}
      role={breakage ? "alert" : "status"}
      data-slot="system-notice"
      className="mb-4 rounded-lg border px-3 py-2.5"
    >
      <p className="font-medium">
        <span>{notice.title}</span>
      </p>
      <p className="max-w-[110ch] text-muted-foreground">
        <span>{notice.detail}</span>
        {notice.href ? (
          <>
            {" "}
            <a
              href={notice.href}
              {...(internal ? {} : { target: "_blank", rel: "noreferrer" })}
              className={NOTICE_LINK}
            >
              <span>{notice.linkLabel}</span>
            </a>
          </>
        ) : null}
      </p>
    </NoticeLine>
  );
}
