# Add a bounded context

A bounded context is 1 part of the business with its own model, tables and endpoints: project, tenancy, and later site, layout and equipment. They are built the way the project context is. Read [the architecture](../architecture/software-architecture.md), "Bounded contexts", before you add one: a new context is a design decision, and it needs an ADR when the architecture does not name it.

## 1. Scaffold it

```bash
make new-context NAME=site-survey
```

The name is lower case, words joined by hyphens. The command writes:

| What                                       | Where                                                                               |
| ------------------------------------------ | ----------------------------------------------------------------------------------- |
| 4 modules, each with its convention plugin | `backend/contexts/site-survey/{domain,application,adapter-web,adapter-persistence}` |
| The contract, with no paths yet            | `contracts/site-survey.yaml`                                                        |
| The modules in the build                   | a `context` line in `backend/settings.gradle.kts`                                   |
| The contract in the contract lint          | `redocly.yaml`                                                                      |
| The modules in the deployable              | `backend/bootstrap/build.gradle.kts`                                                |

Kotlin packages drop the hyphens: `com.rensaar.solarlayout.sitesurvey.domain`. Fill in the 2 `[bracketed]` descriptions in the contract. The scaffold passes `make verify` as it stands; from here, each step keeps it passing.

A context that needs fewer layers (identity-access has no domain) is scaffolded the same way; delete the modules it does not need and their names from the `context` line and from `bootstrap`.

## 2. Write the domain

In `domain/src/main/kotlin/com/rensaar/solarlayout/sitesurvey/domain/`:

- 1 ID value class per aggregate, a TypeID with its own prefix, as `ProjectId` is (`prj_`). Add the prefix to the architecture's ID table.
- The aggregate and its value objects. Rules live here and nowhere else. A value that a person sets is built by a factory that reports the broken rules together, through `Violations` (shared kernel), as `ProjectDetails.of` does.
- Quantities are shared-kernel value classes in SI (`Power` in watts), never bare numbers.

The domain depends on the shared kernel, the Kotlin standard library and JTS only; Konsist fails the build on any other import. Test the rules without Spring, as `ProjectDetailsTest` does.

## 3. Write the use cases

In `application/src/main/kotlin/com/rensaar/solarlayout/sitesurvey/application/`:

- The repository port: an interface the use cases need, in the domain's terms (`ProjectRepository`).
- 1 class per use case, extending `UseCase<Command, Result>` with the permission it needs: `Access.Requires(Permission.X)`. Add new permissions to `Permission` in the shared kernel and grant them to roles in `RolePermissions` (tenancy domain); never check a role by name (ADR 012).
- Writes run inside `ports.transactions.write`, record an audit event with `ports.events.record`, and throw `NotFound` or `StaleVersion` as the project use cases do.
- A fake of the port in `src/testFixtures` (`FakeProjects`), so that the use-case tests and the web adapter's tests share it.

Test the use cases without Spring: their rules, permissions and events.

## 4. Wire it

Add `bootstrap/src/main/kotlin/com/rensaar/solarlayout/<package>/<Name>Wiring.kt`: a `@Configuration(proxyBeanMethods = false)` class with a `@Bean` per use case, as `ProjectWiring` has (ADR 023). Use cases stay plain classes.

## 5. Add the tables

Follow [Add a migration](add-a-migration.md). A tenant-owned entity has `@TenantId`; an aggregate that people change has a `@Version` column (ADR 031).

## 6. Add the endpoints

Follow [Add an endpoint](add-an-endpoint.md), contract first. When the context has its first path, add its contract to the API client: `packages/api-client/package.json` (`generate`) and `packages/api-client/src/index.ts`, as `project` is.

## 7. Add the screens

Copy the layers of the project screens in `web/`: `domain/project.ts`, `application/projects/`, `infrastructure/api-projects.ts`, `server/projects.ts`, `app/(app)/projects/` and `components/projects/`. A component that can be shown with made-up data, such as a map or a drawing, goes in `packages/ui` ([Add a product component](add-a-product-component.md)). Every word comes from `web/messages/en.json` ([Add a string](add-a-string.md)). Protect the new routes in `web/proxy.ts`, add the section to `components/app-sidebar.tsx`, and test its logic in Vitest. A new browser test needs a yes from the DDD session ([ADR 060](../adr/060-few-browser-tests-journeys-on-staging.md)).

## 8. Check

```bash
make verify
```
