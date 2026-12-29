# SolarLayout ground-mount

The SolarLayout ground-mount platform: a multi-tenant product for designing
utility-scale solar plants, built to grow into wind, BESS and EMS. It is a
Kotlin and Spring Boot modular monolith with a Next.js web app, on Postgres
with PostGIS, with Clerk for sign-in.

| Read                                                                                                                              | For                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| [Architecture](docs/architecture/software-architecture.md)                                                                        | The design, the bounded contexts and the build sequence             |
| [`DEVELOPMENT.md`](DEVELOPMENT.md)                                                                                                | Machine set-up, every `make` target, versions, troubleshooting      |
| [How-tos](docs/how-to/)                                                                                                           | Each phase running on your machine, and guides for everyday changes |
| [Domain models](docs/domain/README.md)                                                                                            | Each bounded context's language, model and rules                    |
| [Boards and canvases](docs/domain/README.md#boards-and-canvases)                                                                  | The big picture on a whiteboard, and the agreed screen designs      |
| [Learn](docs/learn/README.md)                                                                                                     | DDD, hexagonal architecture and Mermaid, for newcomers              |
| [ADRs](docs/adr/README.md)                                                                                                        | The settled decisions                                               |
| [root](CLAUDE.md), [backend](backend/CLAUDE.md), [web](web/CLAUDE.md) and [product components](packages/ui/CLAUDE.md) `CLAUDE.md` | The standing rules, for people and for Claude Code                  |

## From clone to running app

You need Docker, a JDK 17 or later, Node.js 26, pnpm and a token for the
`@rensaar` packages. [`DEVELOPMENT.md`](DEVELOPMENT.md#setting-up-a-machine)
sets each one up.

1. Copy the local settings, then set `POSTGRES_PASSWORD` in `.env`:

   ```bash
   cp .env.example .env
   ```

2. Install the workspace, the git hooks and the test browser:

   ```bash
   pnpm install
   ```

   ```bash
   pnpm --filter web exec playwright install chromium
   ```

3. Start the database, the backend and the web app:

   ```bash
   make dev
   ```

   The web app is at <http://localhost:3000>, the backend's health at
   <http://localhost:8080/actuator/health> and the API explorer at
   <http://localhost:8080/docs/index.html>. The first run downloads Java 25
   and the Gradle dependencies, which takes a few minutes.

   Claude Code runs its own stack beside this one with `make dev-agent`, on
   ports 3100 and 8180 and its own database
   ([Local profiles](DEVELOPMENT.md#local-profiles)).

4. To see the product components, such as the site map, with made-up data,
   open their Storybook at <http://localhost:6007>. It needs no database,
   backend or sign-in:

   ```bash
   make storybook
   ```

5. Run every check, as a pull request with code needs before it is merged:

   ```bash
   make verify
   ```

`make help` lists the other targets.

## Repository

| Path                                       | Holds                                                            |
| ------------------------------------------ | ---------------------------------------------------------------- |
| `backend/`                                 | Gradle build: convention plugins and the Spring Boot application |
| `web/`                                     | Next.js app on `packages/ui` and `@rensaar/ui`                   |
| `packages/ui/`                             | This product's own components and their Storybook                |
| `packages/api-client/`                     | The TypeScript client generated from `contracts/`                |
| `contracts/`                               | The OpenAPI contracts                                            |
| `docs/`                                    | Architecture, ADRs, domain models, how-tos and guides            |
| `fixtures/`                                | Sample files for the parsers ([README](fixtures/README.md))      |
| `Makefile`, `compose.yaml`, `package.json` | Entry points, local database, pnpm workspace                     |
