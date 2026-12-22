# 052. Calls and database reads stay fixed as a site grows

- Status: Accepted
- Date: 22 Dec 2026
- Deciders: Arun Patra
- Supersedes: none
- Amends: the architecture document's row on pagination, for a list that a page shows whole

## Context and problem statement

[ADR 050](050-time-and-memory-have-limits.md) limits the time and memory of the work itself. It does not limit how often the web app calls the backend, or how often the backend reads the database. On a developer's machine both are next to each other, so each extra trip costs almost nothing. On AWS the database is across a network and a Fargate task is small, so each trip costs time. The screen for a new file over a site read its list of changes in about 79 calls, and each call loaded the whole draft. This ADR answers how many trips 1 action may make.

## Decision drivers

- A screen that is quick on a developer's machine is also quick on AWS.
- The number of trips can be counted anywhere. Their time cannot.

## Considered options

1. Fixed numbers of calls and reads, checked in review and by 1 small test.
2. Tests of speed in containers with small limits.

## Decision outcome

Chosen option: "fixed numbers of calls and reads", because a count gives the same answer on every machine. Tests of speed in containers lost for now: they cost time on each change. [Issue 112](https://github.com/rensaar/solarlayout-groundmount/issues/112) measures speed on small machines once.

1. **Calls.** 1 action of a person makes a fixed number of calls to the backend. The number never grows with the site. A page never reads a whole list page by page: such a list comes in 1 read.
2. **Database.** 1 request makes a fixed number of database reads, whatever the size of the site, and never loads the same draft twice. Writes go in batches, and only for what changed.
3. **Data.** An answer holds only what the page uses, and large answers are compressed.
4. **Exceptions.** An exception needs its reason in the code, as in ADR 050.

### Consequences

Good:

- The time of an action on AWS can be estimated from its count of trips.

Bad:

- A list that a page shows whole comes in 1 large answer. Compression and rule 3 keep it small.

### Confirmation

- `SiteDatabaseCallsTest` opens a draft and changes 1 shape, with 10 shapes and then with 100, on the real database. The count of database calls is the same.
- Rules 1 and 3 are checked in review. A pull request that changes a large answer gives its size, compressed and not compressed, beside its time and memory.

## More information

- [Keep geometry fast](../how-to/keep-geometry-fast.md), for the work between the reads.
