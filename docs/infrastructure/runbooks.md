# Runbooks

What to do, step by step. Replace `staging` with the environment. Set the AWS profile first: `export AWS_PROFILE=solarlayout-readonly` to look, and `journium-dev` only for a change that Arun Patra said yes to ([2 profiles](README.md#2-profiles)).

**Status:** a runbook that has been tried for real says when, under its title.

## Deploy

_Done for real on 29 Dec 2026. The checks took 10 minutes, and the rest 9._

1. On GitHub, open **Actions**, **Deploy**, **Run workflow**. Choose the environment and the branch: any branch for Staging, and `main` only for Production ([ADR 059](../adr/059-staging-deploys-from-any-branch.md)).
2. The job stops when the branch has a migration that `main` does not have. Then it runs every check, builds the image, migrates the database, starts the API and publishes the web app.
3. Read its summary: it names the branch and the commit, and says that both addresses answer.

If a step fails, the job stops. The API of before keeps running, because ECS replaces it only when the new one is healthy.

## Go back to the version before

_Not tried yet._

The database is not taken back. Each migration works with the version before it (architecture, "Environments and deployment"), so the older API runs on the newer schema.

1. Find the task definitions, newest first:

   ```bash
   aws ecs list-task-definitions --family-prefix groundmount-staging-api --sort DESC --max-items 5
   ```

2. Start the one before, and wait until it is stable:

   ```bash
   aws ecs update-service --cluster groundmount-staging --service groundmount-staging-api --task-definition groundmount-staging-api:<number>
   ```

   ```bash
   aws ecs wait services-stable --cluster groundmount-staging --services groundmount-staging-api
   ```

3. The web app:
   - **Staging:** deploy a commit that works. Make a branch at that commit, and run **Deploy** on it. This also deploys the API of that commit.
   - **Production:** in Vercel, open the project's **Deployments**, and choose **Instant Rollback** on the one before. Vercel has it for Production only.
4. Write in the issue what was wrong. The next deployment from `main` brings the newest version again.

## Something is down

_Not tried yet._

1. Does the API answer? It says `{"status":"UP"}` when it is well:

   ```bash
   curl -s https://groundmount-api-staging.solarlayout.app/actuator/health/readiness
   ```

2. What does ECS say? The newest events come first:

   ```bash
   aws ecs describe-services --cluster groundmount-staging --services groundmount-staging-api --query 'services[0].[desiredCount,runningCount,events[:5].message]'
   ```

3. What do the logs say?

   ```bash
   aws logs tail /groundmount/staging/backend --since 30m
   ```

4. Is anything missing? `infra/aws/check.sh staging`

| What you see                          | Likely cause                                            | Do                                       |
| ------------------------------------- | ------------------------------------------------------- | ---------------------------------------- |
| 503 from the API's address            | No healthy task                                         | Read the events and the logs             |
| The task stops again and again        | A setting or a secret is wrong, or the database is down | Read the logs; the first error names it  |
| `OutOfMemoryError` in the logs        | A file is too large for the machine                     | Note the file on issue 112               |
| The web app works and has no data     | It cannot reach the API                                 | Check `API_BASE_URL` in Vercel           |
| Uploading a file fails in the browser | The bucket does not know the web app's address          | Run `infra/aws/03-storage.sh staging`    |
| Every product of the company is down  | The shared database server                              | RDS in the AWS console, `solarlayout-db` |

## Stop and start staging

_Not tried yet._ Stopped, staging saves about $25 a month. The load balancer is still paid for.

```bash
aws ecs update-service --cluster groundmount-staging --service groundmount-staging-api --desired-count 0
```

Start it again with `--desired-count 1`, or with a deployment.

## Change a secret

_Not tried yet._

**A database password.** The API has no database for about a minute.

1. Make a new value. Nobody sees it:

   ```bash
   aws secretsmanager get-random-password --password-length 40 --exclude-punctuation --query RandomPassword --output text | tr -d '\n' | aws secretsmanager put-secret-value --secret-id groundmount/staging/database-api-password --secret-string file:///dev/stdin
   ```

2. Give it to the database, in your own terminal: `infra/aws/05-database.sh staging`
3. Restart the API, which reads secrets only when it starts:

   ```bash
   aws ecs update-service --cluster groundmount-staging --service groundmount-staging-api --force-new-deployment
   ```

**The Clerk key.** Make a new key in Clerk, and keep the old one for now. Store the new one in the AWS console, under Secrets Manager, `groundmount/staging/clerk-secret-key`. Change it in Vercel too, as `CLERK_SECRET_KEY`. Do step 3 above, deploy the web app, sign in once, and then delete the old key in Clerk.

## Restore the database

_Not tried yet._ AWS restores a whole server, never 1 database. So restore to a temporary server, and copy only ours. The other products keep running.

1. Stop the API, so that nothing more is written ([Stop and start staging](#stop-and-start-staging)).
2. Restore the server to a moment before the problem, in UTC:

   ```bash
   aws rds restore-db-instance-to-point-in-time --source-db-instance-identifier solarlayout-db --target-db-instance-identifier groundmount-restore --restore-time <2026-12-29T05:30:00Z> --db-instance-class db.t4g.medium --no-multi-az
   ```

3. Wait until it is available, which can take 20 minutes or more:

   ```bash
   aws rds wait db-instance-available --db-instance-identifier groundmount-restore
   ```

4. Copy `groundmount_staging` out of it with `pg_dump --format=custom`, as the administrator.
5. On `solarlayout-db`, rename our damaged database, make a new one with `infra/aws/05-database.sh staging`, and load the copy with `pg_restore --no-owner --no-privileges` as the migration login, so that it owns the tables. It may report errors for PostGIS, which the script has made already and which this login does not own. Compare the number of rows of a few tables before you go on.
6. Start the API, and check a project that you know.
7. Delete `groundmount-restore`, because it is paid for by the hour. Delete the renamed database after a week.

## Remove a resource

A script does not delete what it no longer names. Delete the resource by hand, after Arun Patra's yes. Take it out of the script and the [inventory](inventory.md) in the same pull request, and run `infra/aws/check.sh staging`.
