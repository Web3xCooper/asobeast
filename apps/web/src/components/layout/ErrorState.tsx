"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import Link from "next/link";
import {
  useQuery,
  useQueryClient,
  useQueryErrorResetBoundary,
} from "@tanstack/react-query";
import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { recoveryFor, type RecoveryScope } from "@/lib/error-recovery";
import { useRemovalFocusRecovery } from "@/lib/focus-handoff";
import { MAIN_CONTENT_ID } from "@/lib/main-content";
import { oncePerError } from "@/lib/once-per-error";
import { refetchFailedQueries, webHealthOptions } from "@/lib/queries";
import { useReportUnexpected } from "@/lib/use-report-unexpected";
import { cn } from "@/lib/utils";

const LAYOUT = {
  panel: {
    root: "items-start gap-4 rounded-lg border border-border bg-card p-6 text-left",
    text: "gap-1",
    title: "font-medium",
    body: "max-w-prose",
  },
  page: {
    root: "w-full items-center gap-6 text-center text-balance",
    text: "gap-2",
    title: "text-title",
    body: "",
  },
  embedded: {
    root: "items-center justify-center gap-3 text-center",
    text: "gap-1",
    title: "font-medium",
    body: "max-w-prose",
  },
} as const;

export type ErrorLayout = keyof typeof LAYOUT;

function statusPageLink(href: string, text: ReactNode) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="font-medium text-foreground link-underline"
    >
      <span>{text}</span>
    </a>
  );
}

export function ErrorState({
  error,
  retry,
  title,
  retryLabel = "Try again",
  statusPageNotice,
  scope,
  recovery: providedRecovery,
  layout = "panel",
  className,
}: {
  error: Error & { digest?: string };
  retry: () => void;
  title?: string;
  retryLabel?: string;
  statusPageNotice?: (link: (text: ReactNode) => ReactNode) => ReactNode;
  scope?: RecoveryScope;
  recovery?: ReturnType<typeof recoveryFor>;
  layout?: ErrorLayout;
  className?: string;
}) {
  const navigationText = useTranslations("navigation");
  const classes = LAYOUT[layout];
  const Title = layout === "page" ? "h1" : "p";
  const recovery = providedRecovery ?? recoveryFor(error, scope);
  const statusPage = useQuery(webHealthOptions).data?.statusPageUrl ?? null;
  const queryClient = useQueryClient();
  const queryErrors = useQueryErrorResetBoundary();
  const [once] = useState(oncePerError);
  const retryButton =
    useRemovalFocusRecovery<HTMLButtonElement>(MAIN_CONTENT_ID);
  const tryAgain = () =>
    once(error, () => {
      queryErrors.reset();
      void refetchFailedQueries(queryClient);
      retry();
    });

  useReportUnexpected(error);

  return (
    <div role="alert" className={cn("flex flex-col", classes.root, className)}>
      <div className={cn("flex flex-col", classes.text)}>
        <Title className={classes.title}>{title ?? recovery.title}</Title>
        <p className={cn("text-body text-muted-foreground", classes.body)}>
          {recovery.body}
        </p>
      </div>
      {recovery.action.kind === "retry" ? (
        <Button ref={retryButton} variant="outline" onClick={tryAgain}>
          <RotateCw />
          <span>{retryLabel}</span>
        </Button>
      ) : (
        <Button asChild variant="outline">
          <Link href={recovery.action.href}>{recovery.action.label}</Link>
        </Button>
      )}
      {statusPage ? (
        <p className="text-caption text-muted-foreground">
          {statusPageNotice
            ? statusPageNotice((text) => statusPageLink(statusPage, text))
            : navigationText.rich("statusPageIfThisKeepsHappeningLinkCheck", {
                link: (chunks) => statusPageLink(statusPage, chunks),
              })}
        </p>
      ) : null}
    </div>
  );
}
