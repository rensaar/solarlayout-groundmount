# 055. Staging comes before Terrain, and a person starts each deployment

- Status: Accepted
- Date: 29 Dec 2026
- Deciders: Arun Patra, with the DDD session
- Amended by: [058](058-checks-run-when-they-are-needed.md), for what checks a pull request until CI exists, [059](059-staging-deploys-from-any-branch.md), for the branches that staging takes, and [061](061-the-deployment-job-does-not-repeat-work.md), for when `make verify` is skipped
- Supersedes: none
- Amends: [020](020-local-first-build-in-10-phases.md) (CI, infrastructure and deployment come last), [048](048-v1-may-break-until-first-client.md) (what "the first deployment" means), and the phases in [the architecture document](../architecture/software-architecture.md#phases)

## Context and problem statement

[ADR 020](020-local-first-build-in-10-phases.md) puts CI, infrastructure and deployment in phase 9, after every domain. 2 domains, Project and Site, now work from database to screen, and Terrain brings the first heavy jobs. Those jobs need to be tried on machines of the size that production will have. This ADR answers when the product leaves the laptop, how a version gets there, and when CI comes.

## Decision drivers

- The product should not stay for long on a developer's machine only.
- The monthly bills for AWS and GitHub Actions stay small.
- 2 engineers keep the process lean.

## Considered options

1. Staging before Terrain, with a deployment job that a person starts, and CI on pull requests near the end.
2. Staging and CI together, before Terrain.
3. Everything in phase 9, as ADR 020 says.

## Decision outcome

Chosen option: "staging before Terrain, with a deployment job that a person starts". Option 2 lost because CI on each pull request costs money each day and adds waiting. Option 3 lost because problems of memory and speed on small machines would be found last, when they cost most to fix.

- **The order:** staging, then jobs, then Terrain. The second part of the Equipment Catalog comes before Detailed Design.
- **The deployment job** is a GitHub Actions workflow that a person starts for Staging or Production. A push never deploys. It runs from `main` only, and 1 at a time for each environment.
- **It runs `make verify` first,** and changes nothing if a check fails. Then it runs the database migrations, deploys the API and the web app, and checks that both answer.
- **Production takes the image that already ran on staging** ([ADR 001](001-modular-monolith.md)). It is not built again.
- **Production is made when the product is feature complete.** Until then, all testing of the deployed product is on staging.
- **CI on pull requests** comes near the end, before the first client.
- **`/v1` may still break while only staging runs.** In [ADR 048](048-v1-may-break-until-first-client.md), "the first deployment" is the first deployment to production, because staging has no outside client.

### Consequences

Good:

- The product is tried on AWS while it is still small.
- GitHub Actions is paid for only when someone deploys.

Bad:

- Until CI exists, only the pre-push hook checks a pull request, on the machine of the person who pushes. The deployment job is the second gate, so a fault that passes the first is found later than CI would find it.
- `main` can hold changes that staging does not have yet. The job's summary says which commit it deployed.

### Confirmation

The deployment job is the only way to deploy: Vercel's own deployment from Git is off, and the role that deploys to AWS can be used only by that job.

## More information

- [Phases](../architecture/software-architecture.md#phases)
- [056](056-1-aws-account-1-database-server-web-on-vercel.md) and [057](057-aws-resources-from-scripts.md)
- [Issue 121](https://github.com/rensaar/solarlayout-groundmount/issues/121), the order of the work, and [issue 100](https://github.com/rensaar/solarlayout-groundmount/issues/100), what is decided for CI
