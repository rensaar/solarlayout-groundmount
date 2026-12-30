# Architecture decision records

An architecture decision record (ADR) states 1 settled decision: its context, the options considered, the choice and its consequences. A decision does not change in place: changing one takes a new ADR that supersedes it. We write ADRs in the Markdown Architectural Decision Records format, version 4, using [template.md](template.md).

| ADR | Title                                                                                                                                     | Status   |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 001 | [Modular monolith with 1 deployable](001-modular-monolith.md)                                                                             | Accepted |
| 002 | [Hexagonal architecture with DDD and a Gradle module per context and layer](002-hexagonal-architecture-with-ddd.md)                       | Accepted |
| 003 | [Kotlin with the latest Spring Boot and Java LTS](003-kotlin-spring-boot-java-lts.md)                                                     | Accepted |
| 004 | [Postgres with PostGIS on Amazon RDS](004-postgres-with-postgis-on-rds.md)                                                                | Accepted |
| 005 | [Flyway with SQL migrations](005-flyway-sql-migrations.md)                                                                                | Accepted |
| 006 | [Spring Data JPA in adapters only, with entities separate from the domain](006-spring-data-jpa-in-adapters-only.md)                       | Accepted |
| 007 | [Shared schema with a tenant ID, Hibernate @TenantId and build rules](007-shared-schema-tenant-isolation.md)                              | Accepted |
| 008 | [Clerk as identity provider, with a tenant as a Clerk organisation](008-clerk-as-identity-provider.md)                                    | Accepted |
| 009 | [Local read-only copy of identity data, with Clerk as the source of truth](009-local-read-only-identity-copy.md)                          | Accepted |
| 010 | [Own user and tenant IDs mapped to Clerk IDs](010-own-ids-mapped-to-clerk-ids.md)                                                         | Accepted |
| 011 | [TypeID semantic IDs over UUIDv7, stored as uuid](011-typeid-over-uuidv7.md)                                                              | Accepted |
| 012 | [Permission-based authorisation, with roles mapped to permissions in 1 place](012-permission-based-authorisation.md)                      | Accepted |
| 013 | [Staff role in Clerk publicMetadata, with an admin API under /v1/admin](013-staff-role-and-admin-api.md)                                  | Accepted |
| 014 | [Partner access by Clerk OAuth applications and customer access by Clerk org API keys](014-partner-and-customer-machine-access.md)        | Accepted |
| 015 | [Entitlements context and port now, with a permissive adapter until plans are defined](015-entitlements-context-and-port.md)              | Accepted |
| 016 | [Pre-bid Estimation and Detailed Design as separate contexts, with no bid process](016-prebid-and-detailed-design-separate.md)            | Accepted |
| 017 | [Immutable equipment spec revisions, pinned by designs, archive only](017-immutable-equipment-spec-revisions.md)                          | Accepted |
| 018 | [Contract-first API with OpenAPI 3.1](018-rest-contract-first-api.md)                                                                     | Accepted |
| 019 | [@rensaar/ui as the only UI source, and Rensaar Voice V1 enforced by make verify](019-rensaar-ui-and-voice-enforced.md)                   | Accepted |
| 020 | [Local-first build in 10 phases, with CI, infrastructure and deployment last](020-local-first-build-in-10-phases.md)                      | Accepted |
| 021 | [pnpm version from packageManager without Corepack](021-pnpm-version-without-corepack.md)                                                 | Accepted |
| 022 | [Own TypeID implementation in the shared kernel](022-own-typeid-implementation.md)                                                        | Accepted |
| 023 | [Module layout additions: adapter-runtime, web-support, test-support and wiring in bootstrap](023-module-layout-additions.md)             | Accepted |
| 024 | [Vendored, pinned copy of the voice linter](024-vendored-voice-linter.md)                                                                 | Accepted |
| 025 | [Problem Details from a message catalog, with URN problem types](025-problem-details-catalog.md)                                          | Accepted |
| 026 | [Permission checks and transactions in plain code inside each use case](026-permission-checks-in-use-cases.md)                            | Accepted |
| 027 | [Clerk sign-up, organisation settings and session token checks](027-clerk-sign-up-and-session-tokens.md)                                  | Accepted |
| 028 | [Identity copy tables, the tenant scope, and the audit log and outbox](028-identity-copy-tables-tenant-scope-audit-outbox.md)             | Accepted |
| 029 | [Local profiles for a person and an agent](029-local-profiles-for-a-person-and-an-agent.md)                                               | Accepted |
| 030 | [Project in the first release: fields, operations and permissions](030-project-in-the-first-release.md)                                   | Accepted |
| 031 | [Concurrency, idempotency, pagination and validation errors](031-concurrency-idempotency-pagination-and-validation.md)                    | Accepted |
| 032 | [Equipment Catalog in the first release: items, revisions, files and permissions](032-equipment-catalog-in-the-first-release.md)          | Accepted |
| 033 | [Local object storage: SeaweedFS and the AWS SDK, with uploads through presigned URLs](033-local-object-storage.md)                       | Accepted |
| 034 | [Admin and member are the only tenant roles](034-admin-and-member-roles-only.md)                                                          | Accepted |
| 035 | [The Rensaar Web Design System is the visual authority, and Clerk's look comes from the library](035-web-design-system-and-clerk-look.md) | Accepted |
| 036 | [Domain models as Mermaid in Markdown, under docs/domain, agreed before code](036-domain-models-as-mermaid-in-markdown.md)                | Accepted |
| 037 | [Detailed Design before Pre-bid Estimation](037-detailed-design-before-pre-bid-estimation.md)                                             | Accepted |
| 038 | [Site import takes KML and KMZ first](038-site-import-takes-kml-and-kmz-first.md)                                                         | Accepted |
| 039 | [Immutable site revisions, pinned by designs, with stable plot and obstacle IDs](039-immutable-site-revisions-pinned-by-designs.md)       | Accepted |
| 040 | [A site has its own identity, and a project has at most 1 site](040-site-has-its-own-identity.md)                                         | Accepted |
| 041 | [Site geometry in WGS 84, measured on a plane centred on the site](041-site-geometry-in-wgs84-measured-on-a-local-plane.md)               | Accepted |
| 042 | [The site map over Esri World Imagery, with a key in the browser for now](042-site-map-over-esri-imagery.md)                              | Accepted |
| 043 | [A project has at most 1 change in progress in each context with a draft](043-one-change-in-progress-per-project.md)                      | Accepted |
| 044 | [The app owns its words, and the design system decides how things look and behave](044-the-app-owns-its-words.md)                         | Accepted |
| 045 | [Product components live in this repository, not in the library](045-product-components-live-in-this-repository.md)                       | Accepted |
| 046 | [A project is archived first, then deleted, and its record is kept](046-archive-then-delete-a-project.md)                                 | Accepted |
| 047 | [A project has at most 1 contract, with a kind and the AC capacity](047-a-project-has-a-contract.md)                                      | Accepted |
| 048 | [/v1 may take a breaking change until the first deployment or outside client](048-v1-may-break-until-first-client.md)                     | Accepted |
| 049 | [A site can be removed, and its record is kept](049-a-site-can-be-removed.md)                                                             | Accepted |
| 050 | [Time and memory have limits that every algorithm keeps](050-time-and-memory-have-limits.md)                                              | Accepted |
| 051 | [Browser tests run without Clerk](051-browser-tests-run-without-clerk.md)                                                                 | Accepted |
| 052 | [Calls and database reads stay fixed as a site grows](052-calls-and-database-reads-stay-fixed.md)                                         | Accepted |
| 053 | [The import takes each clear match, and the user can change it](053-the-import-takes-clear-matches.md)                                    | Accepted |
| 054 | [A change to a site draft reads and reviews the whole draft](054-a-change-to-a-site-draft-reads-the-whole-draft.md)                       | Accepted |
| 055 | [Staging comes before Terrain, and a person starts each deployment](055-staging-before-terrain-deployed-by-a-person.md)                   | Accepted |
| 056 | [1 AWS account and 1 database server, with the web app on Vercel](056-1-aws-account-1-database-server-web-on-vercel.md)                   | Accepted |
| 057 | [AWS resources come from small scripts, not from Terraform or CDK](057-aws-resources-from-scripts.md)                                     | Accepted |
| 058 | [Checks run when they are needed, not on each push](058-checks-run-when-they-are-needed.md)                                               | Accepted |
| 059 | [Staging deploys from any branch, production from main only](059-staging-deploys-from-any-branch.md)                                      | Accepted |
| 060 | [6 browser tests on this machine, whole journeys on staging](060-few-browser-tests-journeys-on-staging.md)                                | Accepted |
| 061 | [The deployment job does not repeat work that passed](061-the-deployment-job-does-not-repeat-work.md)                                     | Accepted |
| 062 | [Stress tests run by hand on the local machine, never in CI](062-stress-tests-run-by-hand.md)                                             | Accepted |
