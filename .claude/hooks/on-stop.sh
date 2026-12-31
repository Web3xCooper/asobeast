#!/usr/bin/env bash
set -uo pipefail

input="$(cat 2>/dev/null || true)"
if printf '%s' "$input" | grep -q '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then
  exit 0
fi

project_dir="${CLAUDE_PROJECT_DIR:-}"
if [[ -z "$project_dir" ]]; then
  project_dir="$(git rev-parse --show-toplevel 2>/dev/null || true)"
fi
if [[ -z "$project_dir" || ! -f "$project_dir/scripts/check.sh" ]]; then
  printf 'Cannot locate scripts/check.sh for the Stop hook.\n' >&2
  exit 0
fi

session_id="$(printf '%s' "$input" | node -e '
let input = "";
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", () => {
  try {
    const parsed = JSON.parse(input);
    const id = String(parsed.session_id || "default").replace(/[^A-Za-z0-9_.-]/g, "");
    process.stdout.write(id || "default");
  } catch {
    process.stdout.write("default");
  }
});
' 2>/dev/null || true)"
[[ -n "$session_id" ]] || session_id="default"

state_dir="${TMPDIR:-/tmp}/asobeast-stop-hook"
mkdir -p "$state_dir" 2>/dev/null || true
count_file="$state_dir/$session_id.failures"

output="$(bash "$project_dir/scripts/check.sh" 2>&1)"
status=$?

if [[ "$status" -eq 0 ]]; then
  rm -f "$count_file" 2>/dev/null || true
  exit 0
fi

failures=0
if [[ -f "$count_file" ]]; then
  failures="$(cat "$count_file" 2>/dev/null || printf '0')"
  [[ "$failures" =~ ^[0-9]+$ ]] || failures=0
fi
failures=$((failures + 1))
printf '%s\n' "$failures" > "$count_file" 2>/dev/null || true

if [[ "$failures" -gt 3 ]]; then
  printf '{"systemMessage":"Local checks failed four times consecutively; allowing stop. Run scripts/check.sh to inspect the failures."}\n'
  exit 0
fi

printf '%s\n' "$output" >&2
log_dir="$(printf '%s\n' "$output" | sed -n 's/^Logs: //p' | tail -n 1)"
if [[ -n "$log_dir" && -f "$log_dir/failures.tsv" ]]; then
  while IFS=$'\t' read -r name log; do
    printf '\n--- %s: last 40 lines of %s ---\n' "$name" "$log" >&2
    tail -n 40 "$log" >&2
  done < "$log_dir/failures.tsv"
fi

exit 2
