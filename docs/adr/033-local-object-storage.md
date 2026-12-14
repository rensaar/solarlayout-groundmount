# 033. Local object storage: SeaweedFS and the AWS SDK, with uploads through presigned URLs

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers, with the product owner
- Supersedes: none
- Amends: architecture, "Local tooling" (local services: LocalStack for S3) and "Async work, files and integration on AWS" (library: Spring Cloud AWS for S3)

## Context and problem statement

The architecture runs S3, SQS and SNS locally in LocalStack from phase 4, and reaches them through Spring Cloud AWS. Since March 2026, LocalStack ships as 1 image that needs an account and an auth token, and its free plan forbids commercial use. Spring Cloud AWS has no stable release for Spring Boot 4 (4.3.0-M1 is a milestone). Phase 4 needs S3 locally and in tests for PAN and OND uploads.

## Decision drivers

- A fresh clone runs without an account or a paid licence (phase 0 exit check).
- Only stable releases reach `main`.
- Production uses Amazon S3; the local service must accept the same SDK calls, presigned URLs and CORS rules.
- Uploads go straight to S3 through presigned URLs, scoped by tenant prefix (architecture, "Files").

## Considered options

1. SeaweedFS for S3 locally and in tests, through the AWS SDK for Java 2 behind a storage port.
2. LocalStack with paid seats and an auth token on each machine and in CI.
3. Floci or MiniStack, new emulators of several AWS services.

## Decision outcome

Chosen option 1. LocalStack would need a paid seat per engineer and a token in CI for a service that only stores files. The new emulators launched in 2026 and have little record yet. SeaweedFS is open source (Apache 2.0), released monthly, and its `mini` mode runs S3 in 1 container. A check on version 4.57 showed a presigned PUT from another origin succeeding, its preflight answered with the bucket's CORS rule, and a wrong signature, or a signature used for another key, refused with 403.

- **Storage port:** `ObjectStorage` in `application-support`, implemented in a new `storage-support` module with the AWS SDK for Java 2 (`s3` and its presigner). Spring Cloud AWS can replace the SDK calls once it has a stable release for Spring Boot 4.
- **Uploads:** the API signs a PUT for 1 key, valid for 15 minutes, with the file's exact size signed in, so S3 refuses a different body. Keys sit under `tenants/<ten_>/` for a tenant and `global/` for staff. An import names the key; the API refuses a key outside the caller's prefix.
- **Locally:** Compose runs `chrislusf/seaweedfs` in `mini` mode, pinned, with the bucket created at start and S3 CORS limited to the 2 local web origins. The adapter test runs the same image through Testcontainers.
- **SQS and SNS** are left to phase 6, which first needs them.

### Consequences

Good:

- No account, token or licence is needed to run or test the platform.
- Application code depends on a port, so the S3 client can change without touching a context.

Bad:

- SeaweedFS is not Amazon S3. Staging (phase 9) runs against Amazon S3 and is where a difference would show.
- Phase 6 must choose its local queue service.

### Confirmation

The storage adapter test runs against the pinned SeaweedFS image and checks a presigned PUT, a read and a refused key. `compose.yaml` and the Testcontainers image use the same tag.

## More information

- [Async work, files and integration on AWS](../architecture/software-architecture.md#async-work-files-and-integration-on-aws)
- [LocalStack: single image and auth token](https://blog.localstack.cloud/localstack-single-image-next-steps/)
- Related: [032](032-equipment-catalog-in-the-first-release.md)
