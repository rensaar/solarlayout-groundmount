# SolarLayout ground-mount: software architecture

14 Dec 2026 · Arun Patra

This file is the source of truth for the architecture. Change it by pull request, together with an ADR in `docs/adr/` for every new or changed decision.

## Purpose, scope and status

This document sets the technical foundation of the Rensaar platform: a B2B, multi-tenant product for renewable energy design (solar, wind, BESS, EMS). It records the architecture and the decisions behind it, so that every later business domain is added the same way.

**In scope for the first release:**

- Platform capabilities: identity, tenancy, roles, internal staff administration, audit, entitlement checks.
- A first slice of the core domain: Project, Site (with terrain), Equipment Catalog and Detailed Design. Pre-bid Estimation is in the backlog ([ADR 037](../adr/037-detailed-design-before-pre-bid-estimation.md)).
- The engineering system: module structure, persistence, API standards, testing, CI guardrails, environments.

**Out of scope, decided later:** compliance targets, availability targets (SLO, RPO, RTO), the observability vendor, the container orchestrator choice between ECS and EKS, rate limiting, enterprise SSO and MFA.

**Status:** draft for review by the 2 platform engineers. Decisions in the ADR section are accepted unless marked otherwise.

## Goals, principles and non-negotiables

The goal is a platform that is hard to degrade by design: the build fails before a bad structure reaches main. Rigour comes from tooling, not ceremony, because the team is 2 senior engineers.

**Non-negotiables:**

1. Domain-driven design, from the first commit.
2. Hexagonal architecture: the domain depends on nothing; adapters depend on ports.
3. Clean, readable code. No proof-of-concept code on main.
4. Every decision that leads to tangled code, poor testability, poor performance or a known anti-pattern is stopped in review or by the build.
5. Fast, lean CI.
6. Tests that prove logic. No tests of trivial getters, labels or framework behaviour.
7. Every product surface follows Rensaar Voice V1 and the Rensaar Web Design System, through the `rensaar-ui` library.

**Working principles:**

- **A modular monolith, not microservices.** 1 deployable application, split into modules with enforced boundaries.
- **Clerk is infrastructure, not the system of record for the product.** The platform keeps its own users, tenants and memberships.
- **Ready for full B2B, built gradually.** The model supports many users per tenant from day one; the first release runs with 1 admin user per tenant.
- **Capabilities, not processes.** Pre-bid and detailed design are independent capabilities. The platform does not encode a bid process.
- **Replaceable vendors, within reason.** Clerk and AWS sit behind ports. A switch is a project, not a rewrite, and not a push-button change.

## System context

The platform is 1 backend and 1 web app on AWS, with Clerk for identity. Every caller reaches the backend with a token it verifies, and the backend alone talks to the database, files, queues and elevation sources.

```mermaid
flowchart TB
  people["Customer users and staff<br/>Browser"]
  clerk["Clerk<br/>Identity provider"]
  web["Web app<br/>Next.js, TypeScript, @rensaar/ui"]
  partners["Partner apps and scripts<br/>OAuth apps, API keys"]
  backend["Platform backend<br/>Kotlin, Spring Boot, modular monolith<br/>Amazon ECS on Fargate"]
  db[("RDS Postgres<br/>with PostGIS")]
  s3["Amazon S3<br/>Files and DEMs"]
  mq["SQS and SNS<br/>Jobs and events"]
  elev["Elevation sources<br/>Copernicus, SRTM"]
  people -- HTTPS --> web
  people -- "Sign-in and session tokens" --> clerk
  web -- "REST with bearer token" --> backend
  partners -- "OAuth token or API key" --> backend
  backend <-- "JWKS, Backend API, webhooks" --> clerk
  backend --> db
  backend --> s3
  backend --> mq
  backend --> elev
```

The web app never calls Clerk's Backend API or the database; partners and scripts never see the web app.

## Bounded contexts and context map

The first release has 5 core contexts and 5 platform contexts. A sixth core context, Pre-bid Estimation, is in the backlog ([ADR 037](../adr/037-detailed-design-before-pre-bid-estimation.md)). Core contexts reference each other by ID only; anti-corruption layers (ACL) translate every external format at the edge.

The context map, its relationships and its open questions are in [docs/domain/context-map.md](../domain/context-map.md), the 1 copy that this document and the domain models share ([ADR 036](../adr/036-domain-models-as-mermaid-in-markdown.md)). Each context's model is in `docs/domain/<context>/`, written and agreed before its code.

Pre-bid Estimation and Detailed Design both reference Project and pin Equipment Catalog revisions, and neither references the other. Future domains (Resource Assessment, Layout, Energy Yield, BESS, EMS) join as new core contexts in the same way.

## Module and code structure

The backend is a Gradle multi-module build with 1 module group per bounded context, and 4 layers inside each. The build enforces the direction of every dependency.

```text
platform-backend/
  build-logic/                  convention plugins: Kotlin, detekt, ktlint, test setup
  shared-kernel/                IDs (TypeID), quantities (SI), TenantId, time, Result types
  contexts/
    project/
      domain/                   pure Kotlin: aggregates, value objects, domain events
      application/              use cases, inbound and outbound ports, transactions
      adapter-web/              REST controllers, DTOs, Problem Details mapping
      adapter-persistence/      JPA entities, repositories, mappers, Flyway scripts
    site/  terrain/  equipment-catalog/  prebid-estimation/  detailed-design/
    identity-access/  tenancy/  administration/  audit/  entitlements/
  bootstrap/                    Spring Boot application, wiring, configuration
```

**Dependency rules (checked by `make verify`):**

| Layer       | May depend on                     | Must not depend on                |
| ----------- | --------------------------------- | --------------------------------- |
| domain      | shared-kernel, Kotlin stdlib, JTS | Spring, JPA, Jackson, any adapter |
| application | domain, shared-kernel             | Spring web, JPA, adapters         |
| adapter-\*  | application, domain               | another context's adapters        |
| bootstrap   | everything                        | nothing depends on it             |

- **Between contexts:** a context calls another only through that context's published application API or domain events. No context reads another context's tables.
- **Spring in the application layer:** none. Use cases are plain classes that bootstrap wires; transactions and the tenant scope are ports (ADR 026).
- **Shared kernel:** small and stable. A type enters it only when 3 or more contexts need it and it has no business rules of its own context.
- **Monorepo:** the backend, the Next.js app and the OpenAPI contracts live in 1 repository. The TypeScript API client is generated from the contracts in the build.

## Core domain model

The first slice has 5 core contexts. Pre-bid Estimation is in the table too, and is in the backlog ([ADR 037](../adr/037-detailed-design-before-pre-bid-estimation.md)). Each aggregate references others by ID only, and every aggregate carries its `TenantId`, except global catalog items.

| Context                             | Aggregate                                                 | Key contents                                                                                                                                                                                                                                                                                                                                                          | Rules                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project                             | `Project` (`prj_`)                                        | name, description, notes; a contract with a kind and the contracted capacity in W AC at the point of interconnection ([ADR 047](../adr/047-a-project-has-a-contract.md)); active, archived or deleted ([ADR 046](../adr/046-archive-then-delete-a-project.md))                                                                                                        | 1 project has 0 or 1 site that is not removed ([ADR 040](../adr/040-site-has-its-own-identity.md), [ADR 049](../adr/049-a-site-can-be-removed.md)).                                                                                                                                                                                                                             |
| Site                                | `Site` (`site_`), `SiteRevision` (by `SiteId` and number) | a revision holds 1 or more plots, and obstacles by type (tree, building, water body, stream, canal, road, transmission line, other), each from a file or added by hand; a tree with a height in m, and as a point with a canopy width in m; a building or other with an area, with a height in m; and a transmission line with a voltage. A site is active or removed | At most 1 site per project that is not removed. A removed site keeps its revisions, and a site that a design uses is not removed ([ADR 049](../adr/049-a-site-can-be-removed.md)). A revision never changes. The domain holds which facts an obstacle takes and where they start. Geometry stored in WGS84 (EPSG:4326). Setbacks belong to the design; Site gives the defaults. |
| Site import (anti-corruption layer) | `SiteImport` (`simp_`)                                    | a draft from an uploaded KML or KMZ file, or from the current revision, where obstacles are added by hand, changed and removed                                                                                                                                                                                                                                        | The user reviews the draft and confirms it, which makes the next site revision. DXF, drawing plots by hand and DWG come later ([ADR 038](../adr/038-site-import-takes-kml-and-kmz-first.md)).                                                                                                                                                                                   |
| Terrain                             | `TerrainModel` (`terr_`)                                  | DEM reference in S3, source, resolution, vertical datum, derived slope and aspect                                                                                                                                                                                                                                                                                     | Source priority: user survey, then Copernicus DEM GLO-30, then SRTM or NASADEM.                                                                                                                                                                                                                                                                                                 |
| Equipment Catalog                   | `PvModule` (`modl_`), `Inverter` (`invrt_`)               | immutable spec revisions; the original PAN or OND file kept in S3                                                                                                                                                                                                                                                                                                     | Global items owned by staff; tenant items owned by a tenant, optionally copied from a global item. Archive only, never delete.                                                                                                                                                                                                                                                  |
| Pre-bid Estimation                  | `Scenario` (`scen_`)                                      | mounting type (fixed tilt, tracker), inverter topology (string, central), pinned equipment revisions                                                                                                                                                                                                                                                                  | Parallel alternatives, editable, compared side by side.                                                                                                                                                                                                                                                                                                                         |
| Detailed Design                     | `DesignRevision` (`drev_`)                                | numbered revisions (Rev A, Rev 0, Rev 1), free equipment choice                                                                                                                                                                                                                                                                                                       | An issued revision is frozen.                                                                                                                                                                                                                                                                                                                                                   |

**Decisions inside the model:**

- **Pre-bid and detailed design are separate contexts.** Both reference `ProjectId` and neither knows the other. Any user can work in either. There is no persona, no "winning bid" and no promotion from scenario to revision. A user who wants to reuse a scenario looks it up and re-enters it.
- **Equipment revisions are pinned.** A scenario or design revision pins a spec revision, so a later edit to the equipment never changes an existing design. An archived item stays readable for every design that pins it.
- **Site revisions are pinned.** Each confirmed change to the land makes the next site revision, and a design pins 1. A plot or an obstacle keeps its ID when it is corrected ([ADR 039](../adr/039-immutable-site-revisions-pinned-by-designs.md)). The agreed model is in [docs/domain/site](../domain/site/README.md).
- **Terrain is its own context** behind an `ElevationSourcePort`. Each DEM is clipped to the site bounding box plus a buffer and stored as a Cloud-Optimized GeoTIFF in S3. The vertical datum (EGM2008 or the WGS84 ellipsoid) is always recorded, because mixing them shifts heights by tens of metres. Slope and aspect are computed in an asynchronous job.
- **The UI shows the terrain source.** A 30 m satellite DEM measures surface height, including trees and buildings, to within a few metres. It suits pre-bid work; detailed design should use a survey.
- **Satellite imagery is a map base layer in the frontend,** not domain data.
- **Later contexts** follow the same pattern: Resource Assessment (weather and irradiance from PVGIS, NASA POWER or Solargis, each behind its own anti-corruption layer), Layout, Energy Yield, BESS, EMS.

## Identity, tenancy and access

Clerk authenticates people and machines. The platform owns its users, tenants and memberships, and Clerk remains the single source of truth for identity facts.

### Tenants and users

- **Tenant = a Clerk organization.** Each tenant has its own ID (`ten_`) mapped once to the Clerk org ID (`tenant.idp_ref`). Each user has its own ID (`usr_`) mapped once to the Clerk user ID (`user_account.idp_ref`).
- **Signup creates the first org.** A self-signup user gets a new tenant and becomes its admin. There are no personal accounts outside a tenant.
- **More users join only by invitation.** Invitations are in the model now and switched off by a feature switch. Users cannot create additional orgs. The org switcher appears only for a user in 2 or more orgs.
- **Tenant roles:** admin and member, Clerk's built-in organization roles ([ADR 034](../adr/034-admin-and-member-roles-only.md)).

### The local copy of identity data

- **Clerk owns** name, email, memberships and roles. Clerk's profile and org screens change Clerk directly, so it must be the master. Avatars stay in Clerk as URLs.
- **The platform keeps a read-only copy** in `user_account`, `tenant` and `membership`. Application code never edits these rows directly. A change goes to Clerk through the `IdentityProviderPort`, and the copy updates from Clerk.
- **Sync uses 3 mechanisms:** Clerk webhooks (main path, verified with Svix, idempotent, events older than `idp_updated_at` dropped), just-in-time provisioning on the first request from an unknown user or org, and a nightly reconciliation job.
- **Authorization never reads the copy.** Roles and tenant come from the token on every request, so a stale copy cannot grant access.

### Authorization

- **Checks use permissions, never roles or ownership.** Code checks `project:create`, `revision:issue`, `equipment:manage` and similar. A mapping in 1 place turns roles into permissions. In the first release the single admin holds them all.
- **The tenant comes from the token** (`org_id`), never from a path or query parameter.
- **Every record carries `created_by` and `updated_by`** (`usr_`) from day one.

### Internal staff

- **Staff role** is app-level: `platformRole: "staff_admin"` in Clerk user `publicMetadata`, set only by the backend and exposed as a session token claim. Staff are not modelled as a tenant.
- **Admin API** lives under `/v1/admin/**` with its own authorization rules. Admin screens sit in their own Next.js route group; hiding them in the UI is not the control.
- **Staff accounts** are limited to the company email domain. Every staff action is audited.
- **View as tenant** uses Clerk actor (impersonation) tokens and is recorded in the audit log.
- **MFA for staff** is deferred.

### Machine and partner access

| Caller                            | Mechanism                                                                    | Verification in Spring                                          |
| --------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------- |
| The web app                       | Clerk session token (JWT, about 60 s life)                                   | Local, against the instance JWKS; `iss` and `azp` checked       |
| Partner apps acting for a user    | Clerk OAuth application access token (JWT), with scopes and a consent screen | Local, against JWKS                                             |
| Customer scripts and integrations | Clerk org-scoped API key                                                     | Call to Clerk `POST /api_keys/verify`, result cached 30 to 60 s |

All 3 produce the same `Principal` (tenant, subject, scopes), so the domain never sees how a caller signed in. Only API keys with backend-issued scopes are accepted. Clerk OAuth refresh tokens do not expire, so revocation is part of the partner offboarding procedure.

## Data and persistence

Postgres on Amazon RDS, with PostGIS, holds all product data in 1 shared schema. Every tenant table has a `tenant_id` column, and isolation is enforced in the persistence layer and by the build.

### Tenant isolation

- **Hibernate `@TenantId`** on every tenant-owned JPA entity adds the tenant filter to every query and sets the tenant on every insert.
- **A build rule fails** when a persistence entity has no tenant ID and is not explicitly marked global. Global tables in the first release: the staff-owned equipment catalog, plans and entitlements.
- **Native SQL is banned** outside 1 allowlisted read adapter, because it bypasses the Hibernate filter.
- **Staff cross-tenant reads** go through a separate, explicitly named read path, never through the normal repositories.
- **An integration test proves** that tenant A cannot read or write tenant B's data, for every repository.
- **Row-level security is not used now.** It can be added later without code changes.

### ORM and migrations

- **Spring Data JPA (Hibernate)** only inside `adapter-persistence`. JPA entities are separate classes from domain aggregates, with explicit mappers. The `kotlin-jpa` and `allopen` plugins apply to adapter modules only.
- **Hibernate Spatial** maps PostGIS geometry in the Site adapter.
- **Flyway** with versioned SQL scripts, 1 migration history for the whole database. Scripts never change after merge. `ddl-auto` is `validate` in every environment.
- **Optimistic locking:** a `version` column on every aggregate root, exposed to the API as an ETag.

### IDs

- **TypeID format:** a type prefix and a UUIDv7 in base32, for example `prj_01jf8x5k2m3n4p5q6r7s8t9v0w`. UUIDv7 is time-ordered, which keeps indexes compact.
- **Domain:** 1 Kotlin `@JvmInline value class` per ID type, so passing the wrong ID does not compile.
- **Database:** native `uuid` columns. The prefix is added and checked at the edges by Jackson and Spring converters and by OpenAPI patterns.
- **Prefixes avoid Clerk's own** (`user_`, `org_`): the platform uses `usr_` and `ten_`.

### Units and time

- **SI internally**, as Kotlin value classes: `Power` in W, `Energy` in Wh, lengths in m, angles in degrees. Display units (kWp, MWac, MWh) exist only at the edges. No JSR-385 dependency.
- **All timestamps in UTC** (`timestamptz`, `Instant`). A site carries its IANA time zone for local-time display and solar calculations.

### Audit and events

- **Audit log:** every state change and every staff action, with tenant, actor, impersonator if any, action, target and time. Append-only, kept indefinitely for now. Tenants cannot see their log in the first release; a staff switch can enable it later.
- **Transactional outbox:** domain events are written to an `outbox` table in the same transaction as the change, then published asynchronously. The audit log and integration events both read from it.

## REST API standards

The API is contract-first: the OpenAPI 3.1 document is written and reviewed before the controller, and both the server stubs and the TypeScript client are checked against it by `make verify`.

| Topic                 | Standard                                                                                                                                                                                                                                        |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Resources             | Plural nouns, nested at most 1 level (`/v1/projects/{projectId}/scenarios`). Actions that are not CRUD use a sub-resource (`/v1/design-revisions/{id}/issue`).                                                                                  |
| Versioning            | Major version in the path (`/v1`). Additive changes within a version; a breaking change means `/v2`, from the first deployment or outside client on ([ADR 048](../adr/048-v1-may-break-until-first-client.md)).                                 |
| Errors                | RFC 9457 Problem Details (`application/problem+json`) through Spring `ProblemDetail`. `type` is a stable URI per error; `title` and `detail` come from the Kotlin message catalog and follow Rensaar Voice. No exception text reaches a client. |
| Validation            | 422 with a field-level list in the Problem Details `errors` extension.                                                                                                                                                                          |
| Concurrency           | `ETag` on every aggregate; `If-Match` required on `PUT`, `PATCH` and `DELETE`; 412 on a mismatch.                                                                                                                                               |
| Idempotency           | `Idempotency-Key` header accepted on every `POST` that creates; replays return the first response.                                                                                                                                              |
| Pagination            | Cursor based (`cursor`, `limit`, default 50, maximum 200), with a `next` link. A list that a page shows whole comes in 1 read ([ADR 052](../adr/052-calls-and-database-reads-stay-fixed.md)).                                                   |
| Filtering and sorting | Explicit, documented query parameters per resource. No generic query language.                                                                                                                                                                  |
| IDs                   | TypeID strings only; the API never exposes a raw UUID or a database key.                                                                                                                                                                        |
| Time and units        | ISO 8601 UTC timestamps. Quantities as objects with SI values, for example `{"value": 2400000, "unit": "W"}`.                                                                                                                                   |
| Admin API             | `/v1/admin/**`, separate OpenAPI tag, staff permission required.                                                                                                                                                                                |
| Security headers      | HSTS, `X-Content-Type-Options`, strict CORS limited to the web app origins.                                                                                                                                                                     |

Rate limiting and an API gateway are deferred until partner access opens.

## Async work, files and integration on AWS

Asynchronous work runs on AWS managed services behind ports, fed by the transactional outbox. No self-managed broker is introduced.

- **Outbox relay:** a scheduled publisher reads unpublished outbox rows and sends them to Amazon SNS topics (fan-out) or SQS queues (work items). Delivery is at least once, so every consumer is idempotent.
- **Jobs:** long work (DEM fetch and clipping, slope and aspect, file parsing, future yield and layout runs) is a job record plus an SQS message. Job status is exposed through the API, and the UI polls it.
- **Files:** uploads go straight to Amazon S3 through presigned URLs, scoped by tenant prefix. The API stores only the object key, checksum, size and type. Originals (KML, KMZ, DXF, PAN, OND, surveys) are kept for provenance.
- **Inbound integrations:** Clerk webhooks arrive at 1 endpoint, are verified with the Svix library, and are processed idempotently.
- **Outbound integrations:** Clerk Backend API through the Java SDK `com.clerk:backend-api`, behind `IdentityProviderPort`, with retries, backoff on HTTP 429 and a circuit breaker (Resilience4j). Elevation sources behind `ElevationSourcePort`.
- **Library:** the AWS SDK for Java 2 behind an `ObjectStorage` port for S3, until Spring Cloud AWS has a stable release for Spring Boot 4 (ADR 033); Spring Cloud AWS for SQS and SNS. Amazon EventBridge is the option if cross-system routing rules grow.

## Frontend, rensaar-ui, voice and visual design

The web app is Next.js in TypeScript and builds every screen from this repository's `packages/ui` and from `@rensaar/ui` and `@rensaar/tokens`, published from the `rensaar-ui` repository to GitHub Packages. `packages/ui` is built from `@rensaar/ui`, so that library is the only route by which the Rensaar Web Design System reaches the product, so the app is compliant from day one and a major release of `rensaar-ui` restyles every Rensaar app at once.

### Application structure

- **Reference:** `rensaar-ui-ref-impl-app` is the template for project setup, providers, theming, routes and tests. The web app copies its conventions: Tailwind CSS with `@rensaar/ui/theme.css`, `loading.tsx` and `error.tsx` on every route (`not-found.tsx` where a route takes an ID), Playwright with axe at 360, 768 and 1280 px in both themes, and its ESLint layer rules.
- **Business rules live in the backend only.** The web app keeps the reference app's layering (`app` and `components`, `server`, `application`, `infrastructure`), but its `infrastructure` is the generated API client and its `application` holds only view logic. No domain rule is duplicated in TypeScript.
- **Package access:** `@rensaar/*` come only from GitHub Packages, set up as the library's `PACKAGE-ACCESS.md` describes. The repository `.npmrc` names the registry only; the token lives in each engineer's `~/.npmrc`.
- **Route groups:** customer app and staff admin in separate route groups. Admin code is never shipped to customer routes.
- **API access:** only through the TypeScript client generated from the OpenAPI contracts. The session token comes from `getToken()` per request and is never cached.
- **Light and dark themes** on every screen from the first release.

### Visual design rules

- **Only `@rensaar/ui` components and theme utilities.** Lint bans other UI kits (MUI, shadcn, Chakra and similar), hex, rgb and px values, arbitrary Tailwind values (`-[...]`), ad-hoc font families and inline style colours, through the library's own ESLint preset (ADR 035).
- **Clerk's components** take their look from the library's `clerkAppearance`. Nothing about them is styled in the app.
- **Icons** only through the library's Lucide wrapper.
- **Product components** know about this product, such as the site map. They are built from `@rensaar/ui` components and live in `packages/ui`, never in the library (ADR 045).
- **A missing or ill-fitting library component** is not rebuilt as a lookalike here: it is recorded as a library finding and fixed in `rensaar-ui`, as the reference app's process describes.
- **New tokens, and new components for the library,** start in the design system artifact, then `rensaar-ui`, never in the app.
- **Version:** `@rensaar/ui` and `@rensaar/tokens` are pinned, and upgrades arrive by reviewed pull request. A major version of the library is a deliberate, reviewed restyle.

### Voice rules

- **Rensaar Voice V1 applies to every product surface:** UI text, API error messages, emails, generated reports and PDFs, and any in-app assistant.
- **No hard-coded text.** Every product string lives in a message catalog, in Next.js and in Kotlin. A lint rule bans literal text in JSX.
- **The voice linter runs in `make verify`** on every catalog: `voice_lint.py --labels` for labels, prose mode for longer text. The build fails on any error.
- **1 formatting module per stack** (TypeScript, Kotlin) for amounts (`₹ 4,82,500`), units (`2.4 MWp`, `5 m`), dates (`12 Dec 2026`) and percentages. Direct `Intl` or `toLocaleString` calls are banned outside it.
- **In-app assistant:** if one is added, its system prompt carries the voice guide's runtime block unchanged.

### Instructions for engineers and AI tools

- The rules for [product surfaces](../../.claude/rules/product-surfaces.md) and the `CLAUDE.md` of the web app state: use `/rensaar-voice:rensaar-voice` for any product text; read the Rensaar Web Design System (the copy pinned in `rensaar-ui`) for any UI work; run `/rensaar-voice:check` and compare changed screens with the design system's cards before a pull request.
- The pull request template's definition of done: voice lint at 0 errors, screens match the design system's cards, both themes checked, no new colours or tokens.

## Security and observability baseline

Security and observability are built into the first release through standard Spring and AWS mechanisms, not custom frameworks.

**Security:**

- Spring Security OAuth2 resource server; 1 authentication provider per token type, producing 1 `Principal`.
- Each application use case declares the permission it needs, by name, never by role, and checks it in plain code before it runs (ADR 026).
- Secrets (`CLERK_SECRET_KEY`, webhook secret, database credentials) in AWS Secrets Manager, with separate values per environment. No secret in a repository or an image.
- The deployment job scans the container image with Trivy, which also covers the backend's libraries. A critical finding with a fix stops the job, and one without a fix is listed in the job's summary. A scan of the web app's packages and of licences is open ([issue 1](https://github.com/rensaar/solarlayout-groundmount/issues/1)).
- Database credentials for the application role cannot alter schema. Flyway runs with a separate migration role.
- Encryption at rest for RDS and S3; TLS everywhere.

**Observability:**

- Structured JSON logs (Logback), each line with trace ID, span ID, tenant ID and user ID, and the project ID once it is known. 1 line per request gives its route, status, problem code and time, and an import logs when it starts to read a file and when it has read it. No personal data or tokens in logs, and nothing that a customer wrote: IDs and codes, never a name or the message of an exception.
- Micrometer metrics and OpenTelemetry traces, exported over OTLP so the backend vendor can be chosen later.
- Health and readiness endpoints from Spring Boot Actuator; management endpoints not exposed publicly.
- Correlation ID propagated from the web app through the API, outbox messages and jobs.

## Testing strategy

Every test must fail for a reason a user or the business would care about. Tests are placed where the logic is, and the domain carries most of them.

| Level                                | What it proves                                                                                                                                                            | Tools                                     | Runs                             |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------- |
| Domain                               | Business rules, invariants, value object behaviour, state transitions                                                                                                     | JUnit 5, Kotest assertions, no Spring     | Every build, milliseconds        |
| Application                          | Use case orchestration, permission checks, events emitted                                                                                                                 | Fakes for outbound ports, no Spring       | Every build                      |
| Persistence adapter                  | Mapping, queries, tenant isolation, Flyway scripts                                                                                                                        | Testcontainers Postgres with PostGIS      | Every build, for changed modules |
| Web adapter and contract             | Requests and responses match the OpenAPI contract; Problem Details shapes; authorization per endpoint                                                                     | Spring `@WebMvcTest`, contract validation | Every build, for changed modules |
| Integration (anti-corruption layers) | Parsers for KML, KMZ, DXF, PAN, OND, DEM sources; Clerk adapter                                                                                                           | Recorded sample files, WireMock for Clerk | Every build, for changed modules |
| End to end                           | Whole journeys: signup to first project, site import, scenario, revision issue, staff view as tenant (ADR 060)                                                            | A person, on staging                      | Before a release                 |
| Frontend                             | Logic in hooks and formatters; 6 browser tests that the key pages open, save and stay accessible (axe), with stand-ins for the backend, Clerk and Esri (ADR 051, ADR 060) | Vitest, Playwright, axe                   | Every build for changed packages |

**Rules:**

- **No tests of trivial code:** getters, data classes, mappers without logic, framework behaviour, UI label text or snapshot tests of markup.
- **Mutation testing** (Pitest) on domain modules only, run by hand, to prove that tests detect broken logic.
- **Test data builders** per aggregate, in a test fixtures source set; no shared mutable fixtures.
- **Flaky tests are fixed or deleted** within 1 working day; no retry-until-green in CI.
- **Stress tests** ask how fast or how large, not whether the result is right. They run by hand on the local machine, never in CI ([ADR 062](../adr/062-stress-tests-run-by-hand.md), [Run a stress test](../how-to/run-a-stress-test.md)).
- **Architecture tests** (next section) are part of the test suite and fail the build.

## Guardrails and CI

The build, not memory or goodwill, keeps the architecture intact. Each rule below fails `make verify` when broken, stops the deployment job, and fails the pull request once CI exists (ADR 055).

| Guardrail                                                                              | Enforced by                                                                              |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Layer and context dependency direction                                                 | Gradle module dependencies, Konsist and ArchUnit tests, Spring Modulith verification     |
| No Spring, JPA or Jackson in domain modules                                            | Konsist import allowlist                                                                 |
| Every persistence entity has a tenant ID or is marked global                           | Konsist rule                                                                             |
| No native SQL outside the allowlisted read adapter                                     | Konsist rule                                                                             |
| Permission checks on every application use case                                        | Konsist rule on use case classes                                                         |
| Code style and complexity                                                              | ktlint and detekt as hard gates, no baseline file                                        |
| API matches the contract                                                               | OpenAPI validation, generated TypeScript client compiled in the same build               |
| Flyway scripts immutable after merge                                                   | Checksum check against main                                                              |
| Frontend uses only `@rensaar/ui` and theme utilities                                   | `rensaar/no-literals` from `@rensaar/eslint-config`                                      |
| `packages/ui` holds components only, with 1 copy of the library                        | Its ESLint rules on imports, words and style names; `check-library-version.sh` (ADR 045) |
| No literal product text; voice lint at 0 errors                                        | ESLint rule, `voice_lint.py` on catalogs                                                 |
| The image and the backend's libraries free of critical vulnerabilities that have a fix | Trivy, in the deployment job                                                             |

**Keeping CI fast:**

- Only changed modules and their dependents are built and tested; Gradle build cache and configuration cache on.
- Testcontainers reused within a CI job; 1 Postgres container per job.
- End-to-end tests run on main, not on every pull request. Mutation testing is run by hand. No check runs nightly.
- Target: a pull request build under 10 minutes.

**Working agreement:** trunk-based development with short-lived branches, every change by pull request, and 1 ADR per significant decision, stored in the repository.

## Environments and deployment

The platform has 3 environments, each with its own Clerk application, database and secrets. Staging and production run in 1 AWS account in Mumbai (`ap-south-1`), with the web app on Vercel ([ADR 056](../adr/056-1-aws-account-1-database-server-web-on-vercel.md)).

| Environment | Purpose                               | Clerk                                     | Data                                                                                             |
| ----------- | ------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Local       | Development on a laptop               | Separate Clerk app (development instance) | Postgres with PostGIS and SeaweedFS for S3 (ADR 033) in Docker Compose; SQS and SNS from phase 6 |
| Staging     | Integration, end-to-end tests, review | Separate Clerk app                        | Own database on the shared RDS server, own S3 buckets                                            |
| Production  | Customers                             | Separate Clerk app (production instance)  | Own database on the shared RDS server, own S3 buckets                                            |

- **Backend runtime:** 1 container image on Amazon ECS with AWS Fargate (no servers to manage), started as API or as worker. EKS is not planned.
- **Web app runtime:** Vercel, with its functions in Mumbai. It reaches the API and Clerk only.
- **AWS resources** come from small scripts in `infra/aws/`, with an inventory and runbooks in `docs/infrastructure/` ([ADR 057](../adr/057-aws-resources-from-scripts.md)).
- **Deployment:** a job that a person starts for Staging or Production. It runs `make verify` before it changes anything ([ADR 055](../adr/055-staging-before-terrain-deployed-by-a-person.md)).
- **Releases:** the same image is promoted from staging to production. Flyway migrations run as a separate step before the new version takes traffic, and every migration stays compatible with the previous application version.
- **Versions:** latest stable Java LTS, Kotlin and Spring Boot at project start, upgraded deliberately by pull request.

## Sequence of work

The foundation is built local-first in 10 phases, each with a goal and an exit check that a person can run. Staging comes before phase 6, and CI on pull requests and production come last ([ADR 055](../adr/055-staging-before-terrain-deployed-by-a-person.md)). The local `make verify` command becomes the CI job unchanged. Tooling and every local procedure are documented in `DEVELOPMENT.md`, which the `CLAUDE.md` files link to.

### Speed rules

- **Speed comes from sequence, scope and tooling, never from lower standards.** Every merged line meets this document. There is no proof-of-concept mode.
- **1 command checks everything:** `make verify`. It runs once before a pull request with code is merged, on its final commit, and the deployment job runs it again ([ADR 058](../adr/058-checks-run-when-they-are-needed.md)). Bypassing the pre-commit hook (`--no-verify`) is not allowed.
- **Vertical slices.** Each slice runs from database to screen, with tests, catalog strings and docs, before the next one starts.
- **Project is the golden path.** It is built first, exactly as every later context will be, and a scaffold task copies its structure.
- **Defer what no phase needs yet:** webhooks, LocalStack, the outbox relay, CI on pull requests, production. Each deferral is listed under open items.
- **Decide once.** A settled decision is an ADR. Reopening it takes a new ADR.
- **Spikes are disposable.** An experiment lives on a branch that is deleted; its findings go into an ADR or a how-to, never into main as code.

### Local tooling

| Need               | Tool                                                                                                                       | Reason                                                                                                     |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Entry points       | GNU Make (root `Makefile`): `dev`, `verify`, `test`, `db-reset`, `new-context`                                             | Preinstalled on macOS and Linux; thin wrappers over Gradle and pnpm, no logic of its own                   |
| Tool versions      | JDK through Gradle toolchains (downloaded on first build); Node from `.nvmrc`; pnpm from `packageManager` through Corepack | Versions pinned in files the build already reads; no extra version manager                                 |
| Git hooks          | husky and lint-staged                                                                                                      | The same tools as `rensaar-ui`: format and lint staged files on commit                                     |
| Backend build      | Gradle Kotlin DSL, version catalog, convention plugins in `build-logic`, build and configuration cache                     | Consistent modules, fast incremental builds                                                                |
| Frontend workspace | pnpm workspaces, Turborepo only if build times need it                                                                     | Web app, generated API client and shared config in 1 install                                               |
| Local services     | Docker Compose: `postgis/postgis`; SeaweedFS for S3 from phase 4 (ADR 033); a queue service for SQS and SNS from phase 6   | Real Postgres with PostGIS; AWS services without an account                                                |
| Test databases     | Testcontainers, reuse enabled                                                                                              | Isolated, real database per test run                                                                       |
| API contracts      | OpenAPI 3.1 in `contracts/`; openapi-generator `kotlin-spring` (interfaces only); openapi-typescript with openapi-fetch    | Contract-first on both sides with small generated code                                                     |
| Code quality       | ktlint, detekt, Konsist, ArchUnit, Spring Modulith; ESLint (reference app rules), Prettier; `voice_lint.py`                | The guardrails in this document                                                                            |
| Tests              | JUnit 5, Kotest assertions, Vitest, Playwright, axe                                                                        | The testing strategy in this document                                                                      |
| Identity locally   | Separate Clerk app, development instance                                                                                   | Clerk is hosted, so local work needs internet; webhook forwarding through the Clerk CLI arrives in phase 8 |
| AI tools           | Claude Code with `CLAUDE.md`, the Rensaar Voice skill and the Web Design System                                            | Generated code follows the same rules as written code                                                      |

### Repository layout

```text
solarlayout-groundmount/
  Makefile              entry points: dev, verify, test, db-reset, new-context
  package.json          pnpm workspace root, husky and lint-staged
  .nvmrc  .npmrc        Node version; GitHub Packages registry for @rensaar
  compose.yaml          Postgres with PostGIS; SeaweedFS (S3) from phase 4
  README.md             what this is, and from clone to running app on 1 page
  DEVELOPMENT.md        tooling, local setup, every procedure
  CLAUDE.md             rules for AI tools: architecture, tests, git
  .claude/rules/        rules for 1 part of the work: domain models, product surfaces
  infra/aws/            scripts that make the AWS resources (ADR 057)
  docs/
    architecture/       this document
    adr/                1 file per decision (MADR template)
    infrastructure/     overview, inventory and runbooks for AWS and Vercel (ADR 057)
    how-to/             add a context, add an endpoint, add a migration, add a string
    domain/             1 folder per bounded context: glossary, model, lifecycle, flows; the context map
    learn/              guides to DDD, hexagonal architecture and Mermaid
  contracts/            OpenAPI 3.1, 1 file per context
  backend/              Gradle build, see Module and code structure
  web/                  Next.js app
  packages/api-client/  generated TypeScript client
  packages/ui/          this product's own components and their Storybook (ADR 045)
  fixtures/             real KML, KMZ, DXF, PAN, OND and DEM sample files
```

### Phases

| Phase                               | Goal                                                                        | Delivers                                                                                                                                                                                                                                                                                                                                                           | Exit check                                                                                                                                                             |
| ----------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0. Repository and toolchain         | A fresh clone runs in minutes                                               | Layout above, `Makefile`, husky and lint-staged, Compose, Gradle `build-logic`, empty Spring Boot app, Next.js app on `rensaar-ui` in both themes, README, `DEVELOPMENT.md`, `CLAUDE.md`, the ADR files, a first fixture corpus                                                                                                                                    | On a clean laptop, following `DEVELOPMENT.md`, `make dev` starts database, backend and web app; `make verify` passes                                                   |
| 1. Guardrails and walking skeleton  | Breaking the architecture fails the build                                   | Shared kernel (TypeID, SI quantities, `TenantId`), Konsist and ArchUnit rules, detekt and ktlint gates, Flyway baseline, Problem Details, JSON logs with trace IDs, the contract pipeline on both sides, UI and voice lint, 1 contract-first endpoint end to end                                                                                                   | Each planted violation (Spring import in the domain, raw hex colour, literal JSX text, a voice error) fails `verify`                                                   |
| 2. Identity and tenancy             | Every request knows its tenant, user and permissions                        | Clerk app, sign-up that creates the first org, resource server, `Principal`, just-in-time provisioning, tenant, user and membership tables, permission mapping, staff claim, `/v1/me`, audit and outbox tables                                                                                                                                                     | A new sign-up sees its `usr_` and `ten_` IDs; the cross-tenant test and the staff-only endpoint test pass                                                              |
| 3. Golden path: Project             | 1 context built the way every later context is built                        | Project from domain to screen: ETag, idempotency, pagination, catalog strings, tests at each level; `how-to/add-a-context.md`; `make new-context` scaffold                                                                                                                                                                                                         | The second engineer adds a field to Project from the how-to alone, and it passes `verify` first time                                                                   |
| 4. Equipment Catalog                | Tenants and staff manage equipment                                          | Global and tenant items, spec revisions, archive, copy from global, PAN and OND parser, uploads to local S3 (ADR 033), staff admin screens                                                                                                                                                                                                                         | Fixture PAN and OND files import with correct values; an archived item stays readable where pinned                                                                     |
| 5. Site and site import             | A project has a confirmed site geometry                                     | PostGIS mapping, KML and KMZ import, the raw file shown on the map, draft review and confirm, matching on importing again, changing names and obstacle facts without a file, adding and removing obstacles by hand, removing a site, default setbacks and the buildable-area preview                                                                               | Fixture files land in the right place on the map; an unreadable file is rejected with a voice-compliant message; an open defect in a used shape stops the confirmation |
| Platform on staging, before phase 6 | The product runs on AWS, and heavy work runs outside requests               | Container image, deployment job, `infra/aws/` and `docs/infrastructure/`, Fargate, S3, SQS, a database on the shared RDS server, the web app on Vercel, a Clerk app for staging, job records and status API with reading a land file as the first job, limits on land size, the sizing pass ([ADR 055](../adr/055-staging-before-terrain-deployed-by-a-person.md)) | A person deploys `main` to staging with 1 job; a heavy job waits its turn and survives the loss of its worker; the size and cost of production are known               |
| 6. Terrain and async jobs           | Long work runs outside requests                                             | Outbox relay, SNS, Copernicus GLO-30 fetch, Cloud-Optimized GeoTIFF storage, slope and aspect, terrain source in the UI                                                                                                                                                                                                                                            | A terrain job completes, survives a restart mid-run, and records source, resolution and vertical datum                                                                 |
| 7. Detailed Design                  | A detailed design works on a project                                        | Design revisions and issue, pinned equipment and site revisions                                                                                                                                                                                                                                                                                                    | Editing equipment or the site changes no existing revision; an issued revision rejects edits                                                                           |
| 8. Platform completion              | The identity copy stays correct and staff can support tenants               | Clerk webhooks and nightly reconciliation, view as tenant, entitlements stub, API key and OAuth token verification                                                                                                                                                                                                                                                 | Removing a member in Clerk updates the local copy within seconds; an impersonated action appears in the audit log                                                      |
| 9. CI and production                | The same gate runs on every pull request, and customers can use the product | CI job running `make verify`, production from the same scripts as staging, a spending alert, a security review of the shared database server, backups for 30 days, end-to-end journeys on staging                                                                                                                                                                  | A pull request with a planted violation fails CI; staging passes the end-to-end journeys                                                                               |

**Backlog, with no phase:**

- Pre-bid Estimation, with scenarios and their comparison ([ADR 037](../adr/037-detailed-design-before-pre-bid-estimation.md)).
- Site import from DXF, with a location that the user gives, from drawing plots by hand, and from DWG. Each produces the same Site model ([ADR 038](../adr/038-site-import-takes-kml-and-kmz-first.md)).
- Purging deleted projects: how long each is kept, and who may purge it ([ADR 046](../adr/046-archive-then-delete-a-project.md)).

### Working as 2 engineers

- **Phases 0 to 2:** 1 engineer on the backend foundation; 1 on the web shell, `rensaar-ui` integration and the contract pipeline. The two meet at `/v1/me`.
- **Phase 3:** both engineers build Project together, because it sets the pattern for everything after it.
- **Phases 4 to 8:** split by context, for example Equipment Catalog and Site in parallel, then Terrain and Detailed Design.
- **Every day:** trunk-based, small pull requests, reviewed by the other engineer the same day.

### Definition of done for every slice

- [ ] Domain and application tests prove the rules; adapter tests run against real Postgres.
- [ ] OpenAPI contract changed first; the generated client compiles.
- [ ] Product strings are in catalogs and pass the voice linter.
- [ ] Screens use `@rensaar/ui` only and work in both themes at 360, 768 and 1280 px.
- [ ] `make verify` passes on the final commit, and the pull request names it (ADR 058).
- [ ] README or how-to updated when a process changes; an ADR for every new decision.

## Architecture decision records

The first 20 decisions, and ADR 050, which binds all later work. Each is an ADR file in the repository, with context, decision, alternatives and consequences. [`docs/adr/`](../adr/README.md) lists them all.

| ADR | Decision                                                                                                                                    | Main alternative rejected                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| 001 | Modular monolith, 1 deployable                                                                                                              | Microservices                                             |
| 002 | Hexagonal architecture with DDD; Gradle module per context and layer                                                                        | Package-only layering                                     |
| 003 | Kotlin, latest Spring Boot and Java LTS                                                                                                     | Java                                                      |
| 004 | Postgres with PostGIS on RDS                                                                                                                | Separate geospatial store                                 |
| 005 | Flyway with SQL migrations                                                                                                                  | Liquibase                                                 |
| 006 | Spring Data JPA in adapters only; JPA entities separate from domain                                                                         | JPA annotations on domain classes; Spring Data JDBC       |
| 007 | Shared schema, `tenant_id` on every tenant table, Hibernate `@TenantId` and build rules                                                     | Row-level security now; schema or database per tenant     |
| 008 | Clerk as identity provider; tenant = Clerk organization                                                                                     | Self-hosted identity server                               |
| 009 | Local read-only copy of identity data; Clerk is the source of truth; sync by webhooks, just-in-time provisioning and nightly reconciliation | Runtime joins with Clerk; 2-way sync                      |
| 010 | Own IDs (`usr_`, `ten_`) mapped to Clerk IDs                                                                                                | Clerk IDs as primary keys                                 |
| 011 | TypeID semantic IDs over UUIDv7, stored as `uuid`                                                                                           | Bare UUIDs; text IDs in the database                      |
| 012 | Permission-based authorization; roles mapped to permissions in 1 place                                                                      | Role checks in code                                       |
| 013 | Staff role in Clerk `publicMetadata`; admin API under `/v1/admin`                                                                           | Staff as an internal tenant                               |
| 014 | Partner access by Clerk OAuth applications; customer access by Clerk org API keys                                                           | Own authorization server                                  |
| 015 | Entitlements context and port now, permissive adapter until plans are defined                                                               | Plan checks in code                                       |
| 016 | Pre-bid Estimation and Detailed Design as separate contexts; no bid process                                                                 | 1 design entity with a kind flag                          |
| 017 | Immutable equipment spec revisions, pinned by designs; archive only                                                                         | Live references to editable specs                         |
| 018 | REST contract-first with OpenAPI 3.1, RFC 9457 errors, ETags, idempotency keys, cursor pagination                                           | Code-first API                                            |
| 019 | `@rensaar/ui` as the only UI source; Rensaar Voice V1 on every product surface, enforced by `make verify`                                   | Guidelines without enforcement                            |
| 020 | Local-first build in 10 phases; 1 verify command enforced by a pre-push hook; CI, infrastructure and deployment last                        | CI and cloud environments from day one                    |
| 050 | [Time and memory have limits that every algorithm keeps](../adr/050-time-and-memory-have-limits.md): growth of n log n, 1 GB of heap        | A guide only; tests of speed at the largest size          |
| 052 | [Calls and database reads stay fixed as a site grows](../adr/052-calls-and-database-reads-stay-fixed.md)                                    | Tests of speed in containers with small limits            |
| 053 | [The import takes each clear match, and the user can change it](../adr/053-the-import-takes-clear-matches.md)                               | A question for each match; only identical shapes          |
| 055 | [Staging comes before Terrain, and a person starts each deployment](../adr/055-staging-before-terrain-deployed-by-a-person.md)              | CI and staging together; all of it in phase 9             |
| 056 | [1 AWS account and 1 database server, with the web app on Vercel](../adr/056-1-aws-account-1-database-server-web-on-vercel.md)              | New accounts and database servers; the web app on Fargate |
| 057 | [AWS resources come from small scripts](../adr/057-aws-resources-from-scripts.md)                                                           | Terraform or AWS CDK; the console                         |
| 062 | [Stress tests run by hand on the local machine, never in CI](../adr/062-stress-tests-run-by-hand.md)                                        | Growth tests in `make verify`; none at all                |

## Deferred decisions and open items

5 items are deliberately left open. None blocks the first release.

- [ ] Compliance targets and data retention policy (handled as a separate topic).
- [ ] Availability targets: SLO, RPO, RTO and multi-AZ setup.
- [ ] Observability backend: CloudWatch, Grafana or Datadog (OTLP export keeps this open).
- [ ] Plans and entitlements: names and limits for Free and Paid, for example `report.download`.
- [ ] Staff MFA, rate limiting and an API gateway, before partner access opens.
