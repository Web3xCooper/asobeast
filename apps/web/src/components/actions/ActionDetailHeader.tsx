import { useTranslations } from "next-intl";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { actionTitle, type ActionItem } from "@asobeast/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatCountry, storeLabel } from "@/lib/format";
import { ACTION_CATEGORY_LABEL, ACTION_STATUS_LABEL } from "./action-copy";
import { actionHeadline } from "./action-headline";
import { actionHref, actionSection } from "./action-links";
import { ActionStateControls } from "./ActionStateControls";
import { StatusIcon } from "./ActionStatusIcon";
import { PriorityWord } from "./PriorityWord";

export function ActionDetailHeader({ item }: { item: ActionItem }) {
  const actionsText = useTranslations("actions");
  const href = actionHref(item);

  return (
    <SheetHeader className="gap-3 border-b p-4 pr-12">
      <div className="flex flex-wrap items-center gap-2">
        <PriorityWord priority={item.priority} />
        <Badge variant="secondary">
          {ACTION_CATEGORY_LABEL[item.category]}
        </Badge>
        <Badge variant="outline">
          <StatusIcon status={item.status} />
          <span>{ACTION_STATUS_LABEL[item.status]}</span>
        </Badge>
      </div>
      <SheetTitle className="text-balance">{actionHeadline(item)}</SheetTitle>
      <SheetDescription>
        {actionTitle(item.rule, item.evidence)} ·{" "}
        {item.scope.appName ?? actionsText("actionDetailHeaderAnApp")} ·{" "}
        {storeLabel(item.scope.store)} · {formatCountry(item.scope.country)}
      </SheetDescription>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild size="sm">
          <Link href={href}>
            {actionsText("startHereFixItInSection", {
              section: actionSection(href),
            })}
            <ArrowRight aria-hidden />
          </Link>
        </Button>
        <ActionStateControls item={item} />
      </div>
    </SheetHeader>
  );
}
