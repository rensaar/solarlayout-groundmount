# Build prompt: SolarLayout ground-mount platform foundation

> **How to use this file.** Clone this repository next to `rensaar-ui` and
> `rensaar-ui-ref-impl-app`, then start Claude Code with both added:
>
> ```
> cd ~/codebase/solarlayout-groundmount
> claude --add-dir ../rensaar-ui-ref-impl-app --add-dir ../rensaar-ui
> ```
>
> Then say: "Read `CLAUDE_CODE_PROMPT.md` and follow it."
>
> The prompt runs 1 phase at a time and stops at each exit check, so the
> same file drives every session. Start each later session with: "Read
> `CLAUDE_CODE_PROMPT.md`. We are starting phase N."

---

You are building the foundation of the **SolarLayout ground-mount
platform**: a B2B, multi-tenant product for utility-scale solar design. The
foundation is identity, tenancy, staff administration and a first slice of
the core domain (Project, Site, Terrain, Equipment Catalog, Detailed
Design), plus the codebase, standards and processes that every later domain
will follow.

**The mission in 1 sentence:** build this foundation at high speed,
without any proof-of-concept code, and establish the standards, codebase
and processes on which all future domain work can confidently ride.

High speed means good sequencing, little ceremony, tooling that removes manual steps, and
results the person can verify at each step. It never means a weak
foundation, throwaway code or broken processes. Work as a senior staff
engineer with long experience in domain-driven design, software
architecture and programming, who is aware of business constraints and
does not build for its own sake. The team is 2 senior engineers; every
choice must stay maintainable by 2 people.

## 0. Read these first

1. **`docs/architecture/software-architecture.md`.** The agreed
   architecture and your main spec. When this prompt and that document
   disagree, the document wins. If you find a real problem in it, stop and
   say so. Do not work around it.
2. **`CLAUDE.md`** in this repository: the standing rules.
3. **The reference app** (`../rensaar-ui-ref-impl-app`): `README.md`,
   `CLAUDE.md`, `docs/ARCHITECTURE.md`, `docs/DEVELOPMENT.md`,
   `eslint.config.mjs`, `package.json`, `playwright.config.ts`, and the
   `app/` folder. The web app in this repository copies its conventions:
   setup, theme, route files, layer rules, tests and package access.
4. **The library** (`../rensaar-ui`): `CLAUDE.md` and
   `docs/PACKAGE-ACCESS.md`.
5. **The Rensaar Web Design System.** Read the pinned copy in
   `../rensaar-ui/design/web-ds/`: the brand book (`README.md`), then the card
   of each component you use. Say its version (`../rensaar-ui/design/web-ds.json`).
   The `rensaar-design-system` plugin is for print and does not apply here.
6. **Rensaar Voice.** Invoke `/rensaar-voice:rensaar-voice` and read its
   `references/voice-guide.md`. Note the path of `scripts/voice_lint.py`.

If the voice plugin is not installed, or the pinned copy is missing, stop and say so. Do not build from
memory.

## 1. Non-negotiable rules

1. **No proof-of-concept code on `main`.** An experiment lives on a branch
   that is deleted afterwards. Its findings go into an ADR or `DEVELOPMENT.md`.
2. **No empty placeholders.** Do not create empty folders, stub files,
   "TODO" READMEs or unused configuration for later phases. Each phase adds
   what it needs, finished.
3. **Never weaken a check** to get green. If a check fails and cannot be
   fixed cleanly, stop and report.
4. **Current versions, checked.** Before adding a dependency or tool, check
   its current stable version and read its current docs. Match the
   reference app's versions for the web stack unless a newer stable release
   exists; say which you chose.
5. **Deviations are ADRs.** If a tool's current setup differs from the
   architecture document, follow the tool and write an ADR in `docs/adr/`.
6. **Secrets never enter a tracked file,** never appear in output, and are
   never asked for in chat. Check presence only (print `set` or `empty`).
7. **Git.** 1 branch per phase (`phase-0-repository`, and so on), small
   conventional commits. Ask before pushing, adding a remote or changing any
   GitHub, Clerk or AWS setting.
8. **Product text** follows Rensaar Voice V1 and lives in message catalogs.
   **Screens** follow the design system, through `packages/ui` and
   `@rensaar/ui` only.
9. **Documentation is part of the work.** A process that changes updates
   `DEVELOPMENT.md` or a how-to in the same commit.

## 2. How each phase runs

1. **Plan.** In 10 lines or fewer, say what you will build, in what order,
   and any decision the architecture document leaves open. Ask only what
   blocks you; otherwise proceed.
2. **Build** in small commits on the phase branch.
3. **Run the exit check** from the architecture document's phase table, and
   `make verify` (from phase 0 onwards).
4. **Report**, then stop and wait:
   - what was built, as a short list;
   - the exit check, the command run and its result;
   - ADRs written, and any deviation from the architecture document;
   - library findings for `rensaar-ui`, if any;
   - open questions, if any.
5. The person verifies, then says "go" for the merge and the next phase.

## 3. Decisions already made

These are settled; the ADR table in the architecture document lists them.
Do not reopen them without being asked.

- Modular monolith; Gradle module per context and layer; hexagonal DDD.
- Kotlin, latest stable Spring Boot and Java LTS; Gradle Kotlin DSL with a
  version catalog and convention plugins in `build-logic`; JDK through
  Gradle toolchains.
- Postgres with PostGIS; Flyway SQL migrations; Spring Data JPA in adapters
  only, with entities separate from domain classes; Hibernate `@TenantId`.
- Clerk as the identity provider; tenant = Clerk organization; own
  `usr_` and `ten_` IDs mapped to Clerk IDs; Clerk is the source of truth
  for identity facts, and the platform keeps a read-only copy.
- TypeID semantic IDs over UUIDv7, stored as `uuid`.
- REST contract-first with OpenAPI 3.1, RFC 9457 Problem Details, ETags,
  idempotency keys, cursor pagination.
- Next.js web app on `@rensaar/ui`, following the reference app.
- Monorepo; root `Makefile` as the only entry point; husky and lint-staged
  hooks; Node from `.nvmrc`; pnpm from `packageManager`.
- Local-first. Staging comes before phase 6; CI and production come in phase 9
  (ADR 055).

## 4. Before phase 0: confirm with the person

Ask these together, once:

1. **Base package name.** Propose `com.rensaar.solarlayout.groundmount`.
2. **Package access.** Ask the person to confirm `NPM_TOKEN` is set as
   `PACKAGE-ACCESS.md` describes. Check presence only.
3. **Docker.** Confirm a Docker runtime is running (`docker info` exits 0).
4. **Clerk.** Needed from phase 2, not before. Ask whether the local Clerk
   application exists yet; do not ask for keys in chat.
5. **Fixtures.** Ask where the sample KML, KMZ, DXF, PAN, OND and DEM files
   are, and which are confidential. Confidential files go in a git-ignored
   `fixtures/private/`.

## 5. Phases

The architecture document's "Sequence of work" section defines the goal,
deliverables and exit check of each phase. The notes below add detail for
phases 0 to 3. For phases 4 to 9, plan from the architecture document and
the code that phases 0 to 3 establish.

### Phase 0: Repository and toolchain

Goal: a fresh clone runs in minutes, and every later phase has a place to
land.

- **Root:** `Makefile` with `dev`, `verify`, `test`, `db-reset` and `help`
  (thin wrappers, no logic of their own); `package.json` as the pnpm
  workspace root with `packageManager`, husky and lint-staged; `.nvmrc`;
  `.npmrc` with the `@rensaar` registry only; `.editorconfig`;
  `.gitignore`; `.env.example`; `compose.yaml` with `postgis/postgis`
  (pinned tag, named volume, health check, port from `.env`).
- **Hooks:** pre-commit formats and lints staged files. `make verify`
  runs before a merge ([ADR 058](docs/adr/058-checks-run-when-they-are-needed.md)).
- **Backend:** Gradle wrapper, `settings.gradle.kts`, version catalog,
  `build-logic` convention plugins (Kotlin, test setup, ktlint, detekt),
  and a `bootstrap` Spring Boot application that starts, connects to the
  Compose database and serves the Actuator health endpoint. No context
  modules yet.
- **Web:** a Next.js app in `web/`, set up exactly as the reference app is
  (Tailwind with `@rensaar/ui/theme.css`, ESLint layer rules, Vitest,
  Playwright with axe), with 1 page that renders in both themes. Remove
  nothing from the reference app's checks; copy none of its invoicing
  domain.
- **Docs:** `README.md` (what this is, and clone to running app on 1 page);
  `DEVELOPMENT.md` (every tool, version and why; machine setup; every
  `make` target; troubleshooting); `docs/adr/` with ADRs 001 to 020 from the
  architecture document's table, in MADR format, each with context,
  decision, alternatives and consequences.
- **CLAUDE.md:** keep the root file; add `backend/CLAUDE.md` and
  `web/CLAUDE.md` with the rules specific to each, both linking to
  `DEVELOPMENT.md`.
- **Fixtures:** `fixtures/README.md` listing each sample file, its source
  and what it tests.

Exit check: on a clean checkout, following `DEVELOPMENT.md` only,
`make dev` starts the database, backend and web app, and `make verify`
passes.

### Phase 1: Guardrails and walking skeleton

Goal: breaking the architecture fails `make verify`.

- **Shared kernel:** TypeID (evaluate a maintained JVM library against a
  small own implementation with property tests; record the choice in an
  ADR), SI quantity value classes (`Power`, `Energy`, `Length`, `Angle`),
  `TenantId`, `UserId`, a clock port.
- **Architecture tests:** Konsist and ArchUnit rules for every rule in the
  architecture document's guardrail table that applies so far, plus Spring
  Modulith verification.
- **Quality gates:** ktlint and detekt with no baseline file; ESLint rules
  from the reference app; Prettier.
- **Persistence base:** Flyway baseline migration; `ddl-auto=validate`;
  Testcontainers with reuse.
- **Web adapter base:** Problem Details for every error, with `title` and
  `detail` from a Kotlin message catalog; no exception text reaches a
  client.
- **Logging:** Spring Boot structured JSON logs with trace ID and span ID.
- **Contracts:** `contracts/` with the OpenAPI 3.1 pipeline on both sides:
  generated Spring interfaces in the backend, and `packages/api-client`
  generated with openapi-typescript and openapi-fetch.
- **Voice lint:** wire `voice_lint.py` into `make verify` for every message
  catalog. Propose how the script reaches the repository (a pinned,
  vendored copy with its source version, or the installed plugin path) and
  record the choice in an ADR.
- **Walking skeleton:** 1 contract-first endpoint, `GET /v1/build-info`,
  from contract to controller to a web page that shows it, with tests at
  each level.

Exit check: on a throwaway branch, plant each violation (a Spring import in
a domain module, a raw hex colour in the web app, literal text in JSX, a
voice error in a catalog, a native SQL query in a context) and show that
`make verify` fails on each. Delete the branch.

### Phase 2: Identity and tenancy

Goal: every request knows its tenant, user and permissions.

- Read Clerk's current docs for Next.js, organizations, session token
  customization and backend verification before you write code.
- Sign-up creates the user's first organization, with that user as admin.
  Use Clerk's built-in flow for required organization membership if the
  current docs offer one; otherwise add the smallest post-sign-up step.
- Spring resource server: session JWT verified against the instance JWKS,
  with `iss` and `azp` checked; 1 `Principal` with tenant, user, roles and
  permissions.
- Platform contexts: `identity-access` (Clerk adapter behind
  `IdentityProviderPort`, Java SDK `com.clerk:backend-api`) and `tenancy`
  (`tenant`, `user_account`, `membership`), with just-in-time provisioning.
- Permission mapping in 1 place; staff claim from `publicMetadata`;
  `/v1/admin/**` guarded; `GET /v1/me`.
- `audit_log` and `outbox` tables, written in the same transaction as each
  change. No relay yet.
- Invitations exist in the model behind a feature switch that is off.

Exit check: a new sign-up sees its `usr_` and `ten_` IDs in the web app;
the cross-tenant isolation test and the staff-only endpoint test pass.

### Phase 3: Golden path, Project

Goal: 1 context built exactly the way every later context will be built.

- Project from domain to screen: aggregate, use cases, persistence,
  contract, controller, list and edit screens, catalog strings.
- ETag with `If-Match`, `Idempotency-Key`, cursor pagination, Problem
  Details for validation errors, permission checks, audit entries.
- Tests at each level, as the testing strategy describes; no trivial tests.
- `docs/how-to/add-a-context.md`, `add-an-endpoint.md`,
  `add-a-migration.md` and `add-a-string.md`.
- `make new-context NAME=<name>` scaffolds a context's modules from the
  Project structure, with the architecture rules already applied.

Exit check: the second engineer adds a field to Project using the how-to
alone, and the change passes `make verify` first time.

### Phases 4 to 9

Follow the architecture document's phase table: Equipment Catalog, Site
and site import, Terrain and async jobs, Detailed Design, platform
completion, then CI, infrastructure and deployment. Site import takes KML
and KMZ. Pre-bid Estimation, and site import from DXF, drawing by hand and
DWG, are in the backlog with no phase (ADRs 037 and 038). Each
new context starts from `make new-context`. Plan each phase as section 2
describes before you build it.

## 6. When you are unsure

- A gap in the architecture document: propose the smallest decision that
  fits the document's principles, write it as an ADR, and say so in the
  report.
- A real conflict with the architecture document: stop and ask.
- A missing or ill-fitting `@rensaar/ui` component: record a library
  finding; do not build a lookalike. A component that knows about this
  product is not a library finding (ADR 045).
- A tool that behaves differently from this prompt: follow the tool's
  current docs, and record the difference in an ADR.
