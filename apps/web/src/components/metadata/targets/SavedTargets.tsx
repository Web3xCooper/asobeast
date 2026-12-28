import { useLocale, useTranslations } from "next-intl";
import { formatNumber } from "@/lib/format";
import { slotLabel, type TargetSlots } from "@/lib/listing-targets";
import { MORE_SLOTS, ROLE_SLOTS } from "./TargetsBody";

export function SavedTargets({ slots }: { slots: TargetSlots }) {
  const t = useTranslations("metadata");
  const locale = useLocale();
  const more = MORE_SLOTS.filter((index) => slots[index] !== null).length;
  return (
    <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
      <ul
        aria-label={t("targetsSaved")}
        className="flex list-none flex-wrap items-baseline gap-x-6 gap-y-2 p-0"
      >
        {ROLE_SLOTS.map((index) => {
          const phrase = slots[index];
          return (
            <li key={index} className="flex min-w-0 items-baseline gap-2">
              <span className="text-label text-muted-foreground">
                {slotLabel(index)}
              </span>
              {phrase === null ? (
                <span className="text-dense text-faint-foreground">
                  {t("savedTargets.notSet")}
                </span>
              ) : (
                <span
                  translate="no"
                  dir="auto"
                  className="min-w-0 text-dense font-medium wrap-anywhere"
                >
                  {phrase}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {more > 0 ? (
        <span className="text-caption text-muted-foreground">
          {t("targetsAndMore", { count: formatNumber(more, locale) })}
        </span>
      ) : null}
    </div>
  );
}
