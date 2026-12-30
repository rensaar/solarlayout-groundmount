#!/usr/bin/env bash
# Flyway scripts never change after they reach main (ADR 005; architecture,
# "Guardrails and CI"). Fails if this branch, committed or not, modifies,
# renames or deletes a migration that main already has.
#
# A new migration must not break the version that still runs for some minutes
# while a deployment goes on, or again after going back to it (ADR 005). Fails
# if one takes away what that version uses, or asks for a value that it does
# not write. A change of a table that is new too is free. What a step like this
# needs: docs/how-to/add-a-migration.md.
#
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

new=$( (git diff --name-only --no-renames --diff-filter=A "$base" -- 'backend/**/db/migration/*.sql'
  git ls-files --others --exclude-standard -- 'backend/**/db/migration/*.sql') | sort -u)
BASE=$base NEW=$new python3 -I - <<'EOF'
import os
import re
import subprocess
import sys

TOKEN = re.compile(r"--[^\n]*|/\*.*?\*/|'(?:[^']|'')*'|\$(\w*)\$.*?\$\1\$|;", re.S)
SAFE = re.compile(r"--\s*Safe since ([0-9a-f]{7,40}):\s*\S")
TABLE = r"(?:IF (?:NOT )?EXISTS )?(?:ONLY )?([\w.\"]+)"
LATER = "Stop using it in this deployment, and drop it in a later one."
# What 1 action of an ALTER TABLE must not do, and what to do instead.
ACTIONS = [
    (r"ALTER (?:COLUMN )?\S+ DROP DEFAULT", "Keep the default: the version that still runs does not write this column."),
    (r"ALTER (?:COLUMN )?\S+ SET NOT NULL", "Let it be null in this deployment, and forbid it in a later one."),
    (r"DROP (?!CONSTRAINT\b)", LATER),
    (r"RENAME (?!CONSTRAINT\b)", "Add it under the new name, and drop the old one in a later deployment."),
    (r"ADD (?!(?:CONSTRAINT|CHECK|UNIQUE|PRIMARY|FOREIGN|EXCLUDE)\b)(?!.*\b(?:DEFAULT|GENERATED)\b).*\bNOT NULL\b",
     "Give the new column a DEFAULT and keep it, or let it be null."),
]


def statements(sql):
    """Each statement on 1 line, without comments, texts and what is in brackets, with its line and its comments."""
    parts, comments, start = [], [], 0
    for token in [*TOKEN.finditer(sql), None]:
        parts.append((start, sql[start : token.start() if token else None]))
        if token and token[0].startswith("--"):
            comments.append(token[0])
        if token is None or token[0] == ";":
            at = next((offset + len(text) - len(text.lstrip()) for offset, text in parts if text.strip()), None)
            if at is not None:
                text, last = " ".join(text for _, text in parts), None
                while text != last:
                    text, last = re.sub(r"\([^()]*\)", " ", text), text
                yield sql.count("\n", 0, at) + 1, " ".join(text.split()), comments
            parts, comments = [], []
        start = token.end() if token else start


def is_on_main(commit):
    return subprocess.run(["git", "merge-base", "--is-ancestor", commit, os.environ["BASE"]],
                          stderr=subprocess.DEVNULL).returncode == 0


def table_of(name):
    return name.replace('"', "").lower().removeprefix("public.")


def problems(text, created):
    """What the statement takes from the version that still runs, each with what to do instead."""
    if re.match(r"DROP TABLE\b", text, re.I):
        yield text, LATER
    alter = re.match(rf"ALTER TABLE {TABLE} (.*)", text, re.I)
    if alter and table_of(alter[1]) not in created:
        for action in alter[2].split(","):
            for pattern, instead in ACTIONS:
                if re.match(pattern, action.strip(), re.I):
                    yield f"{alter[1]}: {action.strip()}", instead


files = {path: list(statements(open(path, encoding="utf-8").read())) for path in os.environ["NEW"].splitlines()}
created = {table_of(it[1]) for found in files.values() for _, text, _ in found
           if (it := re.match(rf"CREATE TABLE {TABLE}", text, re.I))}
refused = False
for path, found in files.items():
    for line, text, comments in found:
        since = next((it[1] for it in map(SAFE.match, comments) if it), None)
        for what, instead in problems(text, created):
            if since and is_on_main(since):
                continue
            if since:
                instead = f"The comment names {since}, which is not a commit on main. Merge and deploy that one first."
            print(f"{path}:{line}\n  {what}\n  {instead}", file=sys.stderr)
            refused = True
if refused:
    print("\nThese would break the version that still runs while a deployment goes on.\n"
          "In the later deployment, write above the statement: -- Safe since <commit>: <why>\n"
          "docs/how-to/add-a-migration.md, step 3, says how.", file=sys.stderr)
    sys.exit(1)
print(f"Migrations: {len(files)} new, and none takes a column away or asks for a value that the running version does not write.")
EOF
