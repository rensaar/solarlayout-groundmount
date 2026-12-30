# SolarLayout ground-mount: standing rules for Claude Code

This repository is the SolarLayout ground-mount platform: a B2B, multi-tenant
product for utility-scale solar design, built to grow into wind, BESS and EMS.
It is a Kotlin and Spring Boot modular monolith with a Next.js web app, on
Postgres with PostGIS, with Clerk as the identity provider.

The architecture is [`docs/architecture/software-architecture.md`](docs/architecture/software-architecture.md).
The build plan is [`CLAUDE_CODE_PROMPT.md`](CLAUDE_CODE_PROMPT.md). What comes
next, in order, is the roadmap,
[issue 122](https://github.com/rensaar/solarlayout-groundmount/issues/122). Tooling and
every local procedure are in [`DEVELOPMENT.md`](DEVELOPMENT.md) (written in
phase 0). A new context, endpoint, field, migration or string follows its
guide in [`docs/how-to/`](DEVELOPMENT.md#repository-layout). Each bounded
context's domain model is in [`docs/domain/`](docs/domain/README.md).

## Standard of work

Build at high speed, with no proof-of-concept code. Every line that reaches
`main` is production code: designed, tested and documented. Act as a senior
staff engineer with long experience in domain-driven design and software
architecture, who also respects business constraints. Speed comes from
sequence, scope and tooling, never from lower standards.

**Simple, not simpler.** Decide as a senior staff engineer who also knows
software processes, the life of a product and what it costs to run. Before a
decision, ask:

- Does it happen in real use? What cannot happen gets no code and no test.
- What does it cost each time: to run, in CI, and for the next person who
  reads it?
- Would we want it copied? A bad example becomes the pattern, and the code
  rots from there. Mend it, or say so, before others build on it.
- Will it come back? Then make it last: a check in the build where that is
  possible, otherwise a short guide with a link from here. Remove what it
  replaces.

Each phase ends with `docs/how-to/verify-phase-<n>.md`: a walkthrough with
the commands and addresses that show each part of the phase running locally,
and what each should show, taken from a real run.

Work from the sources, never from a summary or a task label. Before building
each layer, re-read the approved plan and the architecture's section for it,
and keep a decision's words in the task that carries it. Before the phase
report, check each item of the plan and the phase's row against the code; if
the code differs, stop and ask.

## Authority

- **Architecture:** the architecture document > `CLAUDE_CODE_PROMPT.md` > your
  own judgement. If you find a real problem in the architecture, stop and say
  so. Do not work around it.
- **Visual design:** the Rensaar Web Design System (brand book > tokens > the
  component's card) > `@rensaar/ui` > this repository's docs > your own
  judgement.
- **Words:** Rensaar Voice V1. The app owns its words, not the design system
  ([ADR 044](docs/adr/044-the-app-owns-its-words.md)).
- A settled decision is an ADR in `docs/adr/`. Changing one takes a new ADR.

## Architecture rules

- **Hexagonal and DDD.** `domain` depends on nothing but the shared kernel,
  the Kotlin standard library and JTS. `application` depends on `domain`.
  Adapters depend inward. Never move code to silence a boundary rule: put it
  in the right layer.
- **Contexts talk through published application APIs or domain events.** No
  context reads another context's tables.
- **Tenant isolation.** Every tenant-owned JPA entity has `@TenantId`. The
  tenant comes from the token, never from a request parameter. No native SQL
  outside the allowlisted read adapter.
- **Authorization by permission** (`project:create`, `revision:issue`), never
  by role name or ownership.
- **IDs are TypeIDs** (`prj_`, `usr_`, `ten_`), 1 value class per type.
  Never expose a raw UUID.
- **Quantities in SI** as value classes. Timestamps in UTC.
- **Contract first.** Change the OpenAPI file in `contracts/` before the
  controller or the client.
- **The web app decides nothing about the domain.** `web/` and `packages/ui`
  show what the API says and send what the person did. A limit, a default, a
  measurement of land, a match, whether something is valid, allowed, complete
  or to check: the backend's domain works it out once, and the API says it. If
  a screen needs an answer that the API does not give, change the contract;
  never work it out in the client. How things look, are sorted or are grouped
  on a screen is the client's.
- **An old exception is not an example.** If you find a domain rule in the
  client, or the same rule in 2 places, do not copy it: say so in the pull
  request. A pull request that changes `web/` or `packages/ui` says under
  **Domain rules** which decisions it needs, and which API field gives each.
- **Time and memory.** Work grows at most as n log n, and 1 request at the
  size of `lakhusar_input.kmz` works in 1 GB of heap
  ([ADR 050](docs/adr/050-time-and-memory-have-limits.md)). Before writing or
  changing an algorithm, read
  [Keep geometry fast](docs/how-to/keep-geometry-fast.md).
- **Calls and database reads.** 1 action makes a fixed number of calls, and 1
  request a fixed number of database reads, whatever the size of the site. A
  page never reads a whole list page by page
  ([ADR 052](docs/adr/052-calls-and-database-reads-stay-fixed.md)).

## Domain models

- **How we build.** Work follows [How we build](docs/learn/how-we-build.md):
  model, then contract, then code, then screens, each stage ending at its
  gate. Domain questions go to the design lead with a suggested answer;
  only the domain expert decides and agrees.
- **Model first.** A new context, or a change to an aggregate, an invariant
  or a relationship, changes `docs/domain/<context>/` before the code, in the
  same pull request, as contract first does for the API. Follow
  [Model a domain](docs/learn/model-a-domain.md)
  ([ADR 036](docs/adr/036-domain-models-as-mermaid-in-markdown.md)).
- **Read the model before the code.** Before building or changing a
  context's `domain` or `application` module, read its `model.md`,
  `glossary.md` and the ADRs its `README.md` lists. If the code and the model
  differ, stop and say so.
- **The glossary names the code.** Classes, methods, fields, API properties
  and catalog keys use the context's glossary terms.
- **Never invent a domain fact.** Record what the domain expert says in
  `interview.md` as a Working statement; label anything else an Assumption,
  with what would prove it wrong. Never mark anything Agreed: only the domain
  expert, Arun Patra, agrees a model.
- **Diagrams are Mermaid,** with the stereotypes and the status line that
  [Model a domain](docs/learn/model-a-domain.md#conventions) sets. Render
  each changed diagram with the Mermaid CLI before committing
  ([how](docs/learn/model-a-domain.md#check-that-every-diagram-renders)).
- **The repository is the record.** A whiteboard is a draft sketch. Work in
  your own context's folder only; record a question for another context in
  your own `interview.md` and in the pull request.
- **Domain experts read the docs in Design Review.** `design-review.yaml`
  lists the folders it shows. Keep to its
  [convention](https://github.com/rensaar/design-review-tool/blob/main/docs/convention/design-docs-convention.md).

## Product surfaces

- **The landing page is a mock.** The public landing page is a placeholder
  mock. It is never a source of requirements. Requirements come only from
  `docs/domain/`, the ADRs, the architecture and GitHub issues.
- **Write for the reader's moment.** Before any product text, name who reads
  it and in what state, often a new user who has arrived, and write what
  helps them most then: what the thing is, 1 action, a version per role where
  the next step differs, nothing the product does not do yet, in a neutral,
  ordinary tone
  ([Add a string](docs/how-to/add-a-string.md), step 1).
- **Voice.** Before writing any product text (UI, API error messages,
  emails, reports), invoke `/rensaar-voice:rensaar-voice`. Every product
  string lives in a message catalog, never inline. The voice linter must
  report 0 errors. Change or add a sentence here, in the catalog, and have it
  reviewed in the pull request: never ask Claude Design or `rensaar-ui` for
  words, only for how something looks or behaves.
- **Visual design.** Before building or restyling a screen, read the Rensaar
  Web Design System: the brand book and the component's card in the pinned
  copy, `rensaar-ui/design/web-ds/`, and say its version
  ([ADR 035](docs/adr/035-web-design-system-and-clerk-look.md)). Build only
  from `packages/ui`, `@rensaar/ui` and the theme utilities in
  `@rensaar/ui/theme.css`. No hex, rgb, px or arbitrary Tailwind values
  (`-[...]`), no new colours, no emoji. The `rensaar-design-system` plugin is
  for print: do not use it here.
- **Missing component.** First decide where it belongs
  ([ADR 045](docs/adr/045-product-components-live-in-this-repository.md)).
  A part that an unrelated product could use unchanged is a library finding:
  record it and fix it in `rensaar-ui`, never with a lookalike here. A
  component that knows about this product belongs in `packages/ui`, built from
  `@rensaar/ui`: follow
  [Add a product component](docs/how-to/add-a-product-component.md) and
  [`packages/ui/CLAUDE.md`](packages/ui/CLAUDE.md). Never add one to the
  library.
- **The reference app** (`rensaar-ui-ref-impl-app`) is the template for the
  web app's setup, routes, layers and tests. Business rules live in the
  backend only.

## Testing

- Test logic, not trivia. No tests of getters, data classes, mappers without
  logic, framework behaviour, label text or markup snapshots.
- **Never pin wording in a test.** Refer to the catalog key
  (`messages.projects.title`, the problem's code), or check where text comes
  from and the values it carries (a bound, an ID), not its sentence.
- Domain and application tests run without Spring. Adapter tests run against
  real Postgres through Testcontainers.
- **Stress tests run on the local machine only,** with `make growth`, never in
  `make verify`, a deployment or any other CI
  ([Run a stress test](docs/how-to/run-a-stress-test.md)).
- **Never weaken a check.** Do not disable or loosen a test, lint rule,
  architecture rule or axe rule to get green. If a check fails and cannot be
  fixed cleanly, stop and report.

## Dependencies and versions

- Check the current stable version before adding or upgrading anything
  (`npm view <pkg> version`, Maven Central, the tool's own docs). Read the
  current docs; do not rely on memory.
- If a tool's current setup differs from the architecture document, follow
  the tool and write an ADR.
- `@rensaar/*` packages come only from GitHub Packages, set up as
  `rensaar-ui/docs/PACKAGE-ACCESS.md` describes.

## Signing in locally

To use the signed-in app, sign in as the shared tenant test user
(`claude+clerk_test@example.com`, code `424242`); for the staff admin
screens, as the staff test user (`claude-staff+clerk_test@solarlayout.app`,
same code):
[`docs/how-to/sign-in-as-the-test-user.md`](docs/how-to/sign-in-as-the-test-user.md).
Never create or change Clerk users yourself; ask.

## Running the stack locally

The person runs `make dev` (ports 3000 and 8080). You run only
`make dev-agent` (ports 3100 and 8180, database `solarlayout_agent`), so both
stacks run at once. Storybook is the same: `make storybook` (6007) is the
person's, and you run only `make storybook-agent` (6107):
[DEVELOPMENT.md, "Local profiles"](DEVELOPMENT.md#local-profiles).
Stop only the processes you started, by task or process ID. Never stop
processes by a name pattern (`pkill -f`).

## Secrets

Never write a secret into a tracked file, never print one, never ask for one
in chat. Local secrets live in git-ignored `.env` files; `.env.example`
lists the names with empty values. The `NPM_TOKEN` lives in `~/.npmrc` only.

## Git

- 1 branch per phase or piece of work; small conventional commits.
- **Checks** ([ADR 058](docs/adr/058-checks-run-when-they-are-needed.md)):
  while building, run only the checks for the part you change. Before a pull
  request with code is merged, run `make verify` once, on its final commit,
  with `main` merged in, and write the commit and the result in the pull
  request; if it changes after that, run it again. For documents only, check
  Prettier and the links instead.
- Never bypass the pre-commit hook (`--no-verify`).
- Ask before pushing, adding a remote, or changing any GitHub, Clerk or AWS
  setting.
