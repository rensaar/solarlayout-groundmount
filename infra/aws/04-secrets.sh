#!/usr/bin/env bash
# The secrets. AWS makes the 2 database passwords, and nobody sees them. The
# Clerk key is typed by a person, in their own terminal, and is not shown.
. "$(dirname "$0")/lib.sh"

store() { # name; the value comes on standard input, never as an argument
  aws secretsmanager create-secret --name "groundmount/$ENVIRONMENT/$1" --tags "${TAGS[@]}" \
    --secret-string file:///dev/stdin >/dev/null
  say "stored groundmount/$ENVIRONMENT/$1"
}

for name in database-api-password database-migrate-password; do
  missing "$(secret_arn "$name")" || continue
  aws secretsmanager get-random-password --password-length 40 --exclude-punctuation --query RandomPassword |
    tr -d '\n' | store "$name"
done

if missing "$(secret_arn clerk-secret-key)"; then
  if [ -t 0 ]; then
    printf 'The secret key of the Clerk application for %s (not shown): ' "$ENVIRONMENT"
    read -rs key
    echo
    [ -n "$key" ] || {
      echo "Nothing was typed. Run this script again." >&2
      exit 1
    }
    printf '%s' "$key" | store clerk-secret-key
  else
    say "clerk-secret-key is missing: a person runs this script in a terminal"
  fi
fi
