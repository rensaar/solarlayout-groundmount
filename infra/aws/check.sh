#!/usr/bin/env bash
# Reads only. Compares what AWS has with what these scripts make, and names
# anything that is missing, or that has our tags and is not ours.
. "$(dirname "$0")/lib.sh"

wrong=0
expect() { # what, the answer of AWS
  if missing "$2"; then
    echo "MISSING  $1"
    wrong=1
  else
    echo "ok       $1"
  fi
}
quiet() { "$@" 2>/dev/null || true; }

expect "security group $NAME-load-balancer" "$(security_group "$NAME-load-balancer")"
expect "security group $NAME-api" "$(security_group "$NAME-api")"
expect "certificate $API_DOMAIN" "$(certificate)"
expect "bucket $BUCKET" "$(quiet aws s3api get-bucket-location --bucket "$BUCKET")"
expect "registry $REPOSITORY" "$(quiet aws ecr describe-repositories --repository-names "$REPOSITORY" --query 'repositories[0].repositoryArn')"
for name in database-api-password database-migrate-password clerk-secret-key; do
  expect "secret groundmount/$ENVIRONMENT/$name" "$(secret_arn "$name")"
done
for name in start api deploy; do
  expect "role $NAME-$name" "$(quiet aws iam get-role --role-name "$NAME-$name" --query Role.Arn)"
done
expect "role solarlayout-readonly" "$(quiet aws iam get-role --role-name solarlayout-readonly --query Role.Arn)"
expect "load balancer $NAME" "$(load_balancer)"
expect "target group $NAME-api" "$(target_group)"
expect "log group $LOG_GROUP" "$(aws logs describe-log-groups --log-group-name-prefix "$LOG_GROUP" --query 'logGroups[0].arn')"
expect "cluster $NAME" "$(aws ecs describe-clusters --clusters "$NAME" --query "clusters[?status=='ACTIVE'].clusterArn | [0]")"
expect "service $NAME-api" "$(quiet aws ecs describe-services --cluster "$NAME" --services "$NAME-api" --query "services[?status=='ACTIVE'].serviceArn | [0]")"

# Resources with our tags whose name none of our scripts gives. ECS makes a
# network interface for each task, with our tags and a name of its own.
extra="$(aws resourcegroupstaggingapi get-resources --tag-filters Key=product,Values=groundmount "Key=environment,Values=$ENVIRONMENT" \
  --query 'ResourceTagMappingList[].ResourceARN' | tr '\t' '\n' |
  grep -vE "$NAME|groundmount/$ENVIRONMENT/|:security-group(-rule)?/|:certificate/|:network-interface/" || true)"
if [ -n "$extra" ]; then
  echo "NOT OURS BY NAME:"
  echo "$extra"
  wrong=1
fi
exit "$wrong"
