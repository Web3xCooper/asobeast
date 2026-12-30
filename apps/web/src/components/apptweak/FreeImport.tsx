"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Download } from "lucide-react";
import { useAuth } from "@/components/auth/use-auth";
import { Button } from "@/components/ui/button";
import { appTweakConnectionOptions } from "@/lib/queries";
import { ImportDialog } from "./ImportDialog";

export function FreeImportButton({
  label,
  ownerWhileLoading = false,
}: {
  label?: string;
  ownerWhileLoading?: boolean;
}) {
  const t = useTranslations("apptweak");
  const auth = useAuth();
  const isOwner = auth.isLoading ? ownerWhileLoading : auth.isOwner;
  const connection = useQuery({
    ...appTweakConnectionOptions,
    enabled: isOwner,
  });
  if (!isOwner) return null;
  if (
    !auth.isLoading &&
    connection.data?.available &&
    connection.data.connection?.status === "active"
  ) {
    return <ImportDialog label={label} />;
  }
  return (
    <Button asChild variant="outline">
      <Link href="/integrations#apptweak">
        <Download aria-hidden />
        <span>{t("importTitle")}</span>
      </Link>
    </Button>
  );
}
