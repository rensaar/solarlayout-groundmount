# 021. pnpm version from packageManager without Corepack

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers
- Supersedes: none
- Amends: the "Tool versions" row of the local tooling table in the architecture document

## Context and problem statement

The architecture's local tooling table says pnpm comes from `packageManager` "through Corepack". Node.js 25 and later no longer bundle Corepack. The repository pins Node 26, the current LTS, in `.nvmrc`. We need another way to run the pinned pnpm version.

## Decision drivers

- Tool versions stay pinned in files the build already reads, with no extra version manager.
- The pnpm version should come from 1 file.
- Node should stay on the current LTS.

## Considered options

1. Pin pnpm in `packageManager`, install pnpm 10 or later once per machine, and let pnpm switch itself.
2. Install Corepack separately from npm.
3. Pin Node 24 to keep the bundled Corepack.

## Decision outcome

Chosen option: "pin pnpm in `packageManager` and let pnpm switch itself". The `packageManager` field pins `pnpm@12.29.0`. pnpm 10 and later read this field and switch to that exact version. This is pnpm's `manage-package-manager-versions` setting, on by default. An installed pnpm 10 or later, from Homebrew or the standalone installer, therefore runs the pinned version. We do not use Corepack.

- Installing Corepack from npm adds an extra global tool, and Corepack is no longer maintained as part of Node.
- Pinning Node 24 keeps an older LTS for a tooling convenience.

### Consequences

Good:

- The pnpm version still comes from 1 file, `package.json`.
- Node stays on the current LTS.

Bad:

- Each engineer installs pnpm once per machine. `DEVELOPMENT.md` documents this step.

## More information

- [Local tooling](../architecture/software-architecture.md#local-tooling)
- This ADR changes the "Tool versions" row only. The JDK through Gradle toolchains and Node from `.nvmrc` stay as written.
