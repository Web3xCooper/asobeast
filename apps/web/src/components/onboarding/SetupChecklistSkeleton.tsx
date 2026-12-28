import { useSetupTranslations } from "@/components/onboarding/setup-translate";
import { PANEL_HEADER } from "@/components/layout/panel-classes";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const STEPS = Array.from({ length: 3 }, (_, index) => index);

export function SetupChecklistSkeleton() {
  const t = useSetupTranslations();
  return (
    <div
      role="status"
      aria-label={t("loadingSetup")}
      className="mx-auto flex w-full min-w-0 max-w-[52rem] flex-col gap-6"
    >
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-full max-w-sm" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {STEPS.map((index) => (
          <Skeleton key={index} className="h-16 w-full" />
        ))}
      </div>
      <Card>
        <CardHeader className={PANEL_HEADER}>
          <Skeleton className="h-5 w-36" />
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Skeleton className="h-5 w-full max-w-lg" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-9 w-36" />
        </CardContent>
      </Card>
      <Skeleton className="h-24 w-full" />
    </div>
  );
}
