#!/usr/bin/env bash
# Runs unit tests only for workspace packages changed since origin/main and
# ESLint/Prettier only on changed existing files. GitHub CI still owns builds,
# type checking, coverage, API e2e and isolation, web Playwright, docs checks,
# Compose/environment/release verifiers and the full shared-code test matrix.
set -o pipefail

root="$(git rev-parse --show-toplevel 2>/dev/null)" || {
  printf 'Not inside a Git worktree.\n' >&2
  exit 2
}
cd "$root" || exit 2

if ! git rev-parse --verify --quiet origin/main >/dev/null; then
  printf 'Missing origin/main. Run git fetch origin main first.\n' >&2
  exit 2
fi

base="$(git merge-base HEAD origin/main)" || {
  printf 'Cannot find a merge base with origin/main.\n' >&2
  exit 2
}

log_dir="$(mktemp -d "${TMPDIR:-/tmp}/asobeast-check.XXXXXX")" || exit 2
printf 'Logs: %s\n' "$log_dir"
: > "$log_dir/failures.tsv"

changed=()
while IFS= read -r -d '' path; do
  changed+=("$path")
done < <(
  git diff --name-only --no-renames -z "$base" --
  git ls-files -z --others --exclude-standard
)

if [[ ${#changed[@]} -eq 0 ]]; then
  printf 'No changes relative to origin/main.\n'
  exit 0
fi

package_for() {
  case "$1" in
    apps/api/*) printf 'api' ;;
    apps/web/*) printf 'web' ;;
    apps/mcp/*) printf 'mcp' ;;
    packages/shared/*) printf 'shared' ;;
    packages/mcp-tools/*) printf 'mcp-tools' ;;
    packages/messages/*) printf 'messages' ;;
  esac
}

directory_for() {
  case "$1" in
    api) printf 'apps/api' ;;
    web) printf 'apps/web' ;;
    mcp) printf 'apps/mcp' ;;
    shared) printf 'packages/shared' ;;
    mcp-tools) printf 'packages/mcp-tools' ;;
    messages) printf 'packages/messages' ;;
  esac
}

filter_for() {
  case "$1" in
    shared | mcp-tools | messages) printf '@asobeast/%s' "$1" ;;
    *) printf '%s' "$1" ;;
  esac
}

is_javascript() {
  case "$1" in
    *.ts | *.tsx | *.mts | *.cts | *.js | *.jsx | *.mjs | *.cjs) return 0 ;;
    *) return 1 ;;
  esac
}

selected=()
for path in "${changed[@]}"; do
  package="$(package_for "$path")"
  [[ -n "$package" ]] || continue
  found=0
  for existing in "${selected[@]}"; do
    if [[ "$existing" == "$package" ]]; then
      found=1
      break
    fi
  done
  [[ "$found" -eq 1 ]] || selected+=("$package")
done

pids=()
job_names=()
job_logs=()

start_job() {
  local name="$1"
  shift
  local log="$log_dir/$name.log"
  "$@" >"$log" 2>&1 &
  pids+=("$!")
  job_names+=("$name")
  job_logs+=("$log")
}

if [[ ${#selected[@]} -gt 0 ]]; then
  filters=()
  for package in "${selected[@]}"; do
    filters+=("--filter=$(filter_for "$package")")
  done
  start_job unit-tests pnpm turbo run test --continue=dependencies-successful "${filters[@]}"
fi

for package in "${selected[@]}"; do
  directory="$(directory_for "$package")"
  lint_paths=()
  for path in "${changed[@]}"; do
    [[ -f "$path" && "$path" == "$directory/"* ]] || continue
    is_javascript "$path" || continue
    lint_paths+=("${path#"$directory"/}")
  done
  if [[ ${#lint_paths[@]} -gt 0 ]]; then
    start_job "eslint-$package" bash -c 'cd "$1" || exit 2; shift; exec pnpm exec eslint "$@"' _ "$root/$directory" "${lint_paths[@]}"
  fi
done

prettier_paths=()
shell_paths=()
for path in "${changed[@]}"; do
  [[ -f "$path" ]] || continue
  prettier_paths+=("$path")
  case "$path" in
    *.sh) shell_paths+=("$path") ;;
  esac
done

if [[ ${#prettier_paths[@]} -gt 0 ]]; then
  start_job prettier pnpm exec prettier --check --ignore-unknown "${prettier_paths[@]}"
fi

if [[ ${#shell_paths[@]} -gt 0 ]]; then
  start_job shell-syntax bash -c 'for file in "$@"; do bash -n "$file" || exit; done' _ "${shell_paths[@]}"
fi

failed=0
for index in "${!pids[@]}"; do
  if wait "${pids[$index]}"; then
    continue
  fi
  failed=$((failed + 1))
  printf '%s\t%s\n' "${job_names[$index]}" "${job_logs[$index]}" >> "$log_dir/failures.tsv"
done

if [[ "$failed" -eq 0 ]]; then
  printf 'Changed-package checks passed (%s packages).\n' "${#selected[@]}"
  exit 0
fi

printf '\nFailed checks:\n'
while IFS=$'\t' read -r name log; do
  printf '%s (log: %s)\n' "$name" "$log"
done < "$log_dir/failures.tsv"
exit 1
