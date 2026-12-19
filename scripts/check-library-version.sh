#!/usr/bin/env bash
# web and packages/ui must use the same installed copy of each package that
# they share: with 2 copies of @rensaar/ui, a component of one does not find
# the context of the other (ADR 045). The versions are set once, in the
# catalog of pnpm-workspace.yaml.
set -euo pipefail
cd "$(dirname "$0")/.."

status=0
for package in @rensaar/ui @rensaar/tokens lucide-react react react-dom; do
  web=$(cd "web/node_modules/$package" && pwd -P)
  ui=$(cd "packages/ui/node_modules/$package" && pwd -P)
  if [[ "$web" != "$ui" ]]; then
    echo "2 copies of $package are installed. Use \"catalog:\" for it in web and in packages/ui, then run pnpm install." >&2
    status=1
  fi
done
exit "$status"
