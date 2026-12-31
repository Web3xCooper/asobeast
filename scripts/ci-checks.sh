#!/usr/bin/env bash
set -euo pipefail

passed=0
failed=0
check() {
  printf '\n==> %s\n' "$*"
  if "$@"; then
    passed=$((passed + 1))
  else
    printf 'Failed: %s\n' "$*" >&2
    failed=$((failed + 1))
  fi
}

check pnpm turbo run lint build test:cov --continue=dependencies-successful "$@"
check pnpm check:rate-classes
check pnpm check:compose-limits
check pnpm check:compose-env
check pnpm check:compose-mounts
check pnpm check:compose-web-origin
check pnpm check:compose-redis
check pnpm check:compose-postgres
check pnpm check:issue-claims
check pnpm check:env-documented
check pnpm check:image-defaults
check pnpm check:playwright-image
check pnpm check:release-versions
check pnpm docs:mcp-tools:check

printf 'checks: %s passed, %s failed\n' "$passed" "$failed"
if [[ -n ${CI_LOCAL_RESULTS:-} ]]; then
  printf '{"passed":%s,"failed":%s,"skipped":0}\n' "$passed" "$failed" > "$CI_LOCAL_RESULTS/checks.json"
fi
(( failed == 0 ))
