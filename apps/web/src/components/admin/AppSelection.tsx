"use client";

import { createContext, useContext, useState } from "react";
import type { AdminApp } from "@asobeast/shared";
import { Checkbox } from "@/components/ui/checkbox";
import { useAdminText } from "@/lib/admin-text";
import { toggleApp } from "./app-bulk";

const empty: ReadonlySet<string> = new Set();

export function useAppSelection(view: string, apps: AdminApp[]) {
  const [selection, setSelection] = useState({ view, ids: empty });
  if (selection.view !== view) setSelection({ view, ids: empty });
  const ids = selection.view === view ? selection.ids : empty;
  const selected = apps.filter((app) => ids.has(app.id));
  const all = apps.length > 0 && selected.length === apps.length;
  const clear = () => setSelection({ view, ids: empty });
  return {
    ids,
    all,
    selected,
    clear,
    toggle: (id: string) => setSelection({ view, ids: toggleApp(ids, id) }),
    toggleAll: () =>
      setSelection({
        view,
        ids: all ? empty : new Set(apps.map((app) => app.id)),
      }),
  };
}

export const AppSelection = createContext<ReturnType<
  typeof useAppSelection
> | null>(null);

export function AppCheckbox({ app }: { app?: AdminApp }) {
  const selection = useContext(AppSelection);
  const { t } = useAdminText();
  if (!selection) return null;
  if (app)
    return (
      <Checkbox
        aria-label={t("bulk.select", {
          name: app.name ?? app.storeAppId,
          workspace: app.workspaceName,
          id: app.id,
        })}
        checked={selection.ids.has(app.id)}
        onCheckedChange={() => selection.toggle(app.id)}
      />
    );
  return (
    <Checkbox
      aria-label={t("bulk.selectAll")}
      checked={
        selection.all || (selection.selected.length ? "indeterminate" : false)
      }
      onCheckedChange={selection.toggleAll}
    />
  );
}
