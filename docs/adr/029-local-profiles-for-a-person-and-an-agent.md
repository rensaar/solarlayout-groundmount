# 029. Local profiles for a person and an agent

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers
- Supersedes: none
- Amends: none; it adds to the local tooling in the architecture document's "Sequence of work"

## Context and problem statement

An engineer and an AI agent (Claude Code) both run the local stack from 1 checkout. Before this decision, both used ports 3000 and 8080, the database `solarlayout` and the Next.js build folder `.next`. During phase 2 the agent stopped the engineer's `make dev` while running its own checks. The question: how do 2 stacks run side by side without touching each other?

## Decision drivers

- Neither stack may stop, restart or reconfigure the other's processes, database or build output.
- No change to Clerk settings, and no new secret.
- 1 command per stack; nothing extra for the engineer to learn.

## Considered options

1. A profile file that overrides ports, the database name and the Next.js build folder, read by the Makefile after `.env`.
2. A second git worktree for the agent, with its own `.env`.
3. A second Compose project with its own Postgres container.

## Decision outcome

Chosen option: "a profile file", because it separates the 2 stacks with 1 small tracked file and no second copy of anything. A second worktree also needs its own ports and database, so it adds a copy without removing the profile. A second Postgres container costs memory and a second password for no gain: 2 databases in 1 container are already isolated.

**The profiles:**

|                            | Person: `make dev` | Agent: `make dev-agent`                    |
| -------------------------- | ------------------ | ------------------------------------------ |
| Web                        | 3000               | 3100                                       |
| Backend                    | 8080               | 8180                                       |
| Database                   | `solarlayout`      | `solarlayout_agent`, in the same container |
| Next.js build folder       | `web/.next`        | `web/.next-agent`                          |
| `CLERK_AUTHORIZED_PARTIES` | from `.env`        | `http://localhost:3100`                    |

- `profiles/agent.env` is tracked and holds no secrets. The Makefile reads it after `.env` when `PROFILE=agent`; secrets stay in `.env`, shared by both.
- A profile never changes the `POSTGRES_*` values that Compose reads. A change there would make Compose recreate the shared container. The backend's database name comes from `DATABASE_NAME`, which defaults to `POSTGRES_DB`; `make dev` creates a profile's database if it is missing.
- `make db-reset` under a profile drops and recreates that profile's database only, never the shared volume (`make db-reset-agent`).
- CORS stays off. The browser never calls the backend: the web app's server does, and each profile's web app points at its own backend through `API_BASE_URL`.
- The end-to-end tests keep their own ports (3200 and 3299), so `make verify` runs beside either stack.

**Rules for the agent** (root `CLAUDE.md`): it runs only `make dev-agent`, and stops only processes it started, by task or process ID, never by a name pattern.

### Consequences

Good:

- The engineer's stack keeps running while the agent starts, stops and tests its own.
- The agent's sign-ins create their own rows, so they never mix with the engineer's data.

Bad:

- Both stacks run the same working tree. A file the agent edits reloads in the engineer's dev servers too. Work that must not touch the engineer's running code belongs in a separate worktree.
- `next dev` rewrites the git-ignored `web/next-env.d.ts` to point at its own build folder. Each `pnpm typecheck` regenerates it, so nothing breaks; `web/tsconfig.json` lists the types folders of both build folders.
- Both backends share the Gradle build output in `backend/`. A rebuild for 1 stack replaces the classes the other stack loaded at its own start; restart the other backend to pick up a change.

### Confirmation

The run recorded in [DEVELOPMENT.md, "Local profiles"](../../DEVELOPMENT.md#local-profiles): both stacks up at once, each backend on its own database, and a sign-in on 3100 provisioning the user in `solarlayout_agent` only.

## More information

- [Sequence of work, local tooling](../architecture/software-architecture.md#local-tooling)
- [ADR 020](020-local-first-build-in-10-phases.md), [ADR 027](027-clerk-sign-up-and-session-tokens.md)
- Issue [#6](https://github.com/rensaar/solarlayout-groundmount/issues/6)
