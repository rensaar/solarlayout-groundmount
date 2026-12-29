# 059. Staging deploys from any branch, production from main only

- Status: Accepted
- Date: 29 Dec 2026
- Deciders: Arun Patra, with the DDD session
- Supersedes: none
- Amends: [055](055-staging-before-terrain-deployed-by-a-person.md) (its line that the deployment job runs from `main` only)

## Context and problem statement

[ADR 055](055-staging-before-terrain-deployed-by-a-person.md) lets the deployment job run from `main` only. So nobody can try a change on staging before it is merged. This ADR answers which branches each environment takes.

## Decision drivers

- A change can be tried on AWS before it reaches `main`.
- Staging's database stays usable for `main`.
- Production gets only what is on `main` and ran on staging.

## Considered options

1. Any branch for staging, but not one with a migration that `main` does not have.
2. Any branch for staging, without a limit.
3. `main` only, for both.

## Decision outcome

Chosen option: "any branch for staging, but not one with a migration that `main` does not have". Option 3 lost because a fault that shows only on AWS would be found after the merge.

Option 2 lost because of the database. It keeps the migration of a branch after the branch is gone. The next deployment from `main` still works, with only a warning in the log. A later one fails, when `main` gets a migration with the same number or a lower one. By then, the cause is hard to see, and a person has to repair the database.

- **Staging** takes any branch. The job compares the branch with `main` before it changes anything. It stops when the branch adds or changes a migration, and names the files.
- **A branch that is only behind `main`** can be deployed. Each migration works with the version before it, so older code runs on the newer database.
- **Production** takes `main` only, and only a commit that ran on staging.
- **The job's summary** names the branch and the commit.

### Consequences

Good:

- A change can be tried on staging before its merge, and an older version can be put back there.

Bad:

- Staging can run code that is not on `main`. The summary of the last deployment says which.
- A change with a migration cannot be tried on staging before the migration is on `main`.
- GitHub runs the job as the branch has it, so a branch that changes the job can also change its checks. For Production, the rule of the GitHub environment still holds.

### Confirmation

The deployment job makes the comparison. The GitHub environment `Production` allows `main` only.

## More information

- [Deployment](../../DEVELOPMENT.md#deployment)
- [Runbooks](../infrastructure/runbooks.md#deploy)
