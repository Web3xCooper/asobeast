#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const controllerRoot = join(root, "apps", "api", "src");
const openApiPath = join(root, "docs", "api-reference", "openapi.json");

const STORE_MARKERS = ["limiter.consume(", "limiter.spendUnlessUnreached("];
const STORE_CLASS = "@SpendsStoreCapacity()";
const HTTP_DECORATOR = /^\s*@(Get|Post|Put|Patch|Delete)\((.*)\)\s*$/;
const CONTROLLER_DECORATOR = /^@Controller\((.*)\)\s*$/;
const STRING_CONSTANT = /^(?:export )?const (\w+) =\s*'([^']*)';/gm;

function stringConstants(source) {
  return Array.from(source.matchAll(STRING_CONSTANT), ([, name, path]) => [
    name,
    path,
  ]);
}

// Read route declarations from source so CI can check them before building.
const contractSource = (name) =>
  readFileSync(
    join(root, "packages", "shared", "src", "contracts", name),
    "utf8",
  );

const bulkRoutes = /export const ADMIN_APP_BULK_ROUTES = \{([^}]+)\}/.exec(
  contractSource("support.ts"),
)?.[1];
const sharedConstants = [
  ...stringConstants(contractSource("workspace-branding.ts")),
  ...Array.from(
    (bulkRoutes ?? "").matchAll(/^\s+(\w+): '([^']*)',/gm),
    ([, name, path]) => [`ADMIN_APP_BULK_ROUTES.${name}`, path],
  ),
  ...stringConstants(
    readFileSync(join(controllerRoot, "auth", "admin-access.ts"), "utf8"),
  ),
];

function decoratorPath(argument, constants, file, line) {
  const value = argument.trim();
  if (value === "") return "";
  const literal = /^'([^']*)'$/.exec(value);
  if (literal) return literal[1];
  const sliced = /^(\w+)\.slice\(1\)$/.exec(value);
  const path = constants.get(sliced ? sliced[1] : value);
  if (path === undefined) {
    throw new Error(`${file}:${line}: unsupported route path ${value}`);
  }
  return sliced ? path.slice(1) : path;
}

const APPTWEAK_DECORATOR = /^\s*@RouteFor\('([^']+)'\)/;
const apptweakContract = contractSource("apptweak-routes.ts");
const apptweakRoot = /^const ROOT = '([^']+)'/m.exec(apptweakContract)?.[1];
const apptweakRoutes = new Map(
  Array.from(
    apptweakContract.matchAll(
      /^  (\w+): \{\s+method: '(\w+)',\s+path: `\$\{ROOT\}([^`]+)`/gm,
    ),
    ([, name, method, path]) => [name, [method, apiPath(apptweakRoot, path)]],
  ),
);

function controllerFiles(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return controllerFiles(path);
    return entry.endsWith(".controller.ts") ? [path] : [];
  });
}

function apiPath(base, route) {
  const segments = [base, route]
    .filter((segment) => segment.length > 0)
    .join("/")
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) =>
      segment.startsWith(":") ? `{${segment.slice(1)}}` : segment,
    );
  return `/${segments.join("/")}`;
}

function decoratorStart(lines, httpLine) {
  let start = httpLine;
  while (start > 0 && lines[start - 1].trimStart().startsWith("@")) start -= 1;
  return start;
}

function scan(file) {
  const source = readFileSync(file, "utf8");
  const lines = source.split("\n");
  const constants = new Map([...sharedConstants, ...stringConstants(source)]);
  const routes = [];
  const leaks = [];
  let base = "";
  let current = null;

  lines.forEach((line, index) => {
    const controller = CONTROLLER_DECORATOR.exec(line);
    const pathOf = (argument) =>
      decoratorPath(argument, constants, file, index + 1);
    if (controller) base = pathOf(controller[1]);

    const http = HTTP_DECORATOR.exec(line);
    const named = APPTWEAK_DECORATOR.exec(line);
    const route = http
      ? [http[1], apiPath(base, pathOf(http[2]))]
      : named && apptweakRoutes.get(named[1]);
    if (route) {
      current = {
        method: route[0].toLowerCase(),
        path: route[1],
        line: index,
        decorators: lines
          .slice(decoratorStart(lines, index), index + 1)
          .join("\n"),
        store: false,
      };
      routes.push(current);
      return;
    }

    if (!current || !STORE_MARKERS.some((marker) => line.includes(marker)))
      return;
    const region = lines.slice(current.line, index + 1).join("\n");
    current.store = true;
    if (
      !region.includes(STORE_CLASS) &&
      !current.decorators.includes(STORE_CLASS)
    ) {
      leaks.push(
        `${file}:${index + 1} ${current.method.toUpperCase()} ${current.path}`,
      );
    }
  });

  return { routes, leaks };
}

const scanned = controllerFiles(controllerRoot).map((file) => ({
  file,
  ...scan(file),
}));

const leaks = scanned.flatMap(({ leaks: found }) => found);
const classified = new Set(
  scanned.flatMap(({ routes }) =>
    routes.map(({ method, path }) => `${method} ${path}`),
  ),
);

const document = JSON.parse(readFileSync(openApiPath, "utf8"));
const unclassified = Object.entries(document.paths).flatMap(([path, methods]) =>
  Object.keys(methods)
    .map((method) => `${method} ${path}`)
    .filter((operation) => !classified.has(operation)),
);

if (leaks.length > 0) {
  console.error(
    "These endpoints spend store capacity without an explicit rate class:",
  );
  for (const leak of leaks) console.error(`  ${leak}`);
}

if (unclassified.length > 0) {
  console.error("These documented endpoints did not match a scanned route:");
  for (const operation of unclassified) console.error(`  ${operation}`);
}

if (leaks.length > 0 || unclassified.length > 0) {
  console.error(
    "Add @SpendsStoreCapacity() to every handler that reaches the store, and re-run pnpm docs:openapi after changing a controller.",
  );
  process.exit(1);
}

const storeRoutes = scanned.flatMap(({ routes }) =>
  routes.filter(({ store }) => store),
);
console.log(
  `Classified ${classified.size} endpoints, ${storeRoutes.length} of them store-touching.`,
);
