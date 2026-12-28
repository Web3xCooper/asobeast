"use client";

import { useQuery } from "@tanstack/react-query";
import { appTweakConnectionOptions, keywordsOptions } from "@/lib/queries";
import { SavedData } from "./SavedData";

export function DiscoveredSavedData({
  id,
  market,
}: {
  id: string;
  market: string;
}) {
  const connection = useQuery(appTweakConnectionOptions);
  const current = connection.data?.connection;
  const keywords = useQuery({
    ...keywordsOptions(id, market),
    enabled: Boolean(
      connection.data?.hasCsvData ||
      (current && current.status !== "disconnected"),
    ),
    refetchInterval: false,
  });
  return (
    <SavedData appId={id} country={market} keywords={keywords.data ?? []} />
  );
}
