# Development

How to set up a machine, run the platform locally and check a change. Every
local procedure lives here; the `CLAUDE.md` files link to it. The design is in
[the architecture document](docs/architecture/software-architecture.md) and
the settled decisions in [docs/adr/](docs/adr/README.md).

## Contents

- [Setting up a machine](#setting-up-a-machine)
- [Make targets](#make-targets)
- [Tools and versions](#tools-and-versions)
- [Editor setup](#editor-setup)
- [Git hooks](#git-hooks)
- [Repository layout](#repository-layout)
- [Fixtures](#fixtures)
- [Object storage](#object-storage)
- [Container image](#container-image)
- [Deployment](#deployment)
- [Clerk](#clerk)
- [Local profiles](#local-profiles)
- [Troubleshooting](#troubleshooting)

## Setting up a machine

macOS with Homebrew. Linux works the same way with its own package manager.
Set-up takes about 10 minutes, most of it downloads.

1. **Docker.** Install Docker Desktop or another Docker runtime, and start
   it. `docker info` must exit without an error.
2. **A JDK to start Gradle.** Any JDK from 17 on, for example
   `brew install --cask corretto@21`. Gradle downloads the Java 25 toolchain
   that the build compiles with on the first build.
3. **Node.js 26**, the version in `.nvmrc`: `brew install node`. If an older
   `node@22` is first on your `PATH`, run `brew unlink node@22`, then check
   with `node --version`.
4. **pnpm**, once: `brew install pnpm`. Any pnpm from 10 on reads
   `packageManager` in `package.json` and switches itself to that exact
   version ([ADR 021](docs/adr/021-pnpm-version-without-corepack.md)).
5. **Package access for `@rensaar/*`.** Follow the library's
   [`PACKAGE-ACCESS.md`](https://github.com/rensaar/rensaar-ui/blob/main/docs/PACKAGE-ACCESS.md)
   once. It keeps a `read:packages` token in the Keychain, exports
   `NPM_TOKEN` from your shell profile and names it in `~/.npmrc`. This
   repository's `.npmrc` holds only the registry. Check it:

   ```bash
   npm view @rensaar/ui version --registry=https://npm.pkg.github.com
   ```

   It prints a version. E401 means the token is missing or expired.

6. **Local settings.** Copy the example, then set a password of your choice
   for the local database and a key pair of your choice for local object
   storage ([Object storage](#object-storage)):

   ```bash
   cp .env.example .env
   ```

   Then fill in the 4 Clerk values, as [Clerk](#clerk) describes.

7. **Install** the workspace and the browser for the end-to-end tests. The
   install also sets up the git hooks.

   ```bash
   pnpm install
   ```

   ```bash
   pnpm --filter web exec playwright install chromium
   ```

8. **Run it.**

   ```bash
   make dev
   ```

   The web app is at <http://localhost:3000> and the backend's health at
   <http://localhost:8080/actuator/health>. Stop both with Ctrl+C; the
   database keeps running in Docker.

9. **Check it.**

   ```bash
   make verify
   ```

## Make targets

The root `Makefile` is the only entry point. Each target is a thin wrapper
over Gradle, pnpm or Docker Compose, with no logic of its own. The Makefile
reads `.env` and exports its values, so the backend and Compose see the same
settings.

| Target                         | What it does                                                                                                                                                                                                  | When                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `make help`                    | Lists the targets                                                                                                                                                                                             | Any time                                |
| `make dev`                     | Starts the database and waits until it is healthy, then runs the backend and the web app side by side                                                                                                         | Daily work                              |
| `make verify`                  | Prettier, the [guardrails](#guardrails), backend `check` (ktlint, detekt, tests), the API client, the product components (lint, types, unit and story tests), web lint, types, unit tests, Playwright and axe | Before a merge ([When](#git-hooks))     |
| `make test`                    | Backend tests, and the unit tests of the product components and the web app, without a browser                                                                                                                | While working on logic                  |
| `make growth`                  | The stress tests, which no other target runs ([Run a stress test](docs/how-to/run-a-stress-test.md))                                                                                                          | When an algorithm is new or changed     |
| `make image`                   | `make jar`, then `make container`: the backend's container image ([Container image](#container-image))                                                                                                        | To try the image, or before changing it |
| `make storybook`               | The product components on <http://localhost:6007>, with made-up data ([Product components](#product-components))                                                                                              | While building or reviewing a component |
| `make db-reset`                | Deletes the local database volume and starts an empty database                                                                                                                                                | To start again from nothing             |
| `make dev-agent`               | `make dev` on the agent profile's ports and database ([Local profiles](#local-profiles))                                                                                                                      | For Claude Code only                    |
| `make storybook-agent`         | `make storybook` on the agent profile's port, 6107 ([Local profiles](#local-profiles))                                                                                                                        | For Claude Code                         |
| `make db-reset-agent`          | Empties the agent profile's database only                                                                                                                                                                     | For Claude Code only                    |
| `make new-context NAME=<name>` | Scaffolds a bounded context: its 4 modules, its contract, and their registration ([Add a context](docs/how-to/add-a-context.md))                                                                              | When the architecture adds a context    |

To run one side only: `./backend/gradlew -p backend :bootstrap:bootRun` for
the backend (with the `.env` values exported) or `pnpm --filter web dev` for
the web app.

## Tools and versions

Each version was the current stable release on 14 Dec 2026. Check the current
release before changing one (`npm view <pkg> version`, Maven Central, the
tool's own site), and read its current documentation.

### Platform

| Tool                  | Version     | Pinned in                                           | Why                                                                                     |
| --------------------- | ----------- | --------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Java                  | 25 (LTS)    | `backend/gradle/libs.versions.toml`                 | Latest LTS ([ADR 003](docs/adr/003-kotlin-spring-boot-java-lts.md)); a Gradle toolchain |
| Kotlin                | 2.5.0       | `backend/gradle/libs.versions.toml`                 | ADR 003                                                                                 |
| Spring Boot           | 4.2.1       | `backend/gradle/libs.versions.toml`                 | ADR 003; its BOM sets the Spring, Jackson, JUnit, Testcontainers and driver versions    |
| Gradle                | 9.9.4       | `backend/gradle/wrapper/`                           | Wrapper with a checksum; configuration cache and build cache on                         |
| Postgres with PostGIS | 18 with 3.6 | `compose.yaml`, `PostgisTestDatabase`               | [ADR 004](docs/adr/004-postgres-with-postgis-on-rds.md); see the note below             |
| SeaweedFS             | 4.57        | `compose.yaml`, `backend/gradle/libs.versions.toml` | Local S3 ([ADR 033](docs/adr/033-local-object-storage.md))                              |
| AWS SDK for Java      | 2.60.4      | `backend/gradle/libs.versions.toml`                 | S3 behind the `ObjectStorage` port (ADR 033)                                            |
| Node.js               | 26 (LTS)    | `.nvmrc`                                            | Latest LTS                                                                              |
| pnpm                  | 12.29.0     | `package.json` `packageManager`                     | [ADR 021](docs/adr/021-pnpm-version-without-corepack.md)                                |

**Postgres 18 with PostGIS 3.6, not 19 with 3.7.** Production runs on Amazon
RDS (ADR 004), and local and test databases match it. On 14 Dec 2026, RDS
offers Postgres 19 only in its preview environment, and its latest documented
PostGIS for Postgres 18 is 3.6.3. Move Compose and `PostgisTestDatabase` (in `backend/test-support`)
together when RDS supports a newer version.

### Backend build and checks

| Tool                           | Version               | Why                                                                                                   |
| ------------------------------ | --------------------- | ----------------------------------------------------------------------------------------------------- |
| ktlint (ktlint-gradle)         | 1.8.0 (plugin 15.0.1) | Code style, `ktlint_official`, as a hard gate                                                         |
| detekt                         | 1.23.8                | Static analysis with its default rules, as a hard gate, no baseline file                              |
| JUnit                          | 6.1.3                 | Test platform, matching Spring Boot's BOM                                                             |
| Kotest assertions              | 6.2.7                 | Readable assertions ([testing strategy](docs/architecture/software-architecture.md#testing-strategy)) |
| Testcontainers                 | 2.0.5                 | Real Postgres with PostGIS in tests, through Spring Boot's service connections                        |
| openapi-generator              | 7.28.0                | Spring interfaces and models from `contracts/` (`kotlin-spring`, `useSpringBoot4`, interfaces only)   |
| Spring Modulith                | 2.2.0                 | Checks that contexts use only each other's published API and form no cycle                            |
| Konsist                        | 0.18.1                | Source rules: imports per layer, native SQL, `@TenantId` on entities                                  |
| ArchUnit                       | 1.5.1                 | The same layer rules on compiled classes, and no cycles between packages                              |
| openapi-request-validator-core | 3.0.0                 | `ApiContract`: each controller test checks its exchange against the contract                          |
| Swagger UI (webjar)            | 5.36.0                | The API explorer under `make dev` only; `webjars-locator-lite` from the Boot BOM                      |

**Konsist 0.18, not 1.0.** Konsist 1.0 is still a beta. **The validator's
core module only.** Its MockMvc module still uses `javax.servlet`, so
`ApiContract` in `backend/test-support` adapts MockMvc to the core module.

**detekt 1.23, not 2.0.** detekt 2.0 is still an alpha. detekt 1.23 accepts
JVM targets up to 22, so `backend/build-logic/src/main/kotlin/solarlayout.quality.gradle.kts` sets
its parser target to 22. The plain `detekt` task reads source without type
resolution, so no rule changes. The compiled code targets Java 25. Remove the
setting when detekt 2.0 is stable. The detekt 1.23 plugin also calls 2 Gradle methods that Gradle 10
and 11 remove; Gradle reports them as "Deprecated Gradle features were used".
The move to detekt 2.0 clears them.

### Web

The web stack matches the reference app (`rensaar-ui-ref-impl-app`), moved to
newer stable releases where one exists.

| Tool                                                       | Version                | Note                                                                                                                                              |
| ---------------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Next.js, `eslint-config-next`                              | 16.5.1                 | As the reference app                                                                                                                              |
| React                                                      | 19.3.1                 | As the reference app                                                                                                                              |
| `@rensaar/ui`, `@rensaar/tokens`, `@rensaar/eslint-config` | ^4.2.1, ^2.5.0, ^2.2.0 | From GitHub Packages only ([ADR 019](docs/adr/019-rensaar-ui-and-voice-enforced.md), [ADR 035](docs/adr/035-web-design-system-and-clerk-look.md)) |
| Tailwind CSS                                               | 4.3.5                  | With `@rensaar/ui/theme.css`                                                                                                                      |
| TypeScript                                                 | 6.0.3                  | 7.0.2 exists, but `typescript-eslint` (through `eslint-config-next`) supports only versions below 6.1                                             |
| ESLint                                                     | 10.17.0                | The library's `app()` preset and the reference app's layers                                                                                       |
| Vitest                                                     | 5.1.2                  | Unit tests for view logic; an empty run passes until the first test file exists                                                                   |
| Playwright, `@axe-core/playwright`                         | 1.66.0, 4.14.1         | The 6 browser tests at 1280 px                                                                                                                    |
| Storybook                                                  | 11.0.7                 | The product components in `packages/ui`, with its Vitest and accessibility addons                                                                 |
| MapLibre GL                                                | 6.22.0                 | The site map. A dependency of `packages/ui` only                                                                                                  |
| Prettier                                                   | 3.10.3                 | The whole repository except the backend, which ktlint formats                                                                                     |
| husky, lint-staged                                         | 9.1.7, 17.7.0          | Git hooks, as in `rensaar-ui`                                                                                                                     |
| lucide-react                                               | 1.91.0                 | Icons, through the library's `Icon` wrapper                                                                                                       |
| openapi-typescript, openapi-fetch                          | 7.13.0, 0.17.0         | `packages/api-client`: types generated from `contracts/`, and the typed fetch client                                                              |
| `@redocly/cli`                                             | 2.91.0                 | Lints the contracts (`recommended-strict`)                                                                                                        |
| yaml                                                       | 2.9.1                  | Reads the contracts in the end-to-end tests' mock API                                                                                             |

**openapi-typescript and TypeScript 6.** openapi-typescript 7.13 declares a
peer range of TypeScript 5, so `pnpm install` reports an unmet peer. It only
generates a `.d.ts`-style file and runs correctly with TypeScript 6;
`make verify` type-checks its output.

**Versions that `web` and `packages/ui` share** are set once, in the `catalog`
of `pnpm-workspace.yaml`. Both write `catalog:` in their `package.json`. To
upgrade `@rensaar/ui`, change it there.

pnpm installs no release younger than 1 day (`minimumReleaseAge`). The
`@rensaar/*` packages are exempt in `pnpm-workspace.yaml`, as in the
reference app.

## Editor setup

VS Code and Cursor read the shared settings in `.vscode/`, which recommend the
extensions below, format with Prettier on save and point ESLint at `web/` and `packages/ui/`.

| Extension                                                             | For                                                  |
| --------------------------------------------------------------------- | ---------------------------------------------------- |
| Kotlin by JetBrains (`JetBrains.kotlin-server`)                       | Kotlin: completion, errors, go to definition, rename |
| ESLint, Prettier, Tailwind CSS IntelliSense, Playwright, EditorConfig | The web app                                          |

Cursor installs extensions from Open VSX, where the Kotlin extension is
listed too. Do not install the Red Hat or Oracle Java extensions or the older
`fwcd.kotlin`: they overlap with the JetBrains extension.

1. **Open `solarlayout-groundmount.code-workspace`**, not the folder. It
   holds 2 folders: the repository and `backend/`. The Kotlin extension
   imports a Gradle build only from the root of a workspace folder, and the
   build lives in `backend/`. Opened as a plain folder, the extension reports
   "no supported build system found in the project root". In a workspace of
   your own that holds several repositories, add `backend/` as a folder of
   its own.
2. **Build once** with `./backend/gradlew -p backend build`, so the Java 25
   toolchain and the libraries are on disk before the extension imports the
   build. The extension runs on its own bundled Java runtime.
3. **Reload the window** after you add or remove a workspace folder: the
   Kotlin language server reads the folder list only when it starts.
4. **Use the workspace TypeScript.** Accept the prompt, or run "TypeScript:
   Select TypeScript Version" and pick "Use Workspace Version", so the editor
   checks with the same TypeScript as `pnpm typecheck`.

The Markdown preview shows the Mermaid diagrams in `docs/domain/` with no
extension from VS Code 1.121. An editor built on an older VS Code needs
`bierner.markdown-mermaid`.

Kotlin files are not formatted on save: ktlint formats them in the
pre-commit hook, and the language server's formatter can disagree with it.

## Git hooks

`pnpm install` installs the hook through husky.

| Hook         | Runs                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------ |
| `pre-commit` | lint-staged: Prettier on staged files, ESLint on staged web files, ktlint format on Kotlin |

Never bypass it with `--no-verify`. A failing check is fixed, not
skipped (`CLAUDE.md`, "Never weaken a check").

A push runs no check. These run instead
([ADR 058](docs/adr/058-checks-run-when-they-are-needed.md)):

- **While building:** only the checks for the part you change.
- **Before a pull request with code is merged:** `make verify` once, on its
  final commit, with `main` merged in. Write the commit and the result in the
  pull request. If it changes after that, run it again.
- **Documents only:** `pnpm format:check`, and open the links you changed.
- **Deployment:** the job always runs `make verify`.

## Repository layout

| Path                   | Holds                                                                                                                                                                                                                                   |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Makefile`             | The entry points                                                                                                                                                                                                                        |
| `compose.yaml`         | Local Postgres with PostGIS, and SeaweedFS for S3                                                                                                                                                                                       |
| `.claude/rules/`       | Rules for 1 part of the work. Claude Code loads each when a file of that part is opened; the paths are at its top. The rules that always count are in [`CLAUDE.md`](CLAUDE.md)                                                          |
| `backend/`             | The Gradle build: `build-logic/` (convention plugins), `shared-kernel/`, `contexts/<context>/<layer>/`, `web-support/`, `test-support/` and `bootstrap/` (the Spring Boot app and its wiring). [`backend/CLAUDE.md`](backend/CLAUDE.md) |
| `contracts/`           | The OpenAPI 3.1 contracts, 1 per context, and `shared.yaml` ([ADR 018](docs/adr/018-rest-contract-first-api.md))                                                                                                                        |
| `packages/api-client/` | The TypeScript client generated from `contracts/`; the generated file is git-ignored                                                                                                                                                    |
| `packages/ui/`         | This product's own components and their Storybook ([below](#product-components), [`packages/ui/CLAUDE.md`](packages/ui/CLAUDE.md), [ADR 045](docs/adr/045-product-components-live-in-this-repository.md))                               |
| `web/`                 | The Next.js app. [`web/CLAUDE.md`](web/CLAUDE.md)                                                                                                                                                                                       |
| `infra/aws/`           | The scripts that make the AWS resources ([Infrastructure](docs/infrastructure/README.md))                                                                                                                                               |
| `scripts/`             | The guardrail scripts that `make verify` runs                                                                                                                                                                                           |
| `tools/voice-lint/`    | The pinned copy of the voice linter ([ADR 024](docs/adr/024-vendored-voice-linter.md))                                                                                                                                                  |
| `docs/architecture/`   | The architecture document                                                                                                                                                                                                               |
| `docs/adr/`            | 1 file per settled decision                                                                                                                                                                                                             |
| `docs/domain/`         | 1 folder per bounded context: its glossary, model, lifecycle and flows in Mermaid; the shared context map and glossary ([README](docs/domain/README.md), [ADR 036](docs/adr/036-domain-models-as-mermaid-in-markdown.md))               |
| `docs/learn/`          | Guides to DDD, hexagonal architecture and Mermaid ([README](docs/learn/README.md))                                                                                                                                                      |
| `fixtures/`            | Sample files for the parsers. [fixtures/README.md](fixtures/README.md)                                                                                                                                                                  |

`docs/how-to/` holds a walkthrough per phase, `verify-phase-<n>.md`: what the phase built and how to see each part running. Each phase adds its own. It also holds the guides for everyday changes, each built on the project context:

| Guide                                                             | For                                                                            |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| [Add a context](docs/how-to/add-a-context.md)                     | A new bounded context, from `make new-context` to its screens                  |
| [Add an endpoint](docs/how-to/add-an-endpoint.md)                 | A new endpoint, or a new field on a resource, from contract to screen          |
| [Add a migration](docs/how-to/add-a-migration.md)                 | A schema change                                                                |
| [Add a string](docs/how-to/add-a-string.md)                       | Any word a person or an API client reads                                       |
| [Add a product component](docs/how-to/add-a-product-component.md) | A component that knows about plots, obstacles or anything else of this product |
| [Keep geometry fast](docs/how-to/keep-geometry-fast.md)           | An algorithm on shapes: how its time and memory may grow, and its checks       |
| [Run a stress test](docs/how-to/run-a-stress-test.md)             | How fast or how large: by hand, never in CI                                    |
| [Model a domain](docs/learn/model-a-domain.md)                    | A context's domain model, from issue to agreed model, before its code          |

### Product components

`packages/ui` (`@solarlayout/ui`) holds the components that know about this
product, such as the site map. `web` uses them from source: there is nothing
to build or publish.

| Command                                             | What it does                                                               |
| --------------------------------------------------- | -------------------------------------------------------------------------- |
| `make storybook`                                    | Storybook on <http://localhost:6007>                                       |
| `make storybook-agent`                              | The same on port 6107, for Claude Code ([Local profiles](#local-profiles)) |
| `pnpm --filter @solarlayout/ui test`                | Unit tests, then the stories as tests in Chromium, with axe                |
| `pnpm --filter @solarlayout/ui test --project unit` | The unit tests only                                                        |
| `pnpm --filter @solarlayout/ui lint`                | ESLint, with the package's boundary                                        |
| `pnpm --filter @solarlayout/ui typecheck`           | TypeScript, with the catalog's words and the map's tokens                  |

Storybook needs no `.env`, database, backend or sign-in. Its toolbar changes
the theme and the width (360, 768 and 1280 px). The story tests need
Playwright's Chromium, which the end-to-end tests also use.

**The map over imagery.** In Storybook the map is on the plain ground. To see
the "Over imagery" story over real imagery, start Storybook with a tile
address, key included, in `STORYBOOK_MAP_TILES`. Never write that address in a
file, and never build a Storybook for others with it set: the key is then in
the build. The simpler way is the site page in `make dev`.

**When the library is upgraded,** change its version in `pnpm-workspace.yaml`
and compare Storybook before and after, in both themes.

### Backend convention plugins

Each backend module applies 1 plugin from `backend/build-logic/`.

| Plugin                                | Gives a module                                                                                 |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `solarlayout.kotlin`                  | Kotlin on the Java 25 toolchain, warnings as errors, strict Java nullability, plus the 2 below |
| `solarlayout.testing`                 | JUnit 6 with Kotest assertions                                                                 |
| `solarlayout.quality`                 | ktlint and detekt as hard gates                                                                |
| `solarlayout.spring-boot-application` | Spring Boot and its BOM, for `bootstrap` only                                                  |
| `solarlayout.domain`                  | A context's `domain`: Kotlin and the shared kernel, nothing else                               |
| `solarlayout.application`             | A context's `application`: Kotlin; add its own `domain` and other contexts' `application`      |
| `solarlayout.adapter`                 | An adapter, `web-support`: Kotlin with Spring's plugin and the Boot BOM                        |
| `solarlayout.adapter-web`             | A context's `adapter-web`: the above, plus the API interfaces generated from its contract      |

An `adapter-web` names its contract and the package for the generated code:

```kotlin
openApiContract {
    name = "system" // contracts/system.yaml
    packageName = "com.rensaar.solarlayout.system.adapter.web.api"
}
```

## Guardrails

`make verify` runs each check below. Each fails the build; none has a
baseline or an ignore list, except the size of functions: the files that were
over the limit when it came keep the size they had, and may only shrink
([`function-limits.mjs`](function-limits.mjs)).

| Check                          | Catches                                                                                                                                                                                           | Where                                             |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Redocly                        | A contract that is invalid or breaks `recommended-strict`                                                                                                                                         | `redocly.yaml`                                    |
| Voice lint                     | A product string that breaks Rensaar Voice V1, in `web/messages/*.json` and every backend `messages/*.properties`                                                                                 | `scripts/voice-lint-catalogs.py`                  |
| Migrations                     | A change, rename or deletion of a Flyway migration that `main` already has                                                                                                                        | `scripts/check-migrations.sh`                     |
| Konsist                        | Spring, JPA or Jackson in a domain; Spring other than `@Transactional`, JPA or an adapter in an application layer; 1 context's adapter using another's; native SQL; an entity without `@TenantId` | `KonsistArchitectureTest` in `backend/bootstrap`  |
| ArchUnit, Spring Modulith      | The same layer rules on compiled classes; cycles; a context reaching into another's internals                                                                                                     | `BytecodeArchitectureTest` in `backend/bootstrap` |
| Contract tests                 | A controller whose request or response differs from its contract                                                                                                                                  | `ApiContract` in each `adapter-web` test          |
| ESLint                         | A layer import the wrong way; literal text in JSX; a hex, `rgb()`-style, px or `-[…]` value in any string                                                                                         | `web/eslint.config.mjs`                           |
| ESLint, product components     | Next.js, Clerk, the API client or `web` in `packages/ui`; a library part passed on; a written word; a raw colour or size; a style name the theme does not have; `map-base` using `site`           | `packages/ui/eslint.config.mjs`                   |
| ESLint, size of functions      | In `web` and `packages/ui`, a function of more than 150 lines of code or with a complexity over 20                                                                                                | `function-limits.mjs`                             |
| TypeScript, product components | A word that the catalog lacks; a map colour or size that the tokens do not have                                                                                                                   | `packages/ui`, `web`                              |
| 1 library version              | `web` and `packages/ui` with different copies of `@rensaar/ui`, `@rensaar/tokens`, React or the icons                                                                                             | `scripts/check-library-version.sh`                |

Each Konsist rule also runs on a planted violation in
`backend/bootstrap/src/test/resources/architecture-fixtures/`, so a rule that
stops finding anything fails its own test.

### Contracts

Change the contract first (ADR 018). Then:

1. `pnpm lint:contracts` checks it.
2. `./backend/gradlew -p backend compileKotlin` regenerates the Spring
   interfaces; the controller no longer compiles until it matches.
3. `pnpm --filter @solarlayout/api-client generate` regenerates the client;
   `pnpm install` does this too.

The web app's browser tests run against `web/e2e/mock-api.ts`, which answers
each `GET` and `POST` with its contract's 200 example.

### Browser tests

`pnpm --filter web test:e2e` runs 6 short tests in a real browser. Logic is
tested in Vitest, and whole journeys on staging. A new browser test needs a yes
from the DDD session
([ADR 060](docs/adr/060-few-browser-tests-journeys-on-staging.md)). The tests
need no `.env`, no Clerk secret and no connection
([ADR 051](docs/adr/051-browser-tests-run-without-clerk.md)):

- `web/e2e/mock-api.ts` answers for the backend, and signs the session tokens.
- `web/e2e/clerk-stand-in.ts` answers for Clerk. `signIn` sets the 2 cookies of
  a signed-in person.
- `web/e2e/test.ts` is Playwright's `test` with both in place. Import `test`
  from it, never from `@playwright/test`. It fails a test whose page asks for
  anything outside the machine. With it, `page.goto` also waits until React runs
  the page, so a test never types or clicks too early.
- The app is built into `web/.next-e2e`, with stand-in keys. Never start
  another server from that folder.

To upgrade Clerk:

1. Raise `@clerk/nextjs`, `@clerk/ui` and `@clerk/clerk-js` together, each to
   its current version.
2. Run the browser tests. When 1 asks Clerk for something new, its failure
   names the address: add the answer to `clerk-stand-in.ts`.
3. Under `make dev`, open the sign-in and the sign-up form in both themes. No
   test checks that the library's look reaches them.
4. Sign in, open the account window and sign out by hand.
5. Open a project in 2 tabs. Type in the notes in 1 tab, and sign out in the
   other. The first tab must keep the text. No test checks
   `__internal_invokeMiddlewareOnAuthStateChange` in `web/app/layout.tsx`, which
   does this.

### API explorer

Under `make dev`, <http://localhost:8080/docs/index.html> is Swagger UI over the contracts, with **Try it out** against the running backend. It shows each contract in `contracts/` as written; nothing generates a spec from the code.

- `copyContractsForApiExplorer` in `backend/bootstrap/build.gradle.kts` copies the contracts and the page (`backend/bootstrap/src/api-explorer/`) and lists every contract but `shared.yaml` in `/contracts/index.json`. A new context's contract appears without other changes.
- Swagger UI comes as a webjar, served by Spring Boot's own `/webjars/**` handling. Spring has no OpenAPI support of its own, and springdoc shows Swagger UI only alongside a spec generated from the code, so neither is used.
- It is on the `developmentOnly` configuration: `bootRun` has it and the jar does not.

### Voice lint

`pnpm lint:voice` lints every catalog string. A string that ends with `.`,
`?` or `:` is prose; any other string is a label and gets the label checks
too.

**Updating the voice linter.** On a branch: copy the new `voice_lint.py` from
`SolarLayout/claude-plugins` into `tools/voice-lint/`, then put its source
version, commit and new SHA-256 (`shasum -a 256 tools/voice-lint/voice_lint.py`)
in `tools/voice-lint/README.md` and `LINTER_SHA256` in
`scripts/voice-lint-catalogs.py`. Run `pnpm lint:voice` and fix any new
finding in the same pull request.

### Testcontainers reuse

The backend tests start 1 PostGIS container per test JVM. To keep it between
runs, turn on reuse once per machine:

```bash
echo "testcontainers.reuse.enable=true" >> ~/.testcontainers.properties
```

Without it the tests still pass; each run starts a fresh container.

## Fixtures

The confidential sample files live in the git-ignored `fixtures/private/`.
[fixtures/README.md](fixtures/README.md) describes each corpus and the copy
command that sets the folder up.

## Object storage

Uploaded files, such as PAN and OND files, go to S3. Locally that is
SeaweedFS in `compose.yaml` ([ADR 033](docs/adr/033-local-object-storage.md)),
at <http://localhost:8333>. A browser uploads straight to it through a URL the
backend signs; the backend reads the file when an import names it.

| Name                                         | Value                                                                             |
| -------------------------------------------- | --------------------------------------------------------------------------------- |
| `S3_PORT`, `S3_BUCKET`                       | `8333` and `solarlayout`. Compose creates the bucket when SeaweedFS starts        |
| `S3_ENDPOINT`, `S3_PATH_STYLE`               | `http://localhost:8333` and `true`. Left out for Amazon S3                        |
| `AWS_REGION`                                 | `us-east-1`                                                                       |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | A key pair of your choice. SeaweedFS takes it at start; the backend signs with it |

Both profiles share the bucket: keys start with the tenant's ID, and the 2
databases hold different tenants. SeaweedFS accepts uploads from the 2 local
web apps only. The storage adapter's test starts its own SeaweedFS through
Testcontainers.

## Container image

`make image` builds the backend's image, `groundmount/backend:local`, from
[`backend/bootstrap/Dockerfile`](backend/bootstrap/Dockerfile). It is for
arm64, runs as a user who is not root, has no shell, and holds no secret.
The same image starts in 2 ways:

- **With no argument, the API.** It never migrates the database.
- **With `migrate`,** it migrates the database and exits. The exit code is not
  0 when a migration fails. It needs only the database settings.

To run it against the local services, start them and build the image:

```bash
docker compose up --detach --wait && make image
```

Migrate the database, then start the API on <http://localhost:8080>. Stop
`make dev` first, because it uses the same port:

```bash
docker run --rm --env-file .env -e POSTGRES_HOST=host.docker.internal \
  -e POSTGRES_SSL_MODE=disable groundmount/backend:local migrate
```

```bash
docker run --rm --env-file .env -e POSTGRES_HOST=host.docker.internal \
  -e POSTGRES_SSL_MODE=disable \
  --add-host s3.localhost:host-gateway -e S3_ENDPOINT=http://s3.localhost:8333 \
  --cpus 1 --memory 2g -p 127.0.0.1:8080:8080 groundmount/backend:local
```

### Settings of the image

| Name                                 | Value                                                                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `POSTGRES_HOST`, `POSTGRES_PORT`     | The server. The host is `localhost` when it is not set                                                                   |
| `DATABASE_NAME`                      | The database. It is `POSTGRES_DB` when it is not set                                                                     |
| `POSTGRES_USER`, `POSTGRES_PASSWORD` | The login. On AWS the migration has a login of its own, and the API's login cannot change the schema                     |
| `POSTGRES_SSL_MODE`                  | `verify-full` in the image: the server's certificate and name are checked. `prefer` outside it                           |
| `POSTGRES_SSL_ROOT_CERT`             | In the image, the file with AWS's certificates                                                                           |
| `SPRING_FLYWAY_ENABLED`              | `false` in the image, so that the API does not migrate                                                                   |
| `SERVER_FORWARD_HEADERS_STRATEGY`    | `native` in the image: the API believes the load balancer that a request came over HTTPS, and then sends the HSTS header |

`DatabaseLoginsTest` sets up the 2 logins and shows what each may do.

### AWS's certificates

`backend/bootstrap/src/container/rds-ap-south-1-bundle.pem` holds the public
certificates that sign AWS's database servers in Mumbai. The first of them
expires in 2061. When AWS announces new ones, download the
[bundle for `ap-south-1`](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.SSL.html)
again, commit it, and deploy before the server changes its certificate:

```bash
curl -fo backend/bootstrap/src/container/rds-ap-south-1-bundle.pem https://truststore.pki.rds.amazonaws.com/ap-south-1/ap-south-1-bundle.pem
```

### Scan the image

```bash
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:0.77.0 image --scanners vuln --severity CRITICAL --ignore-unfixed --exit-code 1 groundmount/backend:local
```

A critical finding with a fix stops a deployment. Take the fixed version: a
newer release of what brings the library in, or if there is none, a version
in `libs.versions.toml` with a comment that says when to remove it. The 2 base
images in the Dockerfile are pinned by digest; a finding in one of them takes
a newer digest.

## Deployment

A push never deploys
([ADR 055](docs/adr/055-staging-before-terrain-deployed-by-a-person.md)).
To deploy, open the repository's Actions tab, choose **Deploy**, then **Run
workflow**, with the environment and the branch: any branch for `Staging`, and
`main` only for `Production`
([ADR 059](docs/adr/059-staging-deploys-from-any-branch.md)).
[`deployment.yml`](.github/workflows/deployment.yml) then, in this order:

1. checks that its settings exist and that the branch has no migration that
   `main` does not have, and asks AWS whether this commit has an image;
2. runs `make verify`, and builds the jar when there is no image;
3. builds the web app, then builds, scans and stores the image;
4. migrates the database, then deploys the API and the web app;
5. checks that both answer, with `scripts/check-deployment.sh`.

Its summary names the branch and the commit. A failure in steps 1 to 3 changes nothing that
runs. When the migration fails, the old API and web app keep running. When the
last check fails, the new version is already live: deploy a commit that works.
For Production's web app, Vercel also has **Instant Rollback**.

**Production** takes the image that ran on staging, and does not build it.
After a deployment to staging that passes, the image gets the tag
`staging-<commit>`. The job stops when the commit to deploy has no such image.
So when `main` has moved on, deploy to `Staging` again first.

**The same files are not checked twice**
([ADR 061](docs/adr/061-the-deployment-job-does-not-repeat-work.md)). When
`make verify` has passed on GitHub for exactly these files, with the same
versions of Java, Node.js and GitHub's machine, the job skips it. The summary
then links to the run that passed. To run each check again and use no cache,
tick **Use no cache, and run each check again** when you start the job.

**The commit is only in the jar of `make jar`.** Everywhere else, such as in
the tests and `make dev`, `/v1/build-info` gives a commit of 40 zeros. So a new
commit alone runs no test again. The last check of a deployment fails when the
API does not run the deployed commit.

**A branch with a new migration** does not go to staging: merge the migration
into `main` first. A branch that is older than ADR 059 has the older job, which
takes `main` only: merge `main` into the branch first.

### What a deployment needs

A person sets these once. Both environments use 1 Vercel project: Staging is
its custom environment `staging`, and Production its own `Production`.

| Where                              | What                                                                                                                                                                                    |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub, Settings, Environments     | `Staging`, and `Production` with deployment from `main` only                                                                                                                            |
| Each GitHub environment, variables | `AWS_ACCOUNT_ID`, `API_COUNT` (how many API tasks run), `VERCEL_ORG_ID` (the team's ID), `VERCEL_PROJECT_ID`. The 2 for Vercel are the same in both                                     |
| Each GitHub environment, secrets   | `VERCEL_TOKEN`, and `NPM_TOKEN` with `read:packages` only                                                                                                                               |
| Vercel                             | The project `solarlayout-groundmount`, with the root directory `web` and Node.js 26. [`web/vercel.json`](web/vercel.json) sets the rest                                                 |
| Each Vercel environment, variables | `API_BASE_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `NEXT_PUBLIC_ESRI_API_KEY`, each with its own value                                                            |
| Each Vercel environment, domain    | The web app's address for it ([ADR 056](docs/adr/056-1-aws-account-1-database-server-web-on-vercel.md)). A deployment gets the address of its environment only, and the job checks that |
| AWS                                | What the scripts in `infra/aws/` make                                                                                                                                                   |

The job signs in to AWS through GitHub's identity provider, so no AWS key is
stored. It takes the newest definition of each task on AWS and changes only the
image. The settings of the API and the migration are in that definition, so a
change of a setting is a change in `infra/aws/`, then a deployment.

### Vercel's limit on answers

A function on Vercel may answer with 4.5 MB, or with more when it streams the
answer. The review page of the largest land file, `lakhusar_input.kmz`, is
13.4 MB before compression, and each change to its draft answers with 9.5 MB.
Next.js streams both. An answer that is sent whole, such as one from a route
handler that returns JSON, has to stay under 4.5 MB.

## Clerk

Clerk is the identity provider ([ADR 008](docs/adr/008-clerk-as-identity-provider.md));
its settings are in [ADR 027](docs/adr/027-clerk-sign-up-and-session-tokens.md).
Local work uses the development instance of the SolarLayout Groundmount
application in the Clerk dashboard. `.env` holds 4 values from it:

| Name                                | Where it comes from                                                                             |
| ----------------------------------- | ----------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | API keys page, publishable key (`pk_test_…`)                                                    |
| `CLERK_SECRET_KEY`                  | API keys page, secret key (`sk_test_…`). A secret: paste it into `.env` only                    |
| `CLERK_ISSUER`                      | The Frontend API URL on the API keys page, such as `https://example-name-00.clerk.accounts.dev` |
| `CLERK_AUTHORIZED_PARTIES`          | The web app origins, comma-separated: `http://localhost:3000`                                   |

The backend checks every session token against `CLERK_ISSUER` and
`CLERK_AUTHORIZED_PARTIES`. The browser tests use none of these values
([Browser tests](#browser-tests)).

### Signing in locally

The development instance has a shared test user with a fixed code, for
people and agents alike: follow
[docs/how-to/sign-in-as-the-test-user.md](docs/how-to/sign-in-as-the-test-user.md).

## Local profiles

A person and Claude Code each run their own stack from the same checkout, at
the same time ([ADR 029](docs/adr/029-local-profiles-for-a-person-and-an-agent.md)).
`make dev` is the person's; `make dev-agent` is Claude Code's, with the
overrides in [`profiles/agent.env`](profiles/agent.env).

|                      | `make dev`                  | `make dev-agent`                           |
| -------------------- | --------------------------- | ------------------------------------------ |
| Web                  | 3000                        | 3100                                       |
| Backend              | 8080                        | 8180                                       |
| Storybook            | 6007, with `make storybook` | 6107, with `make storybook-agent`          |
| Database             | `solarlayout`               | `solarlayout_agent`, in the same container |
| Next.js build folder | `web/.next`                 | `web/.next-agent`                          |

- Both read `.env` for secrets. The profile file holds none.
- The first `make dev-agent` creates `solarlayout_agent` and Flyway migrates
  it. `make db-reset-agent` empties it; the shared volume is untouched.
- `make verify` runs beside either stack: the browser tests use ports 3210
  and 3219.
- Both stacks serve the same working tree, so an edit reloads in both.

Checked on 14 Dec 2026, with both stacks running: web on 3000 and 3100 and
backends on 8080 and 8180 all answered 200, the backends connected to
`solarlayout` and `solarlayout_agent`, and the test user signed in on 3100
was provisioned in `solarlayout_agent` only.

## Troubleshooting

| Symptom                                                                         | Cause and fix                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install`: E401 for `@rensaar/*`                                           | `NPM_TOKEN` is empty in this shell, or the token has expired. GitHub lists the token as "Expired" under Settings, Developer settings, Tokens (classic). Regenerate it and store it again (`PACKAGE-ACCESS.md`, step 2, with `-U`), then open a new terminal                                                       |
| `make dev` or `make db-reset`: "Set POSTGRES_PASSWORD in .env", or another name | `.env` is missing or a value is empty. Copy `.env.example` to `.env` and fill it in; compare it with `.env.example` after a pull                                                                                                                                                                                  |
| Compose: port 5432 already allocated                                            | Another Postgres is running. Stop it, or set another `POSTGRES_PORT` in `.env`                                                                                                                                                                                                                                    |
| `make storybook`: "Port 6007 is not available"                                  | Storybook is already running, perhaps in another terminal. Open <http://localhost:6007>, or stop it and start again. Claude Code uses 6107 ([Local profiles](#local-profiles))                                                                                                                                    |
| Gradle wrapper: "Downloading … gradle-9.9.4-bin.zip failed: timeout"            | The JVM cannot reach the download host, which `curl` may still reach. Download the zip with `curl -L`, check its SHA-256 against `distributionSha256Sum` in `gradle-wrapper.properties`, and copy it into the folder the wrapper created under `~/.gradle/wrapper/dists/gradle-9.9.4-bin/`. Run the wrapper again |
| Backend tests: "Could not find a valid Docker environment"                      | Docker is not running. Start it and check with `docker info`                                                                                                                                                                                                                                                      |
| Lint: `no-restricted-imports` with a layer message                              | An import points outward. Move the code to the right layer ([`web/CLAUDE.md`](web/CLAUDE.md))                                                                                                                                                                                                                     |
| Playwright: `Executable doesn't exist`                                          | The browser is not installed: `pnpm --filter web exec playwright install chromium`                                                                                                                                                                                                                                |
| Playwright runs against old code                                                | A server is still on port 3210 from an earlier run. Stop it                                                                                                                                                                                                                                                       |
| Styles missing for a library component                                          | `web/app/globals.css` must `@source` the library's `dist`                                                                                                                                                                                                                                                         |
