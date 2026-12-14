# 022. Own TypeID implementation in the shared kernel

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers
- Supersedes: none
- Amends: none (ADR 011 chose TypeID; this ADR chooses how to implement it)

## Context and problem statement

ADR 011 makes every ID a TypeID over a UUIDv7, stored as `uuid`. The shared kernel needs to encode, decode and generate them. The domain may depend only on the shared kernel, the Kotlin standard library and JTS, so whatever implements TypeID becomes a dependency of every domain module.

## Decision drivers

- The domain's dependency allowlist stays as short as the architecture states.
- The implementation follows TypeID specification 0.3.0 exactly, proven by the specification's own test vectors.
- UUIDv7 generation takes the clock as a port, so tests control time.

## Considered options

1. Write the encoder, decoder and UUIDv7 generator in the shared kernel.
2. Use `com.github.f4b6a3:typeid-java` or `com.fasterxml.uuid:java-uuid-generator`.

## Decision outcome

Chosen option: "write it in the shared kernel". TypeID is a 130-bit Crockford base32 encoding and a prefix check: under 150 lines. `typeid-java` had its last release, 0.3.1, in May 2024 and would add a third-party library to every domain module. The UUIDv7 generator follows RFC 9562 and takes `UtcClock` and a random source.

### Consequences

Good:

- The domain depends on nothing new.
- `TypeIdTest` runs the specification's 0.3.0 valid and invalid vectors (Apache-2.0, attributed in the test resources) and property tests over all 128-bit values.

Bad:

- We maintain the code. A new TypeID specification version means updating the vectors and the code together.

## More information

- [TypeID specification](https://github.com/jetify-com/typeid/tree/main/spec)
- `backend/shared-kernel/src/main/kotlin/com/rensaar/solarlayout/sharedkernel/TypeId.kt`
