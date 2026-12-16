# Verify phase 1 by hand

Phase 1 built the guardrails and 1 thin slice through every layer: the `GET /v1/build-info` endpoint, from its contract to the `/build` page. This walkthrough shows each part running on your machine in about 15 minutes. Each step gives the command or address and what you should see.

## Before you start

- The machine is set up as [`DEVELOPMENT.md`](../../DEVELOPMENT.md#setting-up-a-machine) describes.
- `.env` has `POSTGRES_PASSWORD` and `API_BASE_URL=http://localhost:8080` (see `.env.example`).
- You are on `main`, up to date.

## 1. Start everything

```bash
make dev
```

Wait for the backend's line `Started SolarLayoutApplicationKt` and the web app's `Ready`. The first run takes a few minutes.

## 2. The page

Open <http://localhost:3000/build>.

- The heading is **Build**, with a table: **Version** `0.1.0` and **Commit**, the first 12 characters of the current commit. Hover over the commit to see all 40.
- The page reads the backend through the client generated from `contracts/system.yaml`. Stop the backend (Ctrl+C in its terminal) and reload: the page shows **Page not loaded** with a reference, and no server text. Start it again with `make dev`.
- Switch the theme in the footer, and narrow the window to phone width: nothing scrolls sideways.

## 3. The API explorer

Open <http://localhost:8080/docs/index.html>.

- Swagger UI shows **SolarLayout system API** from `contracts/system.yaml`, as written. The **Select a definition** list holds 1 contract per context; phase 1 has `system` only.
- Open **GET /v1/build-info**, choose **Try it out**, then **Execute**. The response is `200` with the version and commit.
- The responses list `200`, `406` and `default`, each with its schema. The error responses come from `contracts/shared.yaml`.

The explorer exists only under `make dev`; the deployable jar does not contain it.

## 4. Errors

Every error is a problem (RFC 9457) with its title and detail from a catalog, and never an exception's text.

```bash
curl -i http://localhost:8080/v1/no-such-thing
```

`404`, `Content-Type: application/problem+json`, `"title":"Not found"`, `"type":"urn:solarlayout:problem:not-found"`.

```bash
curl -i -H "Accept: application/xml" http://localhost:8080/v1/build-info
```

`406`, `"title":"Format not available"`.

```bash
curl -i -X POST http://localhost:8080/v1/build-info
```

`405` with the header `Allow: GET`, `"title":"Action not supported"`.

## 5. The database

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "select version, description from flyway_schema_history" -c "select extversion from pg_extension where extname = '"'"'postgis'"'"'"'
```

Flyway applied version `1`, `baseline`, and PostGIS `3.6` is installed. Hibernate only validates the schema; it never changes it.

## 6. Logs

The backend's terminal shows 1 JSON object per line, in the Elastic Common Schema: `@timestamp`, `log.level`, `message`, `service.name`. A line logged during a request also carries `trace.id` and `span.id`. No request in phase 1 logs a line, so a test proves this:

```bash
./backend/gradlew -p backend :bootstrap:test --tests '*TraceLoggingTest'
```

## 7. The guardrails

```bash
make verify
```

It passes, and runs every check in the order [`DEVELOPMENT.md`](../../DEVELOPMENT.md#guardrails) lists. To see 1 guardrail fail, plant a violation, run its check, then undo it:

```bash
sed -i '' 's/<Text tone="muted">{m.lead}<\/Text>/<Text tone="muted">Literal text<\/Text>/' 'web/app/(marketing)/build/page.tsx'
```

```bash
pnpm --filter web lint
```

ESLint reports `react/jsx-no-literals`: every word comes from the catalog.

```bash
git checkout -- 'web/app/(marketing)/build/page.tsx'
```

The other planted violations (Spring in a domain, a hex colour, a voice error, native SQL, an edited migration) and the check that caught each are in [pull request #4](https://github.com/rensaar/solarlayout-groundmount/pull/4).

## What is not here yet

No sign-in, no tenants and no permissions: phase 2 adds them with Clerk. Every endpoint is open, and `/v1/build-info` stays open by design.
