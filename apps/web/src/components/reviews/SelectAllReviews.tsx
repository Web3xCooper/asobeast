"use client";

import { useTranslations } from "next-intl";
import { Checkbox } from "@/components/ui/checkbox";
import { useRemovalFocusRecovery } from "@/lib/focus-handoff";
import { SELECT_ALL_ROW, SELECT_CELL } from "./layout-classes";

export const SELECT_ALL_REVIEWS_ID = "select-all-reviews";

export function SelectAllReviews({
  selected,
  shown,
  onChange,
}: {
  selected: number;
  shown: number;
  onChange: (selected: boolean) => void;
}) {
  const translate = useTranslations("storeAnalysis.reviews");
  const recover = useRemovalFocusRecovery<HTMLButtonElement>();
  const all = selected === shown;
  return (
    <div>
      <label className={SELECT_ALL_ROW}>
        <span className={SELECT_CELL}>
          <Checkbox
            ref={recover}
            id={SELECT_ALL_REVIEWS_ID}
            checked={all || (selected > 0 && "indeterminate")}
            onCheckedChange={() => onChange(!all)}
          />
        </span>
        <span>{translate("selectAllShown")}</span>
      </label>
    </div>
  );
}
