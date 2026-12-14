#!/usr/bin/env bash
# Flyway scripts never change after they reach main (ADR 005; architecture,
# "Guardrails and CI"). Fails if this branch, committed or not, modifies,
# renames or deletes a migration that main already has. New migrations pass.
set -euo pipefail
cd "$(dirname "$0")/.."

if git rev-parse --verify --quiet origin/main >/dev/null; then main=origin/main; else main=main; fi
base=$(git merge-base HEAD "$main")

changed=$(git diff --name-only --diff-filter=MDR "$base" -- 'backend/**/db/migration/*')
if [ -n "$changed" ]; then
  echo "These migrations are on $main and must not change. Add a new migration instead:" >&2
  echo "$changed" >&2
  exit 1
fi
echo "Migrations: none of main's migrations changed."
