# Add an endpoint, or a field to a resource

The contract comes first (ADR 018): change `contracts/<context>.yaml`, then the code that the generator and the tests hold to it. The project context is the worked example for every step. The API mechanics (ETags, `Idempotency-Key`, cursors, field errors) are shared and described in [ADR 031](../adr/031-concurrency-idempotency-pagination-and-validation.md); an endpoint uses them, it does not build its own.

## Add a field to a resource

Say Project gets `siteLocation`, an optional text of at most 200 characters. These steps, in this order, keep every check passing. Each names the project file to change; another context has the same files.

1. **Contract.** In `contracts/project.yaml`, add the property to `ProjectInput` (with `maxLength` and an example) and to `Project`. Add it to every example that shows the other optional fields (the `GET` responses, and the `PUT` request and response): the web app's end-to-end tests serve the `GET` examples. Where a description lists the fields (`info.description`, the `PUT` operation's description), add it there too. Run `pnpm lint:contracts`.
2. **Domain.** In `backend/contexts/project/domain/src/main/kotlin/com/rensaar/solarlayout/project/domain/Project.kt`, add the value to `ProjectDetails`: the constructor, a parameter of `of` with a default of `null`, placed last so that existing callers keep working, `equals`, `hashCode`, a `const val SITE_LOCATION_MAX = 200`, and the check in `of` (`violations.optionalText("siteLocation", siteLocation, SITE_LOCATION_MAX)` for text). The field name in a violation is the contract's property name: the web app matches errors to inputs by it. Add a test to `ProjectDetailsTest` only for a new rule, not for the field itself.
3. **Migration.** Add a column in a new migration ([Add a migration](add-a-migration.md)) with the same limit as a `CHECK`.
4. **Persistence.** In `ProjectEntity.kt`, add the column to `ProjectDetailsColumns` (`@Column(name = "site_location")` when the names differ); in `JpaProjectRepository.kt`, read and write it in `toDomain` and `toColumns`. Extend the round-trip test in `ProjectPersistenceTest` so that it sets the field.
5. **Web adapter.** In `ProjectsController.kt`, pass the input's value in `toDetails` and return it in `toResponse`. The generated `ProjectInput` and `Project` classes already have it after step 1. Extend 1 exchange in `ProjectsControllerTest` to send and read it: `contract.matches()` then holds the response to the contract.
6. **API client.** Run `pnpm --filter @solarlayout/api-client generate`. The web app's types now have the field.
7. **Web.** Add it to `domain/project.ts` (`Project` and `ProjectInput`), to `projectFormSchema` in `lib/validation/project.ts` (shape only: `optionalText` for text), to the object that `read()` in `app/(app)/projects/actions.ts` parses (`siteLocation: text("siteLocation")`: the form value is dropped without it, and no check notices), and a `Field` in `components/projects/project-form.tsx`. Its label and any help come from `web/messages/en.json` ([Add a string](add-a-string.md)). A list column is a choice, not a rule: add one only when people compare projects by it. When you added the field to a `GET` example in step 1, check it in the page's test in `web/e2e/pages.spec.ts` (the edit page shows it).
8. **Check.** `make verify`.

Nothing else changes: the backend's field errors, the 422 shape and the form's error display already cover a new field.

## Add an endpoint

1. **Contract.** Add the path and operation to `contracts/<context>.yaml`: an `operationId`, a `tags` entry, a summary and a description that names the permission it needs, its parameters and responses. Reuse `shared.yaml`: `Cursor` and `Limit` for a list, `IfMatch` for a change, `IdempotencyKey` for a create, and the `Problem` and `ValidationProblem` responses. Run `pnpm lint:contracts`.
2. **Use case.** A class in `application/` extending `UseCase<Command, Result>(Access.Requires(Permission.X))`, with a test of its rule and its permission. A write records an audit event. Wire it as a `@Bean` in `backend/bootstrap/src/main/kotlin/com/rensaar/solarlayout/<package>/<Name>Wiring.kt`.
3. **Controller.** The build generates an interface from the contract (`<Tag>Api`, in the package `com.rensaar.solarlayout.<package>.adapter.web.api`). Implement its new method in the controller: turn the request into the command, call the use case with `CurrentActor.get()`, and turn the result into the response. Send `ETags.of(version)` on anything that can be changed; read `ETags.versionIn(ifMatch)` on a change; page with `Cursors`. The controller holds no rules.
4. **Errors.** Throw what the application layer has (`NotFound`, `StaleVersion`, `InvalidInput` from the domain, `AccessDenied` from `UseCase`): the shared advice turns each into its problem. A new kind of failure needs its title and detail in `web-support`'s `messages/problems.properties` ([Add a string](add-a-string.md)) and a handler in `ProblemDetailsAdvice` or `InputProblemsAdvice` (ADR 025).
5. **Tests.** In the adapter-web test, 1 exchange per outcome a client acts on, each checked with `contract.matches()`. In `bootstrap`, an end-to-end test (`ProjectApiTest`) only for behaviour that spans the stack: tenant isolation, retries, concurrent changes.
6. **Client and screen.** Regenerate the API client, add the method to the context's port in `web/application/<context>/ports.ts` and its adapter in `web/infrastructure/`, and its unit test there.
7. **Check.** `make verify`.
