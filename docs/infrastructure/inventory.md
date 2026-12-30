# Inventory

Every resource of ground-mount, what it is for, and what it costs. `infra/aws/check.sh staging` compares the names with AWS.

**Status, 29 Dec 2026:** staging runs. Its first deployment was commit `ed9b70d`.

## Staging, on AWS

The costs are for a month of 730 hours, in US dollars before tax, at AWS's list prices for Mumbai on 29 Dec 2026.

| Resource                       | Name                                                                                 | What it is for                                                                  | Script         | Cost           |
| ------------------------------ | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- | -------------- | -------------- |
| Security groups                | `groundmount-staging-load-balancer`, `groundmount-staging-api`                       | Who may reach the load balancer and the API                                     | 01             | 0              |
| Rule on the database server    | Port 5432 from `groundmount-staging-api`                                             | The API reaches the database                                                    | 01             | 0              |
| Certificate                    | `groundmount-api-staging.solarlayout.app`                                            | HTTPS for the API                                                               | 02             | 0              |
| Bucket                         | `groundmount-staging-files`                                                          | Uploaded land and equipment files                                               | 03             | Under 1        |
| Image registry, shared         | `groundmount/backend`                                                                | The images of the backend                                                       | 03             | Under 1        |
| 3 secrets                      | `groundmount/staging/…`                                                              | 2 database passwords and the Clerk key                                          | 04             | 1.20           |
| Database, on the shared server | `groundmount_staging`                                                                | All data of staging                                                             | 05             | 0              |
| Database logins                | `groundmount_staging_api`, `groundmount_staging_migrate`                             | The API, and the migrations                                                     | 05             | 0              |
| Roles                          | `groundmount-staging-start`, `groundmount-staging-api`, `groundmount-staging-deploy` | Start the container, the API, the deployment job                                | 06             | 0              |
| Role for looking               | `solarlayout-readonly`                                                               | Whoever looks at AWS, for all environments ([2 profiles](README.md#2-profiles)) | `read-only.sh` | 0              |
| Load balancer                  | `groundmount-staging`                                                                | Ends HTTPS, and checks that the API is healthy                                  | 07             | 17.45, and use |
| 3 public addresses             | 2 of the load balancer, 1 of the API's task                                          | Reach the internet                                                              | 07, 08         | 10.95          |
| Logs                           | `/groundmount/staging/backend`                                                       | Logs of the API and the migrations, for 14 days                                 | 08             | About 1        |
| Cluster                        | `groundmount-staging`                                                                | Holds the service                                                               | 08             | 0              |
| Service, 1 task                | `groundmount-staging-api`                                                            | The API: 1 vCPU and 2 GB, arm64                                                 | 08             | 21.21          |
| Migration task                 | `groundmount-staging-migrate`                                                        | Runs for less than a minute in each deployment                                  | 08             | 0              |
| **Total**                      |                                                                                      |                                                                                 |                | **About 55**   |

The worker comes with the first job (issue 119), and adds about 25.

## Staging, elsewhere

| Where   | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Who made it         |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------- |
| Vercel  | Project `solarlayout-groundmount`, in the team SolarLayout. Its custom environment `staging` has the address `groundmount.staging.solarlayout.app` and 4 settings. Its Production holds 1 placeholder page, "not open yet", because Vercel does not take a staging deployment while a project is empty. It is not linked to Git                                                                                                                                                            | DDD session, 29 Dec |
| Clerk   | Application **SolarLayout Groundmount (Staging)**, its production instance, on `groundmount.staging.solarlayout.app`. Sign-in by email code. **Test mode is on** (Arun Patra, 29 Dec), so that a tester can sign up with an address such as `name+clerk_test@example.com` and the code `424242`. Anybody can do the same, and can sign in as such a user. So such a user never gets the staff role and never holds a customer's file. In the product's own production, test mode stays off | DDD session, 29 Dec |
| Esri    | Map key **SolarLayout Groundmount (Staging)**, with a basemap privilege only. **It expires at the end of December 2027**, and the satellite picture stops then. Make a new one before, and put it in Vercel as `NEXT_PUBLIC_ESRI_API_KEY`                                                                                                                                                                                                                                                  | Arun Patra, 29 Dec  |
| GoDaddy | 6 entries for Clerk (`clerk`, `accounts`, `clkmail`, `clk._domainkey`, `clk2._domainkey` and `_dmarc`, each below `groundmount.staging`), and those of the API and the web app                                                                                                                                                                                                                                                                                                             | Arun Patra, 29 Dec  |
| GitHub  | Environments `Staging`, from any branch, and `Production`, from `main` only. Staging has 4 variables, and the secrets `VERCEL_TOKEN` and `NPM_TOKEN`. **Both tokens expire at the end of December 2027.** GitHub Free gives the organisation 2,000 minutes a month, for all its private repositories                                                                                                                                                                                       | Arun Patra, 29 Dec  |

## Shared with the company's other products

| Resource        | Name                      | What to know                                                                                                             |
| --------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| AWS account     | `378240665051`            | Mumbai, `ap-south-1`                                                                                                     |
| Network         | The account's default VPC | The database server is in it                                                                                             |
| Database server | `solarlayout-db`          | RDS Postgres 18.7, `db.t4g.medium`, 20 GB, 1 zone, backups for 7 days. Upgraded from 17.6 on 29 Dec 2026, in 3.5 minutes |
