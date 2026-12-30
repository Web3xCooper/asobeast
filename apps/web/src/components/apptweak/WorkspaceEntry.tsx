"use client";

import { Suspense, useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";
import { useAuth } from "@/components/auth/use-auth";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { appDetailOptions, appsOptions } from "@/lib/queries";
import { appRouteFrom } from "@/lib/app-sections";
import { useHydrated } from "@/lib/use-hydrated";
import { BusinessRefresh } from "./BusinessRefresh";
import { FreeImportButton } from "./FreeImport";

function AppPicker({ currentId }: { currentId?: string }) {
  const t = useTranslations("apptweak");
  const id = useId();
  const hydrated = useHydrated();
  const apps = useQuery(appsOptions);
  const [selected, setSelected] = useState(currentId ?? "");
  const missingCurrent =
    Boolean(currentId) &&
    Boolean(apps.data) &&
    !apps.data?.some((app) => app.id === currentId);
  const current = useQuery({
    ...appDetailOptions(currentId ?? ""),
    enabled: missingCurrent,
  });
  const list = [
    ...(missingCurrent && current.data ? [current.data] : []),
    ...(apps.data ?? []),
  ];
  const active =
    list.find((app) => app.id === selected) ??
    list.find((app) => app.id === currentId) ??
    list[0];

  // The sidebar may fill the shared apps query before this streamed subtree
  // hydrates. Keep the first client render identical to the server loading state.
  if (!hydrated || !apps.data) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-dense text-muted-foreground">
          <span>
            {t(hydrated && apps.isError ? "appLoadFailed" : "loadingApps")}
          </span>
        </p>
        {hydrated && apps.isError ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => void apps.refetch()}
          >
            <span>{t("retryApp")}</span>
          </Button>
        ) : null}
        <FreeImportButton />
      </div>
    );
  }
  if (!active) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-dense text-muted-foreground">
          <span>{t("noApps")}</span>
        </p>
        <FreeImportButton />
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label htmlFor={id} className="text-dense">
        <span>{t("chooseApp")}</span>
      </label>
      <select
        id={id}
        className="h-9 max-w-full min-w-0 rounded-md border bg-background px-2 text-dense"
        value={active.id}
        onChange={(event) => setSelected(event.target.value)}
      >
        {list.map((app) => (
          <option key={app.id} value={app.id}>
            {app.name ?? t("unnamedApp")}
          </option>
        ))}
      </select>
      <Suspense fallback={null}>
        <WorkspaceRefresh
          key={active.id}
          id={active.id}
          current={active.id === currentId}
        />
      </Suspense>
    </div>
  );
}

function WorkspaceRefresh({ id, current }: { id: string; current: boolean }) {
  const pathname = usePathname();
  const route = appRouteFrom(pathname);
  const surface =
    current && route?.segment === "keywords"
      ? "keywords"
      : current && route?.segment === "competitors"
        ? "competitors"
        : "overview";
  return <BusinessRefresh id={id} surface={surface} empty showSaved />;
}

export function DashboardAppTweak() {
  const t = useTranslations("apptweak");
  return (
    <section
      aria-label={t("name")}
      className="flex flex-col gap-3 rounded-lg border bg-card p-4 print:hidden"
    >
      <div className="space-y-1">
        <h2 className="font-medium">
          <span>{t("name")}</span>
        </h2>
        <p className="text-dense text-muted-foreground">
          <span>{t("entryHint")}</span>
        </p>
      </div>
      <AppPicker />
    </section>
  );
}

export function GlobalAppTweak() {
  const t = useTranslations("apptweak");
  const pathname = usePathname();
  const { status } = useAuth();
  const [open, setOpen] = useState(false);
  if (!status?.authenticated || pathname.startsWith("/integrations"))
    return null;
  const route = appRouteFrom(pathname);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="max-lg:size-7 max-lg:p-0"
        >
          <RefreshCw aria-hidden />
          <span className="sr-only lg:not-sr-only">{t("name")}</span>
        </Button>
      </DialogTrigger>
      {open ? (
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogTitle>
            <span>{t("globalTitle")}</span>
          </DialogTitle>
          <DialogDescription>
            <span>{t("entryHint")}</span>
          </DialogDescription>
          <AppPicker key={pathname} currentId={route?.id} />
          <div className="flex flex-wrap gap-3 text-dense">
            {route ? null : (
              <Link
                href="/"
                className="underline"
                onClick={() => setOpen(false)}
              >
                <span>{t("goDashboard")}</span>
              </Link>
            )}
            <Link
              href="/integrations#apptweak"
              className="underline"
              onClick={() => setOpen(false)}
            >
              <span>{t("openSettings")}</span>
            </Link>
          </div>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
