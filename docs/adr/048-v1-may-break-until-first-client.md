# 048. /v1 may take a breaking change until the first deployment or outside client

- Status: Accepted
- Date: 22 Dec 2026
- Deciders: the DDD session, which reviews for Arun Patra
- Supersedes: none
- Amends: [ADR 018](018-rest-contract-first-api.md) (a breaking change means `/v2`), and the Versioning row in [REST API standards](../architecture/software-architecture.md#rest-api-standards)
- Amended by: [ADR 055](055-staging-before-terrain-deployed-by-a-person.md), for what "the first deployment" means

## Context and problem statement

ADR 047 moves the contracted capacity from the project to its contract, so `contractedCapacityAc` leaves the API. That is a breaking change, and ADR 018 answers each of those with `/v2`. Nothing is deployed yet, and the web app in this repository is the only client. This ADR answers when a breaking change may stay on `/v1`.

## Decision drivers

- A version protects clients that change at another time than the API. Today there are none.
- A second version is code to keep, test and remove.
- The rule must end by itself when a client could be hurt.

## Considered options

1. Stay on `/v1` until the first deployment or the first outside client.
2. Start `/v2` for each breaking change from today, as ADR 018 says.
3. Keep the old field beside the new one for a time.

## Decision outcome

Chosen option: "stay on `/v1` until the first deployment or the first outside client". Until the earlier of those 2 moments, a breaking change may stay on `/v1` when the API and the web app change in 1 pull request. After it, ADR 018 applies in full. Option 2 lost because it keeps a version that no client calls. Option 3 lost because 2 fields for 1 value can disagree.

### Consequences

Good:

- The API has 1 shape for each concept, and no code for a client that does not exist.

Bad:

- The pull request that breaks `/v1` changes the contract, the backend and the web app together, so it is larger.
- The person who prepares the first deployment, or gives the first partner access, has to end this rule.

### Confirmation

The TypeScript client is generated from the contract and compiled in `make verify`, so a web app that still uses a removed field does not build.

## More information

- [047](047-a-project-has-a-contract.md), the first change under this rule
- [018](018-rest-contract-first-api.md)
