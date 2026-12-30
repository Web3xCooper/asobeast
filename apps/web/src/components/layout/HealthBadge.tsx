"use client";

import { useAdminText, type AdminText } from "@/lib/admin-text";

import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { CircleX, TriangleAlert, type LucideIcon } from "lucide-react";
import type { HealthStatus } from "@asobeast/shared";
import { useAuth } from "@/components/auth/use-auth";
import { healthOptions } from "@/lib/queries";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { answeredDatabaseDown } from "./health-answer";

function hoursAgo(iso: string): number {
  return Math.max(
    1,
    Math.round((Date.now() - new Date(iso).getTime()) / 3_600_000),
  );
}

function degradedDetail(
  data: HealthStatus,
  { t, n, count }: AdminText,
): string | null {
  const causes: string[] = [];
  if (data.redis === "down") {
    causes.push(t("health.redis"));
  }
  const pipeline = data.pipeline;
  if (pipeline?.stale) {
    causes.push(
      pipeline.lastDailyRunAt
        ? t("health.last", { hours: n(hoursAgo(pipeline.lastDailyRunAt)) })
        : t("health.stalled"),
    );
  }
  if (pipeline && pipeline.failedJobs > 0) {
    causes.push(t("health.failed", count(pipeline.failedJobs)));
  }
  return causes.length > 0 ? causes.join(" · ") : null;
}

interface BadgeState {
  mark: ReactNode;
  label: string;
  detail: string;
}

const dotMark = (className: string) => (
  <span className={cn("size-2 rounded-full", className)} />
);

const glyphMark = (Icon: LucideIcon, className: string) => (
  <Icon className={cn("size-3.5", className)} />
);

function resolveState(
  data: HealthStatus | undefined,
  error: unknown,
  isPending: boolean,
  text: AdminText,
): BadgeState {
  const { t } = text;
  if (isPending) {
    return {
      mark: dotMark("bg-muted-foreground animate-pulse"),
      label: t("health.api"),
      detail: t("health.checking"),
    };
  }
  if (answeredDatabaseDown(error)) {
    return {
      mark: glyphMark(TriangleAlert, "text-warning"),
      label: t("health.degraded"),
      detail: t("health.database"),
    };
  }
  if (error || data?.status !== "ok") {
    return {
      mark: glyphMark(CircleX, "text-destructive"),
      label: t("health.unreachable"),
      detail: t("health.offline"),
    };
  }
  const detail = degradedDetail(data, text);
  if (detail) {
    return {
      mark: glyphMark(TriangleAlert, "text-warning"),
      label: t("health.degraded"),
      detail,
    };
  }
  return {
    mark: dotMark("bg-success"),
    label: t("health.api"),
    detail: t("health.healthy"),
  };
}

export function HealthBadge() {
  const { isOperator } = useAuth();
  return isOperator ? <ApiStatus /> : null;
}

function ApiStatus() {
  const { data, error, isPending } = useQuery(healthOptions);
  const state = resolveState(data, error, isPending, useAdminText());

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex items-center gap-1.5">
          {state.mark}
          <span className="sr-only lg:not-sr-only">{state.label}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{state.detail}</TooltipContent>
    </Tooltip>
  );
}
