"use client";

import { useLocale, useTranslations } from "next-intl";
import { Suspense, useId, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { BellOff, ListChecks, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { useFocusAfterCommit } from "@/lib/focus-handoff";
import { formatList, formatNumber, storeLabel } from "@/lib/format";
import { accountPlanOptions, chartFollowsOptions } from "@/lib/queries";
import { useSingleFlight } from "@/lib/single-flight";
import { followedCategories, type FollowedCategory } from "./chart-follows";
import { categoryTitle, chartHref } from "./chart-params";
import { stopFollowingSuccessor } from "./stop-following-focus";
import { useUnfollowChart } from "./use-unfollow-chart";

function FollowRow({
  category,
  onNavigate,
  onSettled,
}: {
  category: FollowedCategory;
  onNavigate: () => void;
  onSettled: (stop: HTMLElement | null) => void;
}) {
  const t = useTranslations("workspace.topCharts");
  const locale = useLocale();
  const stop = useRef<HTMLButtonElement>(null);
  const handOff = () => onSettled(stop.current);
  const mutation = useUnfollowChart(handOff, handOff);
  const unfollowOnce = useSingleFlight(mutation);
  const title = categoryTitle(category, locale);
  const kinds = formatList(
    category.follows.map((follow) => t(follow.collection)),
    locale,
    "plain",
  );

  return (
    <li className="flex items-center gap-2">
      <Link
        href={chartHref(category)}
        onClick={onNavigate}
        className="flex min-w-0 flex-1 flex-col rounded-md px-2 py-1.5 hover:bg-accent"
      >
        <span className="truncate text-dense">{title}</span>
        <span className="text-caption text-muted-foreground">
          {storeLabel(category.store)} · {kinds}
        </span>
      </Link>
      <Button
        ref={stop}
        variant="ghost"
        size="icon-sm"
        data-stop-following=""
        aria-label={t("stopFollowingChart", { title })}
        aria-disabled={mutation.isPending || undefined}
        onClick={() =>
          unfollowOnce(category.follows.map((follow) => follow.id))
        }
      >
        {mutation.isPending ? (
          <Loader2 className="animate-spin" aria-hidden />
        ) : (
          <BellOff aria-hidden />
        )}
      </Button>
    </li>
  );
}

function FollowList({ onNavigate }: { onNavigate: () => void }) {
  const t = useTranslations("workspace.topCharts");
  const locale = useLocale();
  const { data: follows } = useSuspenseQuery(chartFollowsOptions);
  const handOffFocus = useFocusAfterCommit();
  const categories = followedCategories(follows);
  const limit = useQuery(accountPlanOptions).data?.limits.chartFollows;
  const used = formatNumber(categories.length, locale);
  const quota =
    limit === undefined
      ? null
      : limit === 0
        ? t("followedNoCapacity", { used })
        : limit === null
          ? t("followedUnlimitedUsage", { used })
          : t("followedUsage", {
              used,
              limit: formatNumber(limit, locale),
            });

  return (
    <div className="flex flex-col gap-2">
      {quota === null ? null : (
        <p className="text-caption text-muted-foreground">{quota}</p>
      )}
      {categories.length === 0 ? (
        <p className="text-dense text-muted-foreground">
          {t("noFollowedCategories")}
        </p>
      ) : (
        <ul className="-mx-2 flex max-h-80 flex-col gap-0.5 overflow-y-auto">
          {categories.map((category) => (
            <FollowRow
              key={category.follows[0].id}
              category={category}
              onNavigate={onNavigate}
              onSettled={(stop) =>
                handOffFocus(stopFollowingSuccessor(stop), stop)
              }
            />
          ))}
        </ul>
      )}
    </div>
  );
}

export function FollowedCharts() {
  const translate = useTranslations("workspace.topCharts");
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const descriptionId = useId();

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline">
          <ListChecks aria-hidden />
          {translate("followedCharts")}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-80"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <PopoverHeader>
          <PopoverTitle id={titleId}>
            {translate("followedCharts")}
          </PopoverTitle>
          <PopoverDescription id={descriptionId}>
            {translate("theDailyRunCapturesTheseEveryDay")}
          </PopoverDescription>
        </PopoverHeader>
        <Suspense fallback={<Skeleton className="h-16 w-full" />}>
          <FollowList onNavigate={() => setOpen(false)} />
        </Suspense>
      </PopoverContent>
    </Popover>
  );
}
