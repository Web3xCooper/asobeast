import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { Store } from "@asobeast/shared";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDay } from "@/lib/format";
import { SERP_ROW_GRID } from "./SerpRow";
import { SerpSummarySkeleton } from "./SerpSummary";

function Panel({ children }: { children: ReactNode }) {
  return (
    <p className="mx-4 mt-4 p-6 text-center text-body text-muted-foreground">
      {children}
    </p>
  );
}

export function SerpNeverChecked() {
  const translateKeywords = useTranslations("keywords");
  return <Panel>{translateKeywords("notCheckedYetTheSearchResults")}</Panel>;
}

export function SerpNothingCaptured({ date }: { date: string }) {
  const translateKeywords = useTranslations("keywords");
  return (
    <Panel>
      {translateKeywords("nothingWasCapturedOnPickA", {
        date: formatDay(date),
      })}
    </Panel>
  );
}

export function SerpNoApps({ date }: { date?: string }) {
  const translateKeywords = useTranslations("keywords");
  return (
    <Panel>
      {date === undefined
        ? translateKeywords("serpNoApps")
        : translateKeywords("serpNoAppsOnDay", { date: formatDay(date) })}
    </Panel>
  );
}

export function SerpNewerNoApps({
  checkedOn,
  shownOn,
}: {
  checkedOn: string;
  shownOn: string;
}) {
  const translateKeywords = useTranslations("keywords");
  return (
    <p className="px-4 pt-3 text-caption text-muted-foreground">
      <span>
        {translateKeywords("serpNoAppsWithFallback", {
          checked: formatDay(checkedOn),
          shown: formatDay(shownOn),
        })}
      </span>
    </p>
  );
}

export function SerpKeptShort() {
  const translate = useTranslations("keywords.research");
  return (
    <p className="px-4 pt-3 text-caption text-muted-foreground">
      {translate("positionsBelowTheTop10AreNotKeptForThisDay")}
    </p>
  );
}

export function SerpSkeleton({ store }: { store: Store }) {
  return (
    <div aria-hidden className="flex flex-col">
      <SerpSummarySkeleton store={store} />
      <div className="px-4 pt-4 pb-1 text-label">
        <Skeleton className="h-lh w-12" />
      </div>
      {Array.from({ length: 10 }, (_, index) => (
        <div key={index} data-slot="serp-row" className={SERP_ROW_GRID}>
          <Skeleton className="col-start-1 row-start-1 ml-auto h-5 w-5" />
          <Skeleton className="col-start-2 row-start-1 size-10 rounded-lg" />
          <div className="col-start-3 row-start-1 flex flex-col gap-0.5">
            <Skeleton className="h-lh w-3/4" />
            <Skeleton className="h-lh w-1/2 text-caption" />
            <Skeleton className="h-lh w-1/3 text-caption" />
          </div>
          <Skeleton className="col-start-4 row-start-1 h-4 w-12" />
        </div>
      ))}
    </div>
  );
}
