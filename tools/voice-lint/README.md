# Voice linter, vendored

`voice_lint.py` is an unchanged copy of the Rensaar Voice V1 linter, so that
`make verify` checks the message catalogs on any machine, with or without
the Claude plugin installed (ADR 024). Do not edit it here.

| Field   | Value                                                                                            |
| ------- | ------------------------------------------------------------------------------------------------ |
| Source  | `SolarLayout/claude-plugins`, `plugins/rensaar-voice/skills/rensaar-voice/scripts/voice_lint.py` |
| Plugin  | rensaar-voice 1.0.1                                                                              |
| Commit  | d275b0f (12 Dec 2026)                                                                            |
| SHA-256 | `02ef27195db7f8cea54b898ea5834ff46ea4410bd0bcb18faa5173aaf756c52a`                               |

`scripts/voice-lint-catalogs.py` checks this file's SHA-256 before it runs,
so a hand edit fails the build. To update the copy, follow
[DEVELOPMENT.md](../../DEVELOPMENT.md#voice-lint), "Updating the voice linter".
