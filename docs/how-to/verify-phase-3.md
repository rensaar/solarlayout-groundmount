# Verify phase 3 by hand

Phase 3 added the first piece of tenant-owned work, the project, from the database to the screen. A project has a name, an optional description and notes, and an optional contracted AC capacity. The API lists projects a page at a time, creates them once per `Idempotency-Key`, and refuses a change made from an old version. The web app gained the project list, the create form and the edit form. Phase 3 also added the guides a second engineer follows to add a context, an endpoint, a field, a migration or a string. This walkthrough shows each part running on your machine in about 15 minutes. Each step gives the command or address and what you should see; the values come from a run on 14 Dec 2026.

## Before you start

- Phase 2's walkthrough works on this machine ([verify-phase-2.md](verify-phase-2.md)).
- You can sign in as the shared test user ([sign-in-as-the-test-user.md](sign-in-as-the-test-user.md)): `claude+clerk_test@example.com`, code `424242`. Its role is admin, which can create and change projects.

## 1. Start everything

```bash
make dev
```

Wait for `Started SolarLayoutApplicationKt` and `Ready`. Flyway applies `V4__idempotency_record` and `V5__project` on the first start.

## 2. Signed out, the API refuses

```bash
curl -i http://localhost:8080/v1/projects
```

`401` with `"type":"urn:solarlayout:problem:authentication-required"` and the header `WWW-Authenticate: Bearer`. A `POST` to the same address gets the same answer.

## 3. No projects yet

Open <http://localhost:3000> and sign in. The sidebar starts with **Projects**, and the brand links there too.

With no projects in your organisation, `/projects` shows an empty state: the title **No projects yet**, 1 line on what a project is, and 1 **New project** button. The page header shows no button while the list is empty, so the action appears once. A viewer, who cannot create projects, reads who can create them instead and sees no button.

## 4. Create a project

Press **New project**. The form at `/projects/new` has Name, Contracted capacity (AC) in MW, Description and Notes.

- Press **Create project** with the name empty: the backend refuses it, and the error shows under Name. A name over 120 characters gets an error that names the bound, 120.
- Enter `Bhadla Phase 2` and `50`, and press **Create project**. The app returns to `/projects`, which lists the project: `Bhadla Phase 2`, `50 MW`, `14 Dec 2026`. The header now shows **New project**.

The button is disabled while the request runs. Each attempt carries its own `Idempotency-Key`; a request resent with the same key, as after a dropped connection, gets the first answer back and makes no second project (`ProjectApiTest`).

## 5. What the create wrote

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select name, contracted_capacity_ac_w, version from project" -c "select action, target_id from audit_log where action like '"'"'project%'"'"'" -c "select event_type from outbox where event_type like '"'"'project%'"'"'" -c "select status, location, etag, expires_at - created_at as kept from idempotency_record"'
```

- `project`: `Bhadla Phase 2`, `50000000` (watts: quantities are stored in SI), version `0`.
- `audit_log`: `project.created`, naming the `prj_` ID (`prj_01m9tm9mmcehtsa7ytjjs4k417` in this run).
- `outbox`: `project.created`.
- `idempotency_record`: status `201`, the project's `Location`, ETag `"0"`, kept for `1 day`. Keys are kept per user within a tenant: a colleague's key never returns your answer ([ADR 031](../adr/031-concurrency-idempotency-pagination-and-validation.md)).

## 6. Edit, and a stale save

Open the project from the list. Its page, `/projects/prj_01m9tm9mmcehtsa7ytjjs4k417` in this run, has the project's name as its heading and the same form, filled in.

1. Open the same page in a second tab.
2. In the second tab, change the notes and press **Save changes**: the page confirms the save.
3. In the first tab, which still holds version `0`, change the name and save. The app refuses it and says that someone else changed the project; the second tab's change stands. The API answered `412 Precondition Failed`, because the `If-Match` version was old.

A mistyped address, such as `/projects/prj_00000000000000000000000000`, shows the not-found page.

## 7. On a phone

Narrow the window to 375 px. The list becomes a record list instead of a table, the form's buttons stack, and nothing scrolls sideways.

## 8. The exit check

The exit check: a second engineer adds a field to Project with [Add an endpoint](add-an-endpoint.md), "Add a field to a resource", alone, and the change passes `make verify` first time.

A separate agent, with only the guide and the repository, added `offtaker` (optional text, at most 200 characters): the contract, the domain, migration `V6`, persistence, the controller, the client and the form, with tests at each level. Its first `make verify` passed: 73 end-to-end tests, backend `BUILD SUCCESSFUL`, voice lint 0 errors. Its branch, `worktree-agent-a0e2a619854ca295c`, is kept as evidence and is not merged. The 5 gaps it found in the guide are fixed in it now.

To try it yourself, scaffold a context the same way:

```bash
make new-context NAME=site-survey
```

It writes 4 modules, `contracts/site-survey.yaml` and the wiring, and `make verify` passes on the result. Remove it with `git checkout` and `rm` before you commit.

## 9. The guardrails

```bash
make verify
```

It passes. Phase 3 added:

- **API tests** against real Postgres: create once per key, a body over 1 MiB refused with `413`, a stale `If-Match` refused with `412`, a missing one with `428`, a viewer refused with `403`, and a field error that carries the bound of the rule it breaks (`limit`).
- **Browser:** `/projects`, `/projects/new`, `/projects/{id}` and the not-found page, at 3 widths in both themes, with axe. The tests find text by its catalog key, never by its wording.
- **Voice:** the new strings pass the voice linter with 0 errors.

## What is not here yet

- A project holds no site, layout or revision yet; later phases add them.
- No delete or archive for a project.
- The list moves forward a page at a time, with **First page** and **Next page**; a cursor-paged `Pagination` component is [rensaar-ui#33](https://github.com/rensaar/rensaar-ui/issues/33).
