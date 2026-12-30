# Infrastructure

Where SolarLayout ground-mount runs, and how to look after it. The decisions are in [ADR 055](../adr/055-staging-before-terrain-deployed-by-a-person.md), [ADR 056](../adr/056-1-aws-account-1-database-server-web-on-vercel.md) and [ADR 057](../adr/057-aws-resources-from-scripts.md).

**Status, 29 Dec 2026:** staging runs.

| Document                        | Use it to                                                        |
| ------------------------------- | ---------------------------------------------------------------- |
| This page                       | See the whole, and make an environment                           |
| [Inventory](inventory.md)       | Find a resource, what it is for and what it costs                |
| [Runbooks](runbooks.md)         | Deploy, go back, restore, change a secret, or find what is wrong |
| [`infra/aws/`](../../infra/aws) | Read or run the scripts                                          |

## The whole

```mermaid
flowchart LR
  person["A person<br/>in the browser"] --> web["Web app<br/>Vercel, Mumbai"]
  person -->|"sign in"| clerk["Clerk"]
  person -->|"uploads a land file"| files[("Files<br/>S3")]
  web -->|"HTTPS"| lb["Load balancer"]
  subgraph aws["AWS, Mumbai (ap-south-1)"]
    lb --> api["API<br/>ECS on Fargate"]
    api --> files
    api --> db[("Database<br/>on the shared RDS server")]
    migrate["Migration<br/>runs once in each deployment"] --> db
  end
  api --> clerk
```

- **The internet reaches only the load balancer.** The API accepts requests from the load balancer only.
- **The API's task has a public address,** to reach Clerk and AWS without a NAT gateway, which would cost more than the API. Its security group lets nothing in from the internet.
- **The migration is the same image** with the argument `migrate`, and a database login of its own. The API's login cannot change the schema.
- **The API's address is not below the web app's.** The web app's name points to Vercel, and Vercel's DNS lets only 4 certificate authorities issue for it and for every name below it. Amazon is not one of them ([ADR 056](../adr/056-1-aws-account-1-database-server-web-on-vercel.md)).
- **No AWS key is stored anywhere.** The API and the deployment job use roles.

## Environments

|          | Staging                                      | Production                           |
| -------- | -------------------------------------------- | ------------------------------------ |
| Web app  | `groundmount.staging.solarlayout.app`        | `groundmount.solarlayout.app`        |
| API      | `groundmount-api-staging.solarlayout.app`    | `groundmount-api.solarlayout.app`    |
| Names    | `groundmount-staging-…`                      | `groundmount-production-…`           |
| Settings | [`staging.env`](../../infra/aws/staging.env) | `production.env`, not written yet    |
| Made     | 29 Dec 2026                                  | When the product is feature complete |

Each environment has a Clerk application of its own, with users and keys of its own. Staging uses the production instance of **SolarLayout Groundmount (Staging)**, and never its development instance. Production will use another application, **SolarLayout Groundmount**. Local work uses **SolarLayout Groundmount (local)**.

They share the AWS account, its network, the database server and the image registry, and nothing else.

## 2 profiles

| Profile                | For                                                 | What it can do                                                                                                                                                         |
| ---------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `solarlayout-readonly` | Looking: logs, states, settings, metrics            | Reads. AWS refuses every change. It opens no secret, no customer's file, and no other product's logs                                                                   |
| `journium-dev`         | A change that Arun Patra said yes to, and only that | Everything in the account, also in the company's other products and on the shared database server. Say first what will change, what it costs, and how it can be undone |

`solarlayout-readonly` is a role, so it has no key of its own. [`read-only.sh`](../../infra/aws/read-only.sh) makes it, for the whole account. On a Mac that has `journium-dev`, it is these lines in `~/.aws/config`:

```ini
[profile solarlayout-readonly]
role_arn = arn:aws:iam::378240665051:role/solarlayout-readonly
source_profile = journium-dev
region = ap-south-1
```

## Make an environment

Each step needs Arun Patra's yes before it runs on AWS. A script can run twice without harm. Run them from the repository, with the AWS profile of the company's account:

```bash
export AWS_PROFILE=journium-dev
```

| Step | Run                                     | What it does                                                   | A person has to                                             |
| ---- | --------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------- |
| 1    | `infra/aws/01-network.sh staging`       | Security groups, and 1 rule for our API on the database server |                                                             |
| 2    | `infra/aws/02-certificate.sh staging`   | Asks for the API's certificate                                 | Make the DNS entry that it shows                            |
| 3    | `infra/aws/03-storage.sh staging`       | The bucket and the image registry                              |                                                             |
| 4    | `infra/aws/04-secrets.sh staging`       | The secrets                                                    | Run it in a terminal, and type the Clerk secret key         |
| 5    | `infra/aws/05-database.sh staging`      | The database and its 2 logins                                  | Run it in a terminal, and type the administrator's password |
| 6    | `infra/aws/06-roles.sh staging`         | The roles                                                      |                                                             |
| 7    | `infra/aws/07-load-balancer.sh staging` | The load balancer, once the certificate is issued              | Make the DNS entry that it shows                            |
| 8    | `infra/aws/08-service.sh staging`       | The cluster, the logs and the API's service, with no task      | Write `CLERK_ISSUER` in `staging.env` first                 |
| 9    | `infra/aws/check.sh staging`            | Reads only: says what is missing or not ours                   |                                                             |

Then the first deployment starts the API ([Runbooks](runbooks.md#deploy)).

## Rules

- A change on AWS changes its script and these documents in the same pull request.
- Nobody changes a resource in the AWS console. If it has to be done in an emergency, write it here the same day.
- No secret is in a script, a setting file or a document. They name where it is kept.
- Every resource has the tags `product=groundmount` and `environment`.

## Open, for before the first client

- **A spending alert** on the AWS account.
- **The database server is reachable from the internet,** with a password. Other products connect that way, so find out what does before it is closed. Our API already has a rule of its own that keeps working.
- **Our database logins can connect to the other products' databases,** because Postgres allows that to every login unless the right is taken away there. They have no rights on tables that those products have not given to everyone. Taking the right away changes the other products' databases, so it goes with the point above.
- **Backups** are kept for 7 days. They become 30.
