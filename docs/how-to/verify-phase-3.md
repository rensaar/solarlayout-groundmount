# Verify phase 3 by hand

Phase 3 added the first piece of tenant-owned work, the project, from the database to the screen. A project has a name, an optional description and notes, and an optional contracted AC capacity. The API lists projects a page at a time, creates them once per `Idempotency-Key`, and refuses a change made from an old version. The web app gained the project list, the create form and the edit form. Phase 3 also added the guides a second engineer follows to add a context, an endpoint, a field, a migration or a string. This walkthrough shows each part running on your machine in about 15 minutes. Each step gives the command or address and what you should see; the values come from a run on 14 Dec 2026. The project pages were redesigned on 22 Dec 2026, and steps 4, 6 and 7 describe them as they are now.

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

With no projects in your organisation, `/projects` shows an empty state: the title **No projects yet**, 1 line on what a project is, and 1 **New project** button. The page header shows no button while the list is empty, so the action appears once.

## 4. Create a project

Press **New project**. The page at `/projects/new` has 2 sections: **Basic information**, with Name, Description and Notes, and **Contract**, with Kind and Contracted capacity (AC) in MW. The cursor is in Name. 1 **Create project** button saves both.

- Press **Create project** with the name empty: the backend refuses it, and the error shows under Name. A name over 120 characters gets an error that names the bound, 120.
- Enter `Bhadla Phase 2` and `50`, and press **Create project**. The app opens the new project. Select **Projects**: the list shows `Bhadla Phase 2`, `50 MW`, `14 Dec 2026`. The header now shows **New project**.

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

Open the project from the list. Its page, `/projects/prj_01m9tm9mmcehtsa7ytjjs4k417` in this run, has the project's name as its heading and the date of the last save under it. Its sections are the site (**Add the site** until the project has one), **Basic information** and **Contract**. Each saves on its own: **Save changes** and **Discard** show in a section only while it has changes that are not saved.

1. Open the same page in a second tab.
2. In the second tab, change the notes and press **Save changes**: a message says **Changes saved**, and the buttons leave.
3. In the first tab, which still holds version `0`, change the name and save. The app refuses it, says that someone changed the project and offers **Reload the page**; the second tab's change stands. The API answered `412 Precondition Failed`, because the `If-Match` version was old.

To see that the sections are independent, change the name and the capacity, then save only the name. The capacity keeps what you typed, and its own **Save changes** still shows.

Now leave the page by a link or the browser's Back. The app asks **Leave without saving?** and names the sections with changes. **Keep editing** changes nothing. **Leave page** leaves, and the changes are gone. **New project** asks in the same way once something is typed. When you close the tab or reload it, the browser asks in its own words.

A mistyped address, such as `/projects/prj_00000000000000000000000000`, shows the not-found page.

A list longer than 1 page ends with the pager: first page and next page, the 2 steps a list paged by cursor has. The first is disabled on the first page, the next on the last.

## 7. On a phone

Narrow the window to 375 px. The list becomes a record list instead of a table, the New project page's buttons stack, a **Projects** link above the title goes back to the list, and nothing scrolls sideways. In the list, open a project from its row menu on a wide window with **Edit project**: the page opens with the cursor in Name.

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

- **API tests** against real Postgres: create once per key, a body over 1 MiB refused with `413`, a stale `If-Match` refused with `412`, a missing one with `428`, a caller who may only read refused with `403`, and a field error that carries the bound of the rule it breaks (`limit`).
- **Browser:** the project list and form in both themes with axe, and at 3 widths where their layout changes. The tests find text by its catalog key, never by its wording.
- **Voice:** the new strings pass the voice linter with 0 errors.

## What is not here yet

- A project holds no site, layout or revision yet; later phases add them.
- No delete or archive for a project. Issue 89 added both, and moved the contracted capacity into the contract, with its kind ([Project's model](../domain/project/README.md)).
