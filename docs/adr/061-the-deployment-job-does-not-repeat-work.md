# 061. The deployment job does not repeat work that passed

- Status: Accepted
- Date: 29 Dec 2026
- Deciders: Arun Patra, with the DDD session
- Supersedes: none
- Amends: [055](055-staging-before-terrain-deployed-by-a-person.md) (its line that the job runs `make verify` first)

## Context and problem statement

The first full deployment took 20 minutes, and GitHub counts each minute. Much of that was work done before: the same files checked again, and each Gradle task run from the start. This ADR answers what the job may skip, and what it may keep between runs.

## Decision drivers

- A cache may save time, and never change a result.
- The job that runs the packages' own code has no way into AWS.
- The parts are GitHub's own. We build no tool for it.

## Considered options

1. Skip `make verify` for exactly the same files, keep Gradle's results, and build the jar in the job that checks the code.
2. Skip the checks of the parts that a change does not touch, by the names of the files.
3. Gradle's own action for GitHub, with its full caching.

## Decision outcome

Chosen option: "skip `make verify` for exactly the same files, keep Gradle's results, and build the jar in the job that checks the code". Option 2 lost because it guesses: a change in 1 part can break another. Option 3 lost because its full caching is not open source, and a price for private repositories is planned.

- **The same files are checked once.** After `make verify` ran in full and passed, the job leaves a mark. Its name holds the Git tree and the versions of Java, Node.js and GitHub's machine. When the mark is there, the job skips `make verify`, and its summary links to the run that passed.
- **The checks of the migrations run each time,** because they compare with `main`, which changes.
- **Gradle has 2 caches.** The libraries are large, and their key comes from the build files. The results of the tasks are small, and each commit saves its own, also when a later check fails. Gradle takes a result only when all inputs of the task are the same.
- **3 jobs.** The first one checks the settings and asks AWS whether the image exists. It runs no package's code. The second one checks the code and builds the jar, with no way into AWS. The third one puts the jar in the image and deploys. It runs no Gradle and saves nothing in a cache.
- **A tick box, `no_cache`,** starts a run that reads no cache.

### Consequences

Good:

- A deployment that cannot work, such as one to Production before Staging, stops in seconds.
- What Gradle's plugins and the backend's tests bring no longer runs in a job that may enter AWS.

Bad:

- GitHub does not sign a cache. Code in a package that runs in the second job can change a cache or the jar. What it brings then runs in our container, not in the job that deploys.
- The web app is still built in the third job. A package in that build can ask for the AWS sign-in ([issue 120](https://github.com/rensaar/solarlayout-groundmount/issues/120)).
- A mark from a branch is not seen on `main`, so the merged files are checked once more there.

### Confirmation

The summary of each run says whether `make verify` ran or was skipped.

## More information

- [Deployment](../../DEVELOPMENT.md#deployment)
- [Issue 171](https://github.com/rensaar/solarlayout-groundmount/issues/171), with the measured times
