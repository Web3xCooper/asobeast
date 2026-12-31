# AGENTS.md: asobeast

asobeast is a self hosted ASO toolkit with a Next.js web app, a NestJS API, an MCP surface and live App Store and Google Play providers. An app has one home storefront, while each tracked keyword carries its own market.

The HTTP contract, `@asobeast/shared` types and MCP tools stay additive within a major version because clients and tokens keep working across minor releases. Removing, renaming or narrowing them waits for the next major version; environment variables, Prisma schemas and internal modules can change with forward migrations because they are outside that promise.

## Read the area rule first

The scoped files own the detailed decisions and edge cases. Read the relevant one before editing because the root file only keeps cross area constraints.

| Area                                               | Read                                        | Why                                                                                                      |
| -------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Any web change                                     | `.claude/rules/web.md`                      | It owns transport, cache, URL state, boundaries, rendering, accessibility and design enforcement.        |
| Visual changes                                     | `apps/web/PRODUCT.md`, `apps/web/DESIGN.md` | They define the audience and the design system behind the component rules.                               |
| Any API change                                     | `.claude/rules/api.md`                      | It owns validation, request handling, store execution, tenancy and long running job behavior.            |
| Admin, docs, metrics, support or web proxy         | `.claude/rules/admin-surfaces.md`           | Those surfaces have separate gates and disclosure behavior.                                              |
| Auth, sessions, team, billing or trial             | `.claude/rules/auth-billing.md`             | Registration, credential routes and Stripe projections have account and trial invariants.                |
| Keywords, fields, imports, competitors or metadata | `.claude/rules/keywords.md`                 | These changes affect tracking limits, field ownership, scoring and classification.                       |
| Keyword discovery                                  | `.claude/rules/keyword-discovery.md`        | Discovery is deliberately separate from tracked rankings and quotas.                                     |
| Action Center                                      | `.claude/rules/actions.md`                  | Its fingerprints and AI summaries must stay deterministic and bounded.                                   |
| Screenshots or captions                            | `.claude/rules/screenshots.md`              | Caption extraction is local and captions must not leak into keyword suggestions.                         |
| Alerts, email or feed                              | `.claude/rules/alerts.md`                   | Fact persistence, confirmation, unsubscribe and relay behavior prevent false or duplicate notifications. |
| Charts or category ranks                           | `.claude/rules/charts.md`                   | Chart capture has one daily path and one persistence owner.                                              |
| Reviews, replies or translations                   | `.claude/rules/reviews.md`                  | Generated replies need owner approval and translations need the AI gateway.                              |
| Store console connections or funnel                | `.claude/rules/store-connect.md`            | Credentials are sealed and funnel figures come only from store reports.                                  |
| Workspace checklist                                | `.claude/rules/checklist.md`                | Its state is derived except for the stored goal and dismissal.                                           |
| Store index, provider search or `SerpCapture`      | `.claude/rules/store-index.md`              | Search revisions and stored captures affect scoring windows and comparability.                           |
| Similar app rows or recommendation pages           | `.claude/rules/shelves.md`                  | Shelves reuse captures and cannot trigger extra store requests.                                          |
| Locales, catalogs or prose language                | `.claude/rules/i18n.md`                     | API and interface wording have separate localization rules.                                              |
| Either MCP transport or the tool catalog           | `.claude/rules/mcp.md`                      | Token scope and the shared catalog keep both surfaces compatible.                                        |

## Local checks and useful commands

Run `bash scripts/check.sh` after a change because it checks only packages touched relative to `origin/main` and only changed files with ESLint or Prettier. The Stop hook runs the same script and points to complete logs after a failure. Refresh `origin/main` before relying on the merge base because stale refs can omit newly changed packages.

Use `pnpm ci:local --full` only before a release because it runs Docker backed API and browser shards plus the complete checks. Do not use `pnpm ci:local --changed` for routine iteration because `scripts/check.sh` replaces that broad local gate; GitHub CI still runs the full matrix.

| Command                                                      | Purpose                                                                                                                                                      |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm dev`, `pnpm --filter api dev`, `pnpm --filter web dev` | Start the whole development stack or one app after the normal setup, because Turbo also builds shared dependencies.                                          |
| `pnpm --filter api test:e2e`                                 | Run mocked provider Supertest suites, because these exercise guards, queues and database behavior that unit tests do not.                                    |
| `pnpm --filter api test:isolation`                           | Run the two workspace tenancy suite, because row level security needs a dedicated cross tenant check.                                                        |
| `pnpm --filter web test:e2e`                                 | Run Playwright against the typed mock API on port 4100, because user flows and accessibility need a browser.                                                 |
| `pnpm --filter api db:migrate`                               | Create and apply a Prisma development migration, because manual SQL bypasses Prisma migration history.                                                       |
| `pnpm bench`                                                 | Time read routes with `BENCH_SIZE` set to `S`, `M` or `L`, because performance comparisons need the seeded benchmark database described in `MAINTAINING.md`. |
| `pnpm docs:openapi`                                          | Recapture the API document after controller, DTO or response changes, because the published contract must match the running routes.                          |

Build after changing configs or dependencies because package resolution, generated Prisma code and Next production compilation can fail even when focused tests pass. The remaining coverage, isolation, browser, Compose, documentation and release checks belong to GitHub CI so local iteration stays small.

## Engineering invariants

- Extend `@asobeast/typescript-config` and keep strict TypeScript because shared contracts rely on checking every workspace. Allow `any` only at an untyped scraper payload boundary and map it immediately because raw provider data is the one place types arrive late.
- Write no comments, JSDoc or TODOs in source and tests because names and extracted functions carry the code explanation; put durable rationale in the documentation or pull request instead.
- Keep controllers thin and business logic in services because request parsing, transport and domain behavior change at different rates. Keep scoring functions pure and unit tested because their inputs and results need direct verification.
- Use UTC instants and Postgres `date` for daily granularity because a shared “today” must not depend on the host or viewer zone.
- Use the fixed ORM, queue, HTTP client, package manager and task runner because alternatives would duplicate security, migration and instrumentation behavior.
- Aim for source files near 400 lines and functions near 80 API or 150 web lines because those budgets expose multiple responsibilities. Split Nest providers and React features by responsibility rather than grouping dependencies or creating generic `utils.ts`, `const.ts` or `types.ts` dumps; shared contract types are the exception because every package consumes them.
- Keep refactors separate from behavior changes and preserve assertions in a pure refactor because reviewers need to distinguish movement from semantic change.
- Put every frontend request and response shape in `@asobeast/shared`, implement it on API DTOs and never export Prisma types from the API because one compiled contract prevents drift between consumers.
- Keep `@asobeast/shared` runtime agnostic and compiled to CJS, ESM and declarations because Nest CommonJS cannot consume raw TypeScript and web, API and MCP share the same values. Use `workspace:*`, Turborepo dependency builds and package imports rather than relative cross package paths.
- Treat `apps/mcp` as an HTTP consumer like the web app, without Prisma, Nest or scraper imports, because both MCP transports must exercise the same API guards and contracts.

## Cross area data and store boundaries

- Enforce tenant access through row level security and `WorkspaceContext`; do not put `workspaceId` in service `where` clauses and use `CrossTenantAccess` for explicit cross tenant work because database policies are the isolation boundary.
- Keep `Keyword`, `KeywordMetric` and `SerpEntry` global and scope listing reads through `apps/api/src/apps/listing.ts` because one search serves every tenant while tracking and snapshots remain tenant owned.
- Queue bulk store work behind the provider rate limits and concurrency settings because storefronts throttle aggressive callers. Keep scraper imports inside `StoreProvider` and let parse failures fail jobs rather than request handling because retries and user facing errors differ.
- Derive opportunity and checklist state on read because storing them would stale as inputs and dismissals change. Preserve position semantics: 1 based, `null` for a checked absence and a stored row for every check, because charts and movers depend on the difference between missing data and not found.
- Route AI calls through `AiGateway` because every feature must spend and meter the same monthly allowance. A spent allowance answers `429` so the web does not redirect it to billing as a `402`.
- Create schema changes with forward Prisma migrations because existing installations upgrade through `prisma migrate deploy`; never edit a released migration without the replay safeguards in the API rules.

## Git, pull requests and releases

- Link every pull request to an accepted issue assigned to its author, or use `Part of #123` for one step of a larger issue, because the repository contribution workflow requires issue closure; typo, broken link, Dependabot and Release Please pull requests are exceptions.
- Use conventional commit subjects with the enforced type and scope, imperative mood and at most 72 characters because commitlint and the changelog depend on them. Keep one logical change per commit and put only non obvious rationale in the body.
- Before a pull request is ready, run the review passes in `CONTRIBUTING.md` in their listed order and rerun them over the final diff after any fix because later changes can invalidate an earlier review. Use the pull request template, keep the description near one screen and attach a screenshot for visible web changes because the description becomes the squash commit body.
- Never commit secrets, `.env` files, `node_modules`, build output, `.next` or `.turbo` because they leak credentials or create unreviewable history. Let the pre commit hook format staged files and avoid `--no-verify` except for an explained emergency.
- Include a regression test with every fix and observe it failing for the reported symptom before the fix because that proves the test covers the bug. Choose a unit spec, API e2e or Playwright flow according to the visible contract.
- Add a plain language What's New entry for a user visible feature under the next version because release notes must describe behavior without internal names. Release Please owns tags, versions and `CHANGELOG.md` because manual releases can leave the seven manifests and verification script inconsistent.

## Documentation, environment and dependencies

- Keep one fact on one documentation page and link from `README.md` instead of duplicating detail because duplicated operational guidance drifts. Every docs page needs a title and description, and docs and README prose avoid dash punctuation because Vale enforces that style.
- Update the environment reference in the same commit as an example variable because `pnpm check:env-documented` compares them. In examples, put an empty variable's comment on the preceding line because trailing comments become part of a Compose value; read existing comments before relying on defaults because several variables intentionally refuse insecure production startup.
- Recapture MCP tool documentation after catalog changes and keep documentation URLs as literal web constants because link tests verify renamed anchors and generated tool reference stays aligned.
- Update pins that Dependabot cannot see with their checksums and run the relevant image checks because CI rejects stale or unpinned images. Keep `pnpm-workspace.yaml` overrides limited to temporary transitive fixes and remove them when upstream ships because permanent overrides hide dependency repairs.
- Cloud setup runs through `scripts/cloud/session-start.sh` for every local and remote session, with remote provisioning gated by `CLAUDE_CODE_REMOTE`, because local development services should not be recreated unexpectedly. Do not run load benchmarks on the small cloud VM because its CPU and memory are unrepresentative.
