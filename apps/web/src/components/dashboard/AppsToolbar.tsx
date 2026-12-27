"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, type ReactNode } from "react";
import { useQueryStates } from "nuqs";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Folder, FolderCog, LayoutGrid, Rows3 } from "lucide-react";
import { STORES, type AppFolder } from "@asobeast/shared";
import { SearchInput } from "@/components/data-table/SearchInput";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsOption } from "@/components/ui/tabs";
import { VisibilityHelp } from "@/components/visibility/VisibilityHelp";
import { formatNumber, storeLabel } from "@/lib/format";
import { appFoldersOptions, portfolioOptions } from "@/lib/queries";
import {
  appListParsers,
  appSortParser,
  appStoreParser,
  appViewParser,
  FOLDER_FILTER_ALL,
  FOLDER_FILTER_MANAGE,
  FOLDER_FILTER_NONE,
  type AppSort,
} from "@/lib/search-params";
import { ManageFoldersDialog } from "./ManageFoldersDialog";

const SEARCH_MIN_APPS = 6;

const EVERY_STORE = "all";

const SORT_OPTIONS: AppSort[] = [
  "visibility",
  "change",
  "top10",
  "rating",
  "actions",
  "name",
  "updated",
];

export function AppsToolbar({ columns }: { columns: ReactNode }) {
  const t = useTranslations("dashboard.appsToolbar");
  const { data } = useSuspenseQuery(portfolioOptions);
  const foldersRead = useQuery(appFoldersOptions);
  const folders = foldersRead.data ?? [];
  const [manageOpen, setManageOpen] = useState(false);
  const folderTriggerRef = useRef<HTMLButtonElement>(null);
  const [{ q, sort, view, store, folder }, setList] =
    useQueryStates(appListParsers);
  const counts = STORES.map((each) => ({
    store: each,
    apps: data.apps.filter((app) => app.store === each).length,
  })).filter(({ apps }) => apps > 0);

  const selectedFolder = folders.find((f) => f.id === folder);
  const folderLabel =
    selectedFolder?.name ??
    t(
      folder === FOLDER_FILTER_NONE
        ? "uncategorized"
        : folder !== null && !foldersRead.isSuccess
          ? "selectedFolder"
          : "allFolders",
    );

  return (
    <>
      {counts.length > 1 ? (
        <Tabs
          value={store ?? EVERY_STORE}
          onValueChange={(next) =>
            void setList({ store: appStoreParser.parse(next) })
          }
        >
          <TabsList aria-label={t("store")}>
            <TabsOption value={EVERY_STORE}>
              <span>{t("all")}</span>
              <span className="numeric text-muted-foreground">
                {formatNumber(data.apps.length)}
              </span>
            </TabsOption>
            {counts.map(({ store: each, apps }) => (
              <TabsOption key={each} value={each}>
                <span>{storeLabel(each)}</span>
                <span className="numeric text-muted-foreground">
                  {formatNumber(apps)}
                </span>
              </TabsOption>
            ))}
          </TabsList>
        </Tabs>
      ) : null}
      <Select
        value={folder ?? FOLDER_FILTER_ALL}
        onValueChange={(next) => {
          if (next === FOLDER_FILTER_MANAGE) {
            setManageOpen(true);
          } else {
            void setList({
              folder: next === FOLDER_FILTER_ALL ? null : next,
            });
          }
        }}
      >
        <SelectTrigger
          ref={folderTriggerRef}
          size="sm"
          aria-label={t("folder", { name: folderLabel })}
          className="h-8 max-w-60 *:data-[slot=select-value]:min-w-0"
        >
          <Folder
            className="h-3.5 w-3.5 text-muted-foreground"
            aria-hidden="true"
          />
          <SelectValue>
            <span className="truncate">{folderLabel}</span>
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={FOLDER_FILTER_ALL}>
            <span>{t("allFolders")}</span>
          </SelectItem>
          <SelectItem value={FOLDER_FILTER_NONE}>
            <span>{t("uncategorized")}</span>
          </SelectItem>
          {folders.map((f) => (
            <SelectItem key={f.id} value={f.id}>
              <span>{f.name}</span>
            </SelectItem>
          ))}
          <SelectItem value={FOLDER_FILTER_MANAGE}>
            <FolderCog
              className="h-3.5 w-3.5 text-muted-foreground"
              aria-hidden="true"
            />
            <span>{t("manageFolders")}</span>
          </SelectItem>
        </SelectContent>
      </Select>
      <ManageFoldersDialog
        open={manageOpen}
        onOpenChange={setManageOpen}
        returnFocus={folderTriggerRef}
      />
      <VisibilityHelp />
      {data.apps.length > SEARCH_MIN_APPS || q !== "" ? (
        <SearchInput
          label={t("search")}
          value={q}
          onSearch={(next, options) => void setList({ q: next }, options)}
        />
      ) : null}
      {view === "cards" ? (
        <Select
          value={sort}
          onValueChange={(next) =>
            void setList({ sort: appSortParser.parse(next), dir: null })
          }
        >
          <SelectTrigger size="sm" aria-label={t("sortBy")}>
            <SelectValue>{t(`sort.${sort}`)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.map((value) => (
              <SelectItem key={value} value={value}>
                {t(`sort.${value}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
      {columns}
      <Tabs
        value={view}
        onValueChange={(next) =>
          void setList({ view: appViewParser.parse(next) })
        }
      >
        <TabsList>
          <TabsOption value="table" aria-label={t("table")}>
            <Rows3 aria-hidden />
          </TabsOption>
          <TabsOption value="cards" aria-label={t("cards")}>
            <LayoutGrid aria-hidden />
          </TabsOption>
        </TabsList>
      </Tabs>
    </>
  );
}
