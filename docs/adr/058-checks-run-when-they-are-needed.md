# 058. Checks run when they are needed, not on each push

- Status: Accepted
- Date: 29 Dec 2026
- Deciders: Arun Patra, with the DDD session
- Supersedes: none
- Amends: [020](020-local-first-build-in-10-phases.md) (a pre-push hook runs `make verify`), [055](055-staging-before-terrain-deployed-by-a-person.md) (its line that the pre-push hook checks each pull request), and [Speed rules](../architecture/software-architecture.md#speed-rules) in the architecture document

## Context and problem statement

A pre-push hook ran `make verify` on every push. It takes about 3 minutes, and it also ran for a draft, for a document and for deleting a branch. This ADR answers when the checks run, until CI exists.

## Decision drivers

- Nothing reaches `main` or an environment unchecked.
- Nobody waits for a check that tells them nothing new.

## Considered options

1. The full check once before a merge, and again in the deployment job.
2. The full check on every push, by a hook.

## Decision outcome

Chosen option: "the full check once before a merge, and again in the deployment job". Option 2 lost because most pushes are not merged as they are, so most of its runs are repeated.

- **While building:** only the checks for the part that changes.
- **Before a pull request with code is merged:** `make verify` once, on its final commit, with `main` merged in. The pull request names the commit and the result. If the pull request changes after that, run it again.
- **A pull request with documents only:** Prettier and the links. It does not need `make verify`.
- **The deployment job** always runs `make verify` first ([ADR 055](055-staging-before-terrain-deployed-by-a-person.md)).

No check changes. The pre-commit hook stays, and bypassing it with `--no-verify` is not allowed.

### Consequences

Good:

- A push takes seconds, so work is pushed early and often.

Bad:

- A branch on GitHub can be broken until its last check. The pull request says whether the check has run.
- A person, not a hook, makes sure that the check ran. The deployment job is the second gate.

### Confirmation

The reviewer compares the commit that the pull request names with its last commit before the merge.

## More information

- [Speed rules](../architecture/software-architecture.md#speed-rules)
- [Git hooks](../../DEVELOPMENT.md#git-hooks)
