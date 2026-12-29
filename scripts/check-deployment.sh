#!/usr/bin/env bash
# Checks a deployment as a visitor who is not signed in: the API is ready and
# runs the commit, the web app's public pages answer, and its private pages do
# not. The deployment job runs it last (.github/workflows/deployment.yml).
#
#   scripts/check-deployment.sh <web app> <API> <commit>
set -euo pipefail
app=$1 api=$2 commit=$3
failed=0

# shellcheck disable=SC2329 # expect calls it
status() {
  curl -s -o /dev/null --max-time 20 -w '%{http_code}' "$@" || true
}

# expect <what> <pattern> <command…>: tries for 1 minute, because a new
# version takes a moment to answer everywhere.
expect() {
  local what=$1 pattern=$2 answer=
  shift 2
  for _ in $(seq 1 "${TRIES:-12}"); do
    answer=$("$@")
    if [[ "$answer" =~ $pattern ]]; then
      echo "OK: $what"
      return
    fi
    sleep 5
  done
  echo "::error::$what: the answer was '$answer'."
  failed=1
}

# shellcheck disable=SC2329 # expect calls it
running() { curl -s --max-time 20 "$api/v1/build-info" || true; }

expect "the API is ready" '^200$' status "$api/actuator/health/readiness"
expect "the API runs $commit" "\"commit\":\"$commit\"" running
expect "the API asks for a sign-in" '^401$' status "$api/v1/projects"
expect "the home page answers" '^200$' status "$app/"
expect "the sign-in page answers" '^200$' status "$app/sign-in"
# As a browser asks for a page: Clerk redirects only these requests.
expect "a private page leads to sign-in" '^30[1278]$' \
  status -H 'Accept: text/html' -H 'Sec-Fetch-Dest: document' "$app/projects"
exit "$failed"
