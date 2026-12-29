# 004. Postgres with PostGIS on Amazon RDS

- Status: Accepted
- Date: 14 Dec 2026
- Deciders: the 2 platform engineers
- Amended by: [ADR 056](056-1-aws-account-1-database-server-web-on-vercel.md), for the RDS instance of each environment

## Context and problem statement

The product stores relational data and site geometry: boundary parcels, obstructions and exclusions. We need to decide where geometry lives and which database holds the product data.

## Decision drivers

- Tenant isolation is enforced in the persistence layer, so fewer data stores means fewer places to enforce it.
- Geometry must be stored in WGS84 (`EPSG:4326`) and mapped through the ORM.
- Local, test, staging and production should run the same database engine.
- The database should be a managed service with encryption at rest.

## Considered options

1. Postgres with PostGIS on Amazon RDS, holding all product data.
2. A separate geospatial store next to a relational database.

## Decision outcome

Chosen option: "Postgres with PostGIS on RDS", because 1 database holds all product data in 1 shared schema, geometry included. A separate geospatial store would add a second store to run and to keep tenant-isolated.

Large raster data is not in the database. Each DEM is stored as a Cloud-Optimized GeoTIFF in Amazon S3, and the database keeps only the reference.

### Consequences

Good:

- Hibernate Spatial maps PostGIS geometry in the Site adapter.
- Local work uses `postgis/postgis` in Docker Compose, and adapter tests use Testcontainers Postgres with PostGIS.
- RDS gives encryption at rest, and the application role cannot alter the schema.

Bad:

- Staging and production each need their own RDS instance.
- Availability targets, backups and multi-AZ setup are open items, not yet decided.

## More information

- [Data and persistence](../architecture/software-architecture.md#data-and-persistence)
- [Core domain model](../architecture/software-architecture.md#core-domain-model)
- [Environments and deployment](../architecture/software-architecture.md#environments-and-deployment)
- Related: [007](007-shared-schema-tenant-isolation.md)
