# 024. Vendored, pinned copy of the voice linter

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers
- Supersedes: none
- Amends: none (ADR 019 requires the linter in `make verify`; this ADR says how it reaches the repository)

## Context and problem statement

ADR 019 says `voice_lint.py` runs on every message catalog in `make verify` and fails the build on any error. The script ships in the `rensaar-voice` Claude plugin. `make verify` must run on any machine and, from phase 10, in CI, where no plugin is installed.

## Decision drivers

- `make verify` gives the same result on every machine.
- A new linter version is a reviewed change, never a silent one.
- No network access during the build.

## Considered options

1. Copy the script into `tools/voice-lint/`, pinned by source commit and SHA-256.
2. Run the copy inside the installed Claude plugin.
3. Fetch the script from GitHub in the build.

## Decision outcome

Chosen option: "copy the script, pinned". `tools/voice-lint/voice_lint.py` is an unchanged copy of rensaar-voice 1.0.1, `SolarLayout/claude-plugins` commit d275b0f. `scripts/voice-lint-catalogs.py` checks its SHA-256 (`02ef27195db7f8cea54b898ea5834ff46ea4410bd0bcb18faa5173aaf756c52a`) before running, then lints every string in `web/messages/*.json` and in each backend module's `messages/*.properties`.

- The plugin's location differs per machine and is absent in CI.
- Fetching in the build needs the network and a token for a private repository.

### Consequences

Good:

- The voice check runs everywhere `make verify` runs.
- A hand edit to the copy fails the build.

Bad:

- A new linter version needs a manual update of the copy and its checksum. `DEVELOPMENT.md` gives the steps.

## More information

- [ADR 019](019-rensaar-ui-and-voice-enforced.md)
- [tools/voice-lint/README.md](../../tools/voice-lint/README.md)
