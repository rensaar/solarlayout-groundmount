#!/usr/bin/env bash
# The cluster, the logs, the 2 task definitions and the API's service. The
# settings of the API live here. The deployment job copies the newest task
# definition, puts its image in, and starts it. After a change of a setting,
# run this again and then deploy.
. "$(dirname "$0")/lib.sh"
need CLERK_ISSUER
if missing "$(target_group)"; then
  echo "There is no load balancer yet: run 07-load-balancer.sh." >&2
  exit 1
fi
for name in database-api-password database-migrate-password clerk-secret-key; do
  if missing "$(secret_arn "$name")"; then
    echo "The secret $name is missing: run 04-secrets.sh." >&2
    exit 1
  fi
done

if missing "$(aws logs describe-log-groups --log-group-name-prefix "$LOG_GROUP" --query 'logGroups[0].arn')"; then
  aws logs create-log-group --log-group-name "$LOG_GROUP" --tags "product=groundmount,environment=$ENVIRONMENT"
  say "made log group $LOG_GROUP"
fi
aws logs put-retention-policy --log-group-name "$LOG_GROUP" --retention-in-days "$LOG_DAYS"

if [ "$(aws ecs describe-clusters --clusters "$NAME" --query 'clusters[0].status')" != ACTIVE ]; then
  aws ecs create-cluster --cluster-name "$NAME" --tags "${ECS_TAGS[@]}" >/dev/null
  say "made cluster $NAME"
fi

# The image that runs now. Before the first deployment there is none.
image="$(aws ecs describe-task-definition --task-definition "$NAME-api" --query 'taskDefinition.containerDefinitions[0].image' 2>/dev/null || true)"
missing "$image" && image="$ACCOUNT.dkr.ecr.$AWS_REGION.amazonaws.com/$REPOSITORY:none"

setting() { printf '{"name":"%s","value":"%s"}' "$1" "$2"; }
secret() { printf '{"name":"%s","valueFrom":"%s"}' "$1" "$(secret_arn "$2")"; }

define() { # api or migrate, settings, secrets, the rest of the container
  aws ecs register-task-definition --family "$NAME-$1" --requires-compatibilities FARGATE --network-mode awsvpc \
    --runtime-platform cpuArchitecture=ARM64,operatingSystemFamily=LINUX --cpu "$API_CPU" --memory "$API_MEMORY" \
    --execution-role-arn "arn:aws:iam::$ACCOUNT:role/$NAME-start" --task-role-arn "arn:aws:iam::$ACCOUNT:role/$NAME-api" \
    --tags "${ECS_TAGS[@]}" --container-definitions '[{"name":"backend","image":"'"$image"'","essential":true,
      "environment":['"$2"'],"secrets":['"$3"'],'"$4"'
      "logConfiguration":{"logDriver":"awslogs","options":{"awslogs-group":"'"$LOG_GROUP"'","awslogs-region":"'"$AWS_REGION"'","awslogs-stream-prefix":"'"$1"'"}}}]' \
    --query 'taskDefinition.taskDefinitionArn'
}

database="$(setting POSTGRES_HOST "$(database_host)"),$(setting POSTGRES_PORT 5432),$(setting DATABASE_NAME "$DATABASE")"
api_secrets="$(secret POSTGRES_PASSWORD database-api-password),$(secret CLERK_SECRET_KEY clerk-secret-key)"
migrate_secrets="$(secret POSTGRES_PASSWORD database-migrate-password)"

define migrate "$database,$(setting POSTGRES_USER "${DATABASE}_migrate")" "$migrate_secrets" '"command":["migrate"],'
api="$(define api "$database,$(setting POSTGRES_USER "${DATABASE}_api"),$(setting CLERK_ISSUER "$CLERK_ISSUER"),$(setting CLERK_AUTHORIZED_PARTIES "https://$WEB_DOMAIN"),$(setting S3_BUCKET "$BUCKET"),$(setting AWS_REGION "$AWS_REGION")" \
  "$api_secrets" '"portMappings":[{"containerPort":'"$BACKEND_PORT"',"protocol":"tcp"}],')"
say "defined $api"

# It starts with no task, because there is no image yet. The first deployment
# starts API_COUNT tasks. A task has a public address, to reach AWS and Clerk
# without a NAT gateway, and only the load balancer can reach it.
if [ "$(aws ecs describe-services --cluster "$NAME" --services "$NAME-api" --query 'services[0].status')" != ACTIVE ]; then
  aws ecs create-service --cluster "$NAME" --service-name "$NAME-api" --task-definition "$api" --desired-count 0 \
    --launch-type FARGATE --health-check-grace-period-seconds 180 \
    --deployment-configuration 'deploymentCircuitBreaker={enable=true,rollback=true},minimumHealthyPercent=100,maximumPercent=200' \
    --network-configuration "awsvpcConfiguration={subnets=[$(subnets | tr ' ' ',')],securityGroups=[$(security_group "$NAME-api")],assignPublicIp=ENABLED}" \
    --load-balancers "targetGroupArn=$(target_group),containerName=backend,containerPort=$BACKEND_PORT" \
    --propagate-tags SERVICE --tags "${ECS_TAGS[@]}" >/dev/null
  say "made service $NAME-api with no task"
fi
say "service is ready for a deployment"
