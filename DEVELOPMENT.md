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

6. **Local settings.** Copy the example and set a password of your choice for
   the local database:

   ```bash
   cp .env.example .env
   ```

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

| Target          | What it does                                                                                             | When                            |
| --------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------- |
| `make help`     | Lists the targets                                                                                        | Any time                        |
| `make dev`      | Starts the database and waits until it is healthy, then runs the backend and the web app side by side    | Daily work                      |
| `make verify`   | Prettier check, backend `check` (ktlint, detekt, tests), web lint, types, unit tests, Playwright and axe | Before a push; the hook runs it |
| `make test`     | Backend tests and web unit tests, without a browser                                                      | While working on logic          |
| `make db-reset` | Deletes the local database volume and starts an empty database                                           | To start again from nothing     |

To run one side only: `./backend/gradlew -p backend :bootstrap:bootRun` for
the backend (with the `.env` values exported) or `pnpm --filter web dev` for
the web app.

## Tools and versions

Each version was the current stable release on 14 Dec 2026. Check the current
release before changing one (`npm view <pkg> version`, Maven Central, the
tool's own site), and read its current documentation.

### Platform

| Tool                  | Version     | Pinned in                                | Why                                                                                     |
| --------------------- | ----------- | ---------------------------------------- | --------------------------------------------------------------------------------------- |
| Java                  | 25 (LTS)    | `backend/gradle/libs.versions.toml`      | Latest LTS ([ADR 003](docs/adr/003-kotlin-spring-boot-java-lts.md)); a Gradle toolchain |
| Kotlin                | 2.5.0       | `backend/gradle/libs.versions.toml`      | ADR 003                                                                                 |
| Spring Boot           | 4.2.0       | `backend/gradle/libs.versions.toml`      | ADR 003; its BOM sets the Spring, Jackson, JUnit, Testcontainers and driver versions    |
| Gradle                | 9.9.4       | `backend/gradle/wrapper/`                | Wrapper with a checksum; configuration cache and build cache on                         |
| Postgres with PostGIS | 18 with 3.6 | `compose.yaml`, `ApplicationStartupTest` | [ADR 004](docs/adr/004-postgres-with-postgis-on-rds.md); see the note below             |
| Node.js               | 26 (LTS)    | `.nvmrc`                                 | Latest LTS                                                                              |
| pnpm                  | 12.29.0     | `package.json` `packageManager`          | [ADR 021](docs/adr/021-pnpm-version-without-corepack.md)                                |

**Postgres 18 with PostGIS 3.6, not 19 with 3.7.** Production runs on Amazon
RDS (ADR 004), and local and test databases match it. On 14 Dec 2026, RDS
offers Postgres 19 only in its preview environment, and its latest documented
PostGIS for Postgres 18 is 3.6.3. Move Compose and `ApplicationStartupTest`
together when RDS supports a newer version.

### Backend build and checks

| Tool                   | Version               | Why                                                                                                   |
| ---------------------- | --------------------- | ----------------------------------------------------------------------------------------------------- |
| ktlint (ktlint-gradle) | 1.8.0 (plugin 15.0.1) | Code style, `ktlint_official`, as a hard gate                                                         |
| detekt                 | 1.23.8                | Static analysis with its default rules, as a hard gate, no baseline file                              |
| JUnit                  | 6.1.3                 | Test platform, matching Spring Boot's BOM                                                             |
| Kotest assertions      | 6.2.7                 | Readable assertions ([testing strategy](docs/architecture/software-architecture.md#testing-strategy)) |
| Testcontainers         | 2.0.5                 | Real Postgres with PostGIS in tests, through Spring Boot's service connections                        |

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

| Tool                               | Version        | Note                                                                                                  |
| ---------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------- |
| Next.js, `eslint-config-next`      | 16.5.1         | As the reference app                                                                                  |
| React                              | 19.3.1         | As the reference app                                                                                  |
| `@rensaar/ui`, `@rensaar/tokens`   | ^1.5.0, ^1.0.5 | From GitHub Packages only ([ADR 019](docs/adr/019-rensaar-ui-and-voice-enforced.md))                  |
| Tailwind CSS                       | 4.3.5          | With `@rensaar/ui/theme.css`                                                                          |
| TypeScript                         | 6.0.3          | 7.0.2 exists, but `typescript-eslint` (through `eslint-config-next`) supports only versions below 6.1 |
| ESLint                             | 10.17.0        | The reference app's rules, layer boundaries included                                                  |
| Vitest                             | 5.1.2          | Unit tests for view logic; an empty run passes until the first test file exists                       |
| Playwright, `@axe-core/playwright` | 1.66.0, 4.14.1 | 3 widths (360, 768, 1280 px) in both themes                                                           |
| Prettier                           | 3.10.3         | The whole repository except the backend, which ktlint formats                                         |
| husky, lint-staged                 | 9.1.7, 17.7.0  | Git hooks, as in `rensaar-ui`                                                                         |
| lucide-react                       | 1.91.0         | Icons, through the library's `Icon` wrapper                                                           |

pnpm installs no release younger than 1 day (`minimumReleaseAge`). The
`@rensaar/*` packages are exempt in `pnpm-workspace.yaml`, as in the
reference app.

## Editor setup

VS Code and Cursor read the shared settings in `.vscode/`, which recommend the
extensions below, format with Prettier on save and point ESLint at `web/`.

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

Kotlin files are not formatted on save: ktlint formats them in the
pre-commit hook, and the language server's formatter can disagree with it.

## Git hooks

`pnpm install` installs the hooks through husky.

| Hook         | Runs                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------ |
| `pre-commit` | lint-staged: Prettier on staged files, ESLint on staged web files, ktlint format on Kotlin |
| `pre-push`   | `make verify`                                                                              |

Never bypass a hook with `--no-verify`. A failing check is fixed, not
skipped (`CLAUDE.md`, "Never weaken a check").

## Repository layout

| Path                 | Holds                                                                                                                               |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `Makefile`           | The entry points                                                                                                                    |
| `compose.yaml`       | Local Postgres with PostGIS                                                                                                         |
| `backend/`           | The Gradle build: `build-logic/` (convention plugins), `bootstrap/` (the Spring Boot app). [`backend/CLAUDE.md`](backend/CLAUDE.md) |
| `web/`               | The Next.js app. [`web/CLAUDE.md`](web/CLAUDE.md)                                                                                   |
| `docs/architecture/` | The architecture document                                                                                                           |
| `docs/adr/`          | 1 file per settled decision                                                                                                         |
| `fixtures/`          | Sample files for the parsers. [fixtures/README.md](fixtures/README.md)                                                              |

The architecture's other folders (`contracts/`, `packages/api-client/`,
`shared-kernel/`, `contexts/`, `docs/how-to/`) arrive with the phase that
first needs them.

### Backend convention plugins

Each backend module applies 1 plugin from `backend/build-logic/`.

| Plugin                                | Gives a module                                                                                 |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `solarlayout.kotlin`                  | Kotlin on the Java 25 toolchain, warnings as errors, strict Java nullability, plus the 2 below |
| `solarlayout.testing`                 | JUnit 6 with Kotest assertions                                                                 |
| `solarlayout.quality`                 | ktlint and detekt as hard gates                                                                |
| `solarlayout.spring-boot-application` | Spring Boot and its BOM, for `bootstrap` only                                                  |

## Fixtures

The confidential sample files live in the git-ignored `fixtures/private/`.
[fixtures/README.md](fixtures/README.md) describes each corpus and the copy
command that sets the folder up.

## Troubleshooting

| Symptom                                                              | Cause and fix                                                                                                                                                                                                                                                                                                     |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install`: E401 for `@rensaar/*`                                | `NPM_TOKEN` is empty in this shell, or the token has expired. GitHub lists the token as "Expired" under Settings, Developer settings, Tokens (classic). Regenerate it and store it again (`PACKAGE-ACCESS.md`, step 2, with `-U`), then open a new terminal                                                       |
| `make dev` or `make db-reset`: "Set POSTGRES_PASSWORD in .env"       | `.env` is missing or a value is empty. Copy `.env.example` to `.env` and fill it in                                                                                                                                                                                                                               |
| Compose: port 5432 already allocated                                 | Another Postgres is running. Stop it, or set another `POSTGRES_PORT` in `.env`                                                                                                                                                                                                                                    |
| Gradle wrapper: "Downloading … gradle-9.9.4-bin.zip failed: timeout" | The JVM cannot reach the download host, which `curl` may still reach. Download the zip with `curl -L`, check its SHA-256 against `distributionSha256Sum` in `gradle-wrapper.properties`, and copy it into the folder the wrapper created under `~/.gradle/wrapper/dists/gradle-9.9.4-bin/`. Run the wrapper again |
| Backend tests: "Could not find a valid Docker environment"           | Docker is not running. Start it and check with `docker info`                                                                                                                                                                                                                                                      |
| Lint: `no-restricted-imports` with a layer message                   | An import points outward. Move the code to the right layer ([`web/CLAUDE.md`](web/CLAUDE.md))                                                                                                                                                                                                                     |
| Playwright: `Executable doesn't exist`                               | The browser is not installed: `pnpm --filter web exec playwright install chromium`                                                                                                                                                                                                                                |
| Playwright runs against old code                                     | A server is still on port 3200 from an earlier run. Stop it                                                                                                                                                                                                                                                       |
| Styles missing for a library component                               | `web/app/globals.css` must `@source` the library's `dist`                                                                                                                                                                                                                                                         |
