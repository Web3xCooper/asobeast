"use client";

import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import type { Store } from "@asobeast/shared";
import { storeConnectionsOptions } from "@/lib/queries";
import { type StoreReplyAccess, storeReplyAccess } from "./store-reply-access";

export function useStoreReplyAccess(store: Store): StoreReplyAccess {
  const copyText = useTranslations("workspace.queue.composer");
  const integrationText = useTranslations("workspace.integrations");
  const { data } = useQuery(storeConnectionsOptions);
  return storeReplyAccess(data, store, copyText, integrationText);
}
