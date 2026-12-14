#!/usr/bin/env bash
# Scaffolds a bounded context: its 4 Gradle modules, its contract and their
# registration, laid out as the project context is (make new-context NAME=…;
# docs/how-to/add-a-context.md). It writes no domain code: the aggregate,
# use cases and endpoints come next, contract first, by the how-tos.
set -euo pipefail
cd "$(dirname "$0")/.."

name=${1:-}
if [[ ! $name =~ ^[a-z]+(-[a-z]+)*$ ]]; then
  echo "Give the context a name in lower case, words joined by hyphens: make new-context NAME=site-survey" >&2
  exit 2
fi
if [[ -e backend/contexts/$name || -e contracts/$name.yaml ]]; then
  echo "A context named $name already exists." >&2
  exit 1
fi

# Kotlin packages take the name without hyphens: identity-access → identityaccess.
package=${name//-/}
base=com.rensaar.solarlayout.$package
dir=backend/contexts/$name
title=$(tr '-' ' ' <<<"$name")

module() { # layer, build file body
  mkdir -p "$dir/$1/src/main/kotlin/${base//.//}/${1//-//}" "$dir/$1/src/test/kotlin/${base//.//}/${1//-//}"
  printf '%s\n' "$2" >"$dir/$1/build.gradle.kts"
}

module domain "// The $title context's domain: its aggregates, value objects and rules.
plugins {
    id(\"solarlayout.domain\")
}"

module application "// The $title context's use cases and the ports they need.
plugins {
    id(\"solarlayout.application\")
}

dependencies {
    api(project(\":$name-domain\"))
    api(project(\":application-support\"))
    testFixturesApi(testFixtures(project(\":application-support\")))
}"

module adapter-web "// The $title endpoints of contracts/$name.yaml.
plugins {
    id(\"solarlayout.adapter-web\")
}

openApiContract {
    name = \"$name\"
    packageName = \"$base.adapter.web.api\"
}

dependencies {
    implementation(project(\":$name-application\"))
    implementation(project(\":web-support\"))
    testImplementation(testFixtures(project(\":$name-application\")))
}"

module adapter-persistence "// The $title context's tables, tenant-owned (ADR 030).
plugins {
    id(\"solarlayout.adapter-persistence\")
}

dependencies {
    implementation(project(\":$name-application\"))
}"

cat >"contracts/$name.yaml" <<EOF
openapi: 3.1.1
info:
  title: SolarLayout $title API
  version: 1.0.0
  description: >-
    [Say what the $title context holds for a tenant.] Every request carries
    a Clerk session token for a session with an active organisation.
  license:
    name: Proprietary
    identifier: LicenseRef-Proprietary
servers:
  - url: /
    description: SolarLayout Groundmount API
security:
  - clerkSession: []
tags:
  - name: $name
    description: "[What the $title endpoints are for.]"
paths: {}
components:
  securitySchemes:
    clerkSession:
      type: http
      scheme: bearer
      bearerFormat: JWT
      description: >-
        A Clerk session token for a session with an active organisation. The
        web app gets a fresh one for each request.
EOF

# Register the modules, the contract and the deployable's dependencies.
printf 'context("%s", "domain", "application", "adapter-web", "adapter-persistence")\n' "$name" \
  >>backend/settings.gradle.kts
printf '  %s:\n    root: contracts/%s.yaml\n' "$name" "$name" >>redocly.yaml
python3 - "$name" <<'PY'
import sys
name = sys.argv[1]
path = "backend/bootstrap/build.gradle.kts"
text = open(path).read()
anchor = '    runtimeOnly(project(":identity-access-adapter-web"))\n'
lines = (
    f'    implementation(project(":{name}-application"))\n'
    f'    runtimeOnly(project(":{name}-adapter-web"))\n'
    f'    runtimeOnly(project(":{name}-adapter-persistence"))\n'
)
if anchor not in text:
    sys.exit(f"{path} has changed: add the {name} modules to its dependencies by hand")
open(path, "w").write(text.replace(anchor, lines + anchor, 1))
PY

cat <<EOF
Scaffolded the $name context:
  backend/contexts/$name/{domain,application,adapter-web,adapter-persistence}
  contracts/$name.yaml (fill in the 2 [bracketed] descriptions)
  registered in backend/settings.gradle.kts, redocly.yaml and backend/bootstrap/build.gradle.kts
Next: docs/how-to/add-a-context.md, from "Write the domain".
EOF
