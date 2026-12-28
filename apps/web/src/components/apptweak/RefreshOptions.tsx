import { useLocale, useTranslations } from "next-intl";
import type {
  AppTweakFetchMode,
  AppTweakMarket,
  AppTweakMetric,
} from "@asobeast/shared";
import { formatCountryForLocale } from "@/lib/format";
import type { RefreshScope } from "./RefreshButton";
import { suggestionsOnly } from "./refresh-targets";

export type RefreshSelection = {
  mode: AppTweakFetchMode;
  metrics: AppTweakMetric[];
  choices: Record<string, string[]>;
  marketIndex: number;
  force: boolean;
};

function TargetChoices({
  scopes,
  choices,
  appsOnly,
  onChange,
}: {
  scopes: readonly RefreshScope[];
  choices: RefreshSelection["choices"];
  appsOnly: boolean;
  onChange: (choices: RefreshSelection["choices"]) => void;
}) {
  function toggle(appId: string, checked: boolean, keyword?: string) {
    const next = { ...choices };
    if (keyword !== undefined) {
      const previous = choices[appId] ?? [];
      next[appId] = checked
        ? [...previous, keyword]
        : previous.filter((value) => value !== keyword);
    } else if (checked) {
      next[appId] = [];
    } else {
      delete next[appId];
    }
    onChange(next);
  }
  return (
    <div className="max-h-44 space-y-2 overflow-y-auto rounded-md border p-3">
      {scopes.map((scope) =>
        appsOnly ? (
          <label
            key={scope.appId}
            className="flex items-center gap-2 text-dense"
          >
            <input
              type="checkbox"
              checked={Object.hasOwn(choices, scope.appId)}
              onChange={(event) => toggle(scope.appId, event.target.checked)}
            />
            <span>{scope.name ?? scope.appId}</span>
          </label>
        ) : scope.keywords.length ? (
          <fieldset key={scope.appId} className="space-y-1">
            <legend>
              <span>{scope.name ?? scope.appId}</span>
            </legend>
            {scope.keywords.map((keyword) => (
              <label
                key={keyword}
                className="flex items-center gap-2 text-dense"
              >
                <input
                  type="checkbox"
                  checked={choices[scope.appId]?.includes(keyword) ?? false}
                  onChange={(event) =>
                    toggle(scope.appId, event.target.checked, keyword)
                  }
                />
                <span>{keyword}</span>
              </label>
            ))}
          </fieldset>
        ) : null,
      )}
    </div>
  );
}

const MODES = ["missing_only", "all", "selected"] as const;

export function RefreshOptions({
  scopes,
  markets,
  available,
  selection,
  pending,
  onChange,
}: {
  scopes: readonly RefreshScope[];
  markets: readonly AppTweakMarket[];
  available: readonly AppTweakMetric[];
  selection: RefreshSelection;
  pending: boolean;
  onChange: (patch: Partial<RefreshSelection>) => void;
}) {
  const t = useTranslations("apptweak");
  const locale = useLocale();
  const { mode, metrics, choices, force, marketIndex } = selection;
  const picked = metrics.filter((metric) => available.includes(metric));
  return (
    <fieldset disabled={pending} className="space-y-3">
      <label className="grid gap-1 text-dense">
        <span>{t("marketDevice")}</span>
        <select
          className="rounded-md border bg-background p-2"
          value={marketIndex}
          onChange={(event) =>
            onChange({ marketIndex: Number(event.target.value) })
          }
        >
          {markets.map((entry, index) => (
            <option key={`${entry.device}:${entry.language}`} value={index}>
              {t("marketOption", {
                country: formatCountryForLocale(entry.country, locale),
                device: t(entry.device),
                language: entry.language,
              })}
            </option>
          ))}
        </select>
      </label>
      {mode === "verify" ? (
        <p>
          <span>{t("verify")}</span>
        </p>
      ) : (
        <label className="grid gap-1 text-dense">
          <span>{t("mode")}</span>
          <select
            className="rounded-md border bg-background p-2"
            value={mode}
            onChange={(event) =>
              onChange({
                mode:
                  MODES.find((value) => value === event.target.value) ??
                  "missing_only",
              })
            }
          >
            {MODES.map((value) => (
              <option key={value} value={value}>
                {t(value)}
              </option>
            ))}
          </select>
        </label>
      )}
      {mode === "selected" ? (
        <TargetChoices
          scopes={scopes}
          choices={choices}
          appsOnly={suggestionsOnly(picked)}
          onChange={(next) => onChange({ choices: next })}
        />
      ) : null}
      <fieldset className="flex flex-wrap gap-3">
        <legend className="mb-1 text-dense">
          <span>{t("metrics")}</span>
        </legend>
        {available.map((metric) => (
          <label key={metric} className="flex items-center gap-2 text-dense">
            <input
              type="checkbox"
              checked={picked.includes(metric)}
              onChange={(event) =>
                onChange({
                  metrics: event.target.checked
                    ? [...picked, metric]
                    : picked.filter((value) => value !== metric),
                })
              }
            />
            <span>{t(metric)}</span>
          </label>
        ))}
      </fieldset>
      <label className="flex items-center gap-2 text-dense">
        <input
          type="checkbox"
          checked={force}
          onChange={(event) => onChange({ force: event.target.checked })}
        />
        <span>{t("force")}</span>
      </label>
    </fieldset>
  );
}
