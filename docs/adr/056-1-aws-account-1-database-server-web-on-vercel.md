# 056. 1 AWS account and 1 database server, with the web app on Vercel

- Status: Accepted
- Date: 29 Dec 2026
- Deciders: Arun Patra, with the DDD session
- Supersedes: none
- Amends: [004](004-postgres-with-postgis-on-rds.md) (staging and production each need their own RDS instance), and [Environments and deployment](../architecture/software-architecture.md#environments-and-deployment) in the architecture document

## Context and problem statement

The company already runs its other products in 1 AWS account in Mumbai, on 1 RDS Postgres server, with their web apps on Vercel. The architecture asks for an RDS instance for each environment, and leaves the web app's hosting open. This ADR answers where ground-mount runs.

## Decision drivers

- A small startup pays for as little as it can, and runs as few things as it can.
- A mistake in staging must not touch production or another product.
- Local, test, staging and production run the same version of Postgres (ADR 004).

## Considered options

1. The account and the database server that the company has, with databases of our own, and the web app on Vercel.
2. New accounts and new database servers for staging and for production, and the web app on Fargate.

## Decision outcome

Chosen option: "the account and the database server that the company has". Option 2 separates more, but it costs about $45 a month more for staging and at least $150 more for production, for a product that has no client yet.

- **Region:** Mumbai, `ap-south-1`.
- **Database:** 1 database for staging and 1 for production on the server the company has. Each has logins of its own. No login of another product or environment can open it, and staging has a limit on its connections. The server was upgraded from Postgres 17.6 to 18.7 on 29 Dec 2026, so it matches local and test.
- **Everything else is separate for each environment:** services, load balancer, files, queues, secrets, roles and the Clerk application (ADR 008). Both run in the database server's network, to reach it privately, and security groups keep them apart.
- **The backend** is 1 image on Fargate, started as API or as worker. Staging runs 1 of each.
- **The web app** runs on Vercel, with its functions in Mumbai. It reaches the API over the internet. Land files go from the browser straight to S3 ([ADR 033](033-local-object-storage.md)), so Vercel's limit on the size of a request does not affect them.
- **Addresses:** the web app is `groundmount.staging.solarlayout.app`, later `groundmount.solarlayout.app`. The API is `groundmount-api-staging.solarlayout.app`, later `groundmount-api.solarlayout.app`. The API's name is not below a name that points to Vercel, because Vercel's DNS lets only 4 certificate authorities issue there, and Amazon is not one of them.
- **Backups** are kept for 7 days, and for 30 days before the first client.

### Consequences

Good:

- Staging costs about $90 a month on AWS, before tax. This is an estimate until the sizing pass.
- There is no new database server to run.

Bad:

- When the server stops, every product on it stops. A heavy test on staging can slow the others. We look at this again before the first large client.
- A restore works on the whole server. To restore only ours, restore to a temporary server and copy 1 database. A runbook says how.
- An upgrade of the server has to suit every product on it.
- Our logins can connect to the other products' databases, because Postgres allows that to every login unless the right is taken away there. We take it away in the security review before the first client, because it changes those products' databases. Until then, our logins have only the rights there that those products give to everyone.
- The login that sets up AWS can reach every product in the account. The application and the deployment job use narrow roles of their own.

### Confirmation

Before staging is called ready, the setup checks that the API's login cannot change the schema, and a check with the staging role shows that it cannot read production's files or secrets.

## More information

- [Environments and deployment](../architecture/software-architecture.md#environments-and-deployment)
- [055](055-staging-before-terrain-deployed-by-a-person.md) and [057](057-aws-resources-from-scripts.md)
- [Issue 114](https://github.com/rensaar/solarlayout-groundmount/issues/114), with the costs, and [issue 118](https://github.com/rensaar/solarlayout-groundmount/issues/118)
