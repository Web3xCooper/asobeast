import { spawn, execFileSync } from "node:child_process";
import {
  closeSync,
  copyFileSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  symlinkSync,
  readlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const mode = process.argv[2] ?? "--changed";
if (process.argv.length > 3 || !["--changed", "--full"].includes(mode)) {
  console.error("Usage: pnpm ci:local [--changed|--full]");
  process.exit(2);
}

const git = (...args) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8" })
    .split("\0")
    .filter(Boolean);
const untracked = git("ls-files", "-z", "--others", "--exclude-standard");
const changed =
  mode === "--changed"
    ? [
        ...git(
          "diff",
          "--name-only",
          "--no-renames",
          "-z",
          git("merge-base", "HEAD", "origin/main")[0].trim(),
          "--",
        ),
        ...untracked,
      ]
    : [];

const matrix = JSON.parse(
  readFileSync(join(root, "scripts/ci-matrix.json"), "utf8"),
);
const workflow = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
const imageOf = (pattern) => {
  const image = workflow.match(pattern)?.[1];
  if (!image) throw new Error("Could not read a required CI image from ci.yml");
  return image;
};
const playwright = imageOf(
  /^\s+image: (mcr\.microsoft\.com\/playwright:\S+)$/m,
);
const postgres = imageOf(/^\s+image: (postgres:\S+)$/m);
const redis = imageOf(/^\s+image: (redis:\S+)$/m);
const scoped = /^(apps\/(api|web|mcp)\/|docs\/|[^/]+\.md$)/;
const full = mode === "--full" || changed.some((path) => !scoped.test(path));
const jobs = [
  { name: "checks", kind: "checks", args: ["bash", "scripts/ci-checks.sh"] },
];
const concurrency = Number(process.env.CI_LOCAL_JOBS ?? 3);
if (!Number.isSafeInteger(concurrency) || concurrency < 1) {
  throw new Error("CI_LOCAL_JOBS must be a positive integer");
}
if (full || changed.some((path) => path.startsWith("apps/api/"))) {
  for (const shard of matrix.api.shard) {
    jobs.push({
      name: `api-${shard}`,
      kind: "api",
      args: [`--shard=${shard}/${matrix.api.shard.length}`],
    });
  }
}
if (full || changed.some((path) => path.startsWith("apps/web/"))) {
  for (const { suite, projects } of matrix.web.include) {
    jobs.push({
      name: `web-${suite}`,
      kind: "web",
      args: projects.split(/\s+/),
    });
  }
}

const logs = mkdtempSync(join(tmpdir(), "ci-local-"));
const id = logs.split("-").at(-1).toLowerCase();
const image = `asobeast-ci-local:${id}`;
const started = Date.now();
const containers = new Set();
const children = new Set();
let interrupted = false;
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    interrupted = true;
    for (const child of children) child.kill();
  });
}

function docker(args, log) {
  const fd = openSync(log, "a");
  return new Promise((done) => {
    const child = spawn("docker", args, {
      cwd: root,
      stdio: ["ignore", fd, fd],
    });
    closeSync(fd);
    children.add(child);
    child.on("error", (error) => console.error(error.message));
    child.on("close", (code) => {
      children.delete(child);
      done(code ?? 1);
    });
  });
}

async function requireDocker(args, log) {
  if (interrupted || (await docker(args, log))) {
    throw new Error(`Docker ${args[0]} failed. See ${log}`);
  }
}

async function ready(args, log) {
  for (let attempt = 0; attempt < 45 && !interrupted; attempt++) {
    if ((await docker(args, log)) === 0) return;
    await wait(1000);
  }
  throw new Error(`Service did not become ready. See ${log}`);
}

function snapshot(context) {
  for (const path of new Set([...git("ls-files", "-z"), ...untracked])) {
    if (
      path === ".dockerignore" ||
      path
        .split("/")
        .some((part) => part.startsWith(".env") && !part.endsWith(".example"))
    )
      continue;
    const source = join(root, path);
    const info = lstatSync(source, { throwIfNoEntry: false });
    if (!info || (!info.isFile() && !info.isSymbolicLink())) continue;
    const target = join(context, path);
    mkdirSync(dirname(target), { recursive: true });
    if (info.isSymbolicLink()) symlinkSync(readlinkSync(source), target);
    else copyFileSync(source, target);
  }
}

function counts(job, report) {
  const data = JSON.parse(readFileSync(report, "utf8"));
  if (job.kind === "api")
    return [
      data.numPassedTests,
      data.numFailedTests,
      data.numPendingTests + data.numTodoTests,
    ];
  if (job.kind === "web")
    return [
      data.stats.expected + data.stats.flaky,
      data.stats.unexpected,
      data.stats.skipped,
    ];
  return [data.passed, data.failed, data.skipped];
}

async function run(job) {
  const name = `ci-local-${id}-${job.name}`;
  const log = join(logs, `${job.name}.log`);
  const report = join(logs, `${job.name}.json`);
  const services = [];
  let code = 1;
  let totals = ["—", "—", "—"];
  try {
    const options = [
      "--init",
      "--shm-size=1g",
      "--env",
      "CI_LOCAL_RESULTS=/results",
    ];
    let args = job.args;
    if (job.kind !== "checks") {
      const db = `${name}-db`;
      const cache = `${name}-redis`;
      services.push(db, cache);
      for (const service of services) containers.add(service);
      await requireDocker(
        [
          "run",
          "-d",
          "--name",
          db,
          "-e",
          "POSTGRES_USER=asobeast",
          "-e",
          "POSTGRES_HOST_AUTH_METHOD=trust",
          "-e",
          "POSTGRES_DB=asobeast_test",
          postgres,
          "-c",
          "listen_addresses=localhost",
        ],
        log,
      );
      await requireDocker(
        [
          "run",
          "-d",
          "--name",
          cache,
          "--network",
          `container:${db}`,
          redis,
          "redis-server",
          "--bind",
          "127.0.0.1",
        ],
        log,
      );
      await ready(
        [
          "exec",
          db,
          "pg_isready",
          "-h",
          "127.0.0.1",
          "-U",
          "asobeast",
          "-d",
          "asobeast_test",
        ],
        log,
      );
      await ready(["exec", cache, "redis-cli", "ping"], log);
      options.push(
        "--network",
        `container:${db}`,
        "-e",
        "DATABASE_URL=postgresql://asobeast@127.0.0.1:5432/asobeast_test",
        "-e",
        "REDIS_HOST=127.0.0.1",
        "-e",
        "REDIS_PORT=6379",
        "-e",
        "REDIS_DB=1",
      );
      args =
        job.kind === "api"
          ? [
              "bash",
              "-ec",
              'pnpm --filter api run db:deploy && pnpm --filter api test:e2e --bail=0 --json --outputFile=/results/api.json "$@"',
              "api",
              ...args,
            ]
          : [
              "bash",
              "-ec",
              'pnpm run build:packages && pnpm --filter web test:e2e --reporter=list,json "$@"',
              "web",
              ...args,
              ...(args.some((arg) => arg.startsWith("--workers="))
                ? []
                : ["--workers=2"]),
            ];
      options.push("-e", "PLAYWRIGHT_JSON_OUTPUT_FILE=/results/web.json");
    }
    containers.add(name);
    await requireDocker(
      ["create", "--name", name, ...options, image, ...args],
      log,
    );
    code = await docker(["start", "-a", name], log);
    if (
      (await docker(
        ["cp", `${name}:/results/${job.kind}.json`, report],
        log,
      )) === 0
    )
      totals = counts(job, report);
    else code ||= 1;
  } catch (error) {
    console.error(`${job.name} · ${error.message}`);
    code = 1;
  } finally {
    if (code)
      for (const service of services) await docker(["logs", service], log);
    for (const container of [name, ...services.reverse()]) {
      if (containers.delete(container))
        await docker(["rm", "-fv", container], log);
    }
  }
  const result = {
    job: job.name,
    status: interrupted ? "INTERRUPTED" : code === 0 ? "PASS" : "FAIL",
    passed: totals[0],
    failed: totals[1],
    skipped: totals[2],
  };
  console.log(
    `${result.status} ${job.name} · ${result.passed} passed / ${result.failed} failed / ${result.skipped} skipped`,
  );
  return result;
}

console.log(`${mode} · ${jobs.length} jobs · logs: ${logs}`);
const buildLog = join(logs, "build.log");
const context = mkdtempSync(join(tmpdir(), "ci-local-context-"));
const results = jobs.map(({ name }) => ({
  job: name,
  status: "NOT RUN",
  passed: "—",
  failed: "—",
  skipped: "—",
}));
try {
  snapshot(context);
  await requireDocker(
    [
      "build",
      "--file",
      join(context, "scripts/ci-local.Dockerfile"),
      "--build-arg",
      `PLAYWRIGHT_IMAGE=${playwright}`,
      "--tag",
      image,
      context,
    ],
    buildLog,
  );
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, jobs.length) }, async () => {
      while (!interrupted && next < jobs.length) {
        const index = next++;
        results[index] = await run(jobs[index]);
      }
    }),
  );
  if (interrupted || results.some(({ status }) => status !== "PASS"))
    process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await docker(["image", "rm", image], buildLog);
  rmSync(context, { recursive: true, force: true });
  console.table(results);
  console.log(
    `Elapsed: ${((Date.now() - started) / 1000).toFixed(1)}s · logs: ${logs}`,
  );
}
