#!/usr/bin/env bash
# Flyway scripts never change after they reach main (ADR 005; architecture,
# "Guardrails and CI"). Fails if this branch, committed or not, modifies,
# renames or deletes a migration that main already has. New migrations pass.
# MIGRATIONS_BASE names another base commit, to show the check on a branch
# whose migrations are not on main yet (DEVELOPMENT.md, "Guardrails").
set -euo pipefail
cd "$(dirname "$0")/.."

if git rev-parse --verify --quiet origin/main >/dev/null; then main=origin/main; else main=main; fi
base=${MIGRATIONS_BASE:-$(git merge-base HEAD "$main")}
label=${MIGRATIONS_BASE:+commit $MIGRATIONS_BASE}
label=${label:-$main}

changed=$(git diff --name-only --diff-filter=MDR "$base" -- 'backend/**/db/migration/*')
if [ -n "$changed" ]; then
  echo "These migrations are on $label and must not change. Add a new migration instead:" >&2
  echo "$changed" >&2
  exit 1
fi
echo "Migrations: none of the migrations on $label changed."
