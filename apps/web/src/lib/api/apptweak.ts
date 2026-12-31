import { APPTWEAK_ROUTES, type AppTweakRouteContracts } from "@asobeast/shared";
import { apiFetch, withQuery } from "./client";

type Routes = AppTweakRouteContracts;
type Route = keyof Routes;
type Field<K extends Route, F extends string> =
  Routes[K] extends Record<F, infer T> ? T : never;

function call<K extends Route>(
  key: K,
  options: {
    body?: Field<K, "body">;
    query?: Field<K, "query">;
    params?: Field<K, "params">;
  } = {},
): Promise<Routes[K]["response"]> {
  const { method, path } = APPTWEAK_ROUTES[key];
  const route = path.replace(/:([a-zA-Z]+)/g, (_, name: string) => {
    const params: Record<string, string> = options.params ?? {};
    return encodeURIComponent(params[name] ?? "");
  });
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined) search.set(name, String(value));
  }
  return apiFetch<Routes[K]["response"]>(withQuery(route, search), {
    method,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

function upload<K extends "csvPreview" | "csvImport">(
  key: K,
  body: Routes[K]["body"],
  files: readonly File[],
) {
  const data = new FormData();
  for (const [name, value] of Object.entries(body))
    data.set(name, String(value));
  for (const file of files) data.append("files", file);
  const { path, method } = APPTWEAK_ROUTES[key];
  return apiFetch<Routes[K]["response"]>(path, { method, body: data });
}

export const appTweakApi = {
  csvPreview: (body: Routes["csvPreview"]["body"], files: readonly File[]) =>
    upload("csvPreview", body, files),
  csvImport: (body: Routes["csvImport"]["body"], files: readonly File[]) =>
    upload("csvImport", body, files),
  connection: () => call("connection"),
  connect: (body: Field<"connect", "body">) => call("connect", { body }),
  verify: () => call("verify"),
  disconnect: (query: Field<"disconnect", "query">) =>
    call("disconnect", { query }),
  budget: () => call("budget"),
  updateBudget: (body: Field<"updateBudget", "body">) =>
    call("updateBudget", { body }),
  importWorkspaces: () => call("importWorkspaces"),
  importPreview: (body: Field<"importPreview", "body">) =>
    call("importPreview", { body }),
  import: (body: Field<"import", "body">) => call("import", { body }),
  estimate: (body: Field<"estimate", "body">) => call("estimate", { body }),
  fetch: (body: Field<"fetch", "body">) => call("fetch", { body }),
  refresh: (refreshId: string) => call("refresh", { params: { refreshId } }),
  recheck: (refreshId: string) => call("recheck", { params: { refreshId } }),
  usage: (query: Field<"usage", "query">) => call("usage", { query }),
  savedData: (query: Field<"savedData", "query">) =>
    call("savedData", { query }),
  adopt: (body: Field<"adoptOverride", "body">) =>
    call("adoptOverride", { body }),
  restore: (overrideId: string) =>
    call("restoreNative", { params: { overrideId } }),
};
