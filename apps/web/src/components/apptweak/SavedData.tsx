"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AppTweakSnapshot, TrackedKeywordItem } from "@asobeast/shared";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  InlineQueryError,
  failedRead,
} from "@/components/layout/InlineQueryError";
import { addKeywords } from "@/lib/api/keywords";
import {
  appTweakConnectionOptions,
  appTweakDataOptions,
  invalidateKeywordMutation,
} from "@/lib/queries";
import { formatDay } from "@/lib/format";
import { useAuth } from "@/components/auth/use-auth";
import { errorKey } from "./model";

function Candidate({
  appId,
  country,
  keyword,
  tracked,
}: {
  appId: string;
  country: string;
  keyword: string;
  tracked: boolean;
}) {
  const t = useTranslations("apptweak");
  const { isOwner } = useAuth();
  const client = useQueryClient();
  const track = useMutation({
    mutationFn: () => addKeywords(appId, [keyword], country),
    onSuccess: () => invalidateKeywordMutation(client, appId),
  });
  const done = tracked || track.isSuccess;
  return (
    <li className="flex flex-wrap items-center gap-2">
      <span>{keyword}</span>
      {isOwner ? (
        <Button
          size="sm"
          variant="outline"
          aria-disabled={done || track.isPending}
          onClick={() => {
            if (!done && !track.isPending) track.mutate();
          }}
        >
          <span>{t(done ? "tracked" : "track")}</span>
        </Button>
      ) : null}
      {track.isError ? (
        <span role="alert">{t(errorKey(track.error))}</span>
      ) : null}
    </li>
  );
}

function Snapshot({
  item,
  appId,
  tracked,
}: {
  item: AppTweakSnapshot;
  appId: string;
  tracked: ReadonlySet<string>;
}) {
  const t = useTranslations("apptweak");
  const locale = useLocale();
  const value =
    item.metric === "rank"
      ? item.value.state === "ranked"
        ? item.value.position
        : t(item.value.state)
      : item.metric === "suggested_keywords"
        ? null
        : (item.value ?? t("unknown"));
  return (
    <li className="space-y-2 py-2">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-dense">
        <span className="font-medium">{t(item.metric)}</span>
        {item.keyword ? <span>{item.keyword}</span> : null}
        {value !== null ? <span className="tabular-nums">{value}</span> : null}
        <span className="text-muted-foreground">{t(item.market.device)}</span>
        <span className="text-muted-foreground">{item.market.language}</span>
        <span className="text-muted-foreground">
          {item.dataDate
            ? t("utcDay", { day: formatDay(item.dataDate, locale) })
            : t("unknown")}
        </span>
        {item.stale ? (
          <span className="rounded-full border px-2 text-tick">
            {t("stale")}
          </span>
        ) : null}
      </p>
      {item.metric === "suggested_keywords" ? (
        <>
          <p className="text-dense text-muted-foreground">
            <span>{t("suggestionsNote")}</span>
          </p>
          <ul className="space-y-2">
            {item.value.map(({ keyword }) => (
              <Candidate
                key={keyword}
                appId={appId}
                country={item.market.country}
                keyword={keyword}
                tracked={tracked.has(keyword.toLowerCase())}
              />
            ))}
          </ul>
        </>
      ) : null}
    </li>
  );
}

export function SavedData({
  appId,
  country,
  keywords,
  name,
}: {
  appId: string;
  country: string;
  name?: string;
  keywords: readonly TrackedKeywordItem[];
}) {
  const t = useTranslations("apptweak");
  const connection = useQuery(appTweakConnectionOptions);
  const current = connection.data?.connection;
  const [cursor, setCursor] = useState<string>();
  const data = useQuery({
    ...appTweakDataOptions({ appId, country, limit: 15, cursor }, current?.id),
    enabled: Boolean(
      connection.data?.hasCsvData ||
      (current && current.status !== "disconnected"),
    ),
  });
  if (
    !connection.data?.hasCsvData &&
    (!current || current.status === "disconnected")
  )
    return null;
  if (failedRead(data))
    return <InlineQueryError message={t(errorKey(data.error))} read={data} />;
  if (!data.data?.items.length && !cursor) return null;
  const tracked = new Set(
    keywords.map((keyword) => keyword.text.toLowerCase()),
  );
  const next = data.data?.nextCursor;
  return (
    <section className="space-y-2 rounded-lg border p-4">
      <h3 className="font-medium">
        <span>{name ? t("savedDataFor", { name }) : t("savedData")}</span>
      </h3>
      <ul className="divide-y">
        {data.data?.items.map((item) => (
          <Snapshot key={item.id} item={item} appId={appId} tracked={tracked} />
        ))}
      </ul>
      <div className="flex gap-2">
        {cursor ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCursor(undefined)}
          >
            <span>{t("firstPage")}</span>
          </Button>
        ) : null}
        {next ? (
          <Button variant="outline" size="sm" onClick={() => setCursor(next)}>
            <span>{t("nextPage")}</span>
          </Button>
        ) : null}
      </div>
    </section>
  );
}
