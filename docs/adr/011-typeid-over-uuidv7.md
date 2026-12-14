# 011. TypeID semantic IDs over UUIDv7, stored as uuid

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers

## Context and problem statement

Each aggregate needs an ID that is readable in the API, safe to pass around in code and efficient to index. We need 1 ID format for the domain, the database and the API.

## Decision drivers

- A reader should see the type of an ID at a glance.
- Passing the wrong ID to a function should not compile.
- Indexes should stay compact.
- The API should never expose raw UUIDs or database keys.

## Considered options

1. TypeID: a type prefix and a UUIDv7 in base32, stored as a native `uuid` column.
2. Bare UUIDs.
3. Text IDs in the database.

## Decision outcome

Chosen option: "TypeID over UUIDv7, stored as `uuid`", for example `prj_01jf8x5k2m3n4p5q6r7s8t9v0w`. Bare UUIDs carry no type. Text IDs would store the prefix in each row, when the edges can add it.

- **Domain:** 1 Kotlin `@JvmInline value class` per ID type.
- **Database:** native `uuid` columns. UUIDv7 is time-ordered, which keeps indexes compact.
- **Edges:** Jackson and Spring converters and OpenAPI patterns add and check the prefix.

### Consequences

Good:

- Passing a `ProjectId` where a `SiteId` is expected does not compile.
- API consumers and logs see typed IDs such as `prj_`, `usr_` and `ten_`.
- The OpenAPI contracts reject an ID with the wrong prefix.

Bad:

- Each new ID type needs a value class, a prefix and its converters.
- Direct database queries show bare UUIDs, without the prefix.

## More information

- [IDs](../architecture/software-architecture.md#ids)
- [REST API standards](../architecture/software-architecture.md#rest-api-standards)
- Related: [010](010-own-ids-mapped-to-clerk-ids.md)
