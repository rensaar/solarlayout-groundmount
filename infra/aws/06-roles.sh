#!/usr/bin/env bash
# 3 roles: what starts the container, what the API may do, and what the
# deployment job may do. None reaches another product or environment.
. "$(dirname "$0")/lib.sh"

# The numbers are GitHub's own IDs, which do not change when a name does.
# GitHub sends 1 of these 2 forms, by the age and settings of the repository.
GITHUB=token.actions.githubusercontent.com
SUBJECTS="\"repo:rensaar@$GITHUB_OWNER_ID/solarlayout-groundmount@$GITHUB_REPOSITORY_ID:environment:$GITHUB_ENVIRONMENT\",\"repo:rensaar/solarlayout-groundmount:environment:$GITHUB_ENVIRONMENT\""

role() { # name, who may use it, what it may do
  if ! aws iam get-role --role-name "$1" >/dev/null 2>&1; then
    aws iam create-role --role-name "$1" --assume-role-policy-document "$2" --tags "${TAGS[@]}" >/dev/null
    say "made role $1"
  fi
  aws iam update-assume-role-policy --role-name "$1" --policy-document "$2"
  aws iam put-role-policy --role-name "$1" --policy-name access --policy-document "$3"
}

ecs_tasks='{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ecs-tasks.amazonaws.com"},"Action":"sts:AssumeRole","Condition":{"StringEquals":{"aws:SourceAccount":"'$ACCOUNT'"}}}]}'
registry="arn:aws:ecr:$AWS_REGION:$ACCOUNT:repository/$REPOSITORY"
logs="arn:aws:logs:$AWS_REGION:$ACCOUNT:log-group:$LOG_GROUP:*"
ecs="arn:aws:ecs:$AWS_REGION:$ACCOUNT"

role "$NAME-start" "$ecs_tasks" '{"Version":"2012-10-17","Statement":[
  {"Effect":"Allow","Action":"ecr:GetAuthorizationToken","Resource":"*"},
  {"Effect":"Allow","Action":["ecr:BatchGetImage","ecr:GetDownloadUrlForLayer","ecr:BatchCheckLayerAvailability"],"Resource":"'"$registry"'"},
  {"Effect":"Allow","Action":["logs:CreateLogStream","logs:PutLogEvents"],"Resource":"'"$logs"'"},
  {"Effect":"Allow","Action":"secretsmanager:GetSecretValue","Resource":"arn:aws:secretsmanager:'"$AWS_REGION:$ACCOUNT:secret:groundmount/$ENVIRONMENT"'/*"}]}'

# ListBucket makes S3 answer "not found" for a missing file, not "forbidden".
role "$NAME-api" "$ecs_tasks" '{"Version":"2012-10-17","Statement":[
  {"Effect":"Allow","Action":["s3:GetObject","s3:PutObject"],"Resource":"arn:aws:s3:::'"$BUCKET"'/*"},
  {"Effect":"Allow","Action":"s3:ListBucket","Resource":"arn:aws:s3:::'"$BUCKET"'"}]}'

# Only staging puts images in the registry. Production takes one from it.
push=""
[ "$ENVIRONMENT" = staging ] && push=',"ecr:InitiateLayerUpload","ecr:UploadLayerPart","ecr:CompleteLayerUpload","ecr:PutImage"'
role "$NAME-deploy" '{"Version":"2012-10-17","Statement":[{"Effect":"Allow",
  "Principal":{"Federated":"arn:aws:iam::'"$ACCOUNT:oidc-provider/$GITHUB"'"},"Action":"sts:AssumeRoleWithWebIdentity",
  "Condition":{"StringEquals":{"'"$GITHUB"':aud":"sts.amazonaws.com","'"$GITHUB"':sub":['"$SUBJECTS"']}}}]}' \
  '{"Version":"2012-10-17","Statement":[
  {"Effect":"Allow","Action":["ecr:GetAuthorizationToken","ecs:DescribeTaskDefinition","ecs:RegisterTaskDefinition"],"Resource":"*"},
  {"Effect":"Allow","Action":["ecr:DescribeImages","ecr:BatchGetImage","ecr:GetDownloadUrlForLayer","ecr:BatchCheckLayerAvailability"'"$push"'],"Resource":"'"$registry"'"},
  {"Effect":"Allow","Action":["ecs:DescribeServices","ecs:UpdateService"],"Resource":"'"$ecs:service/$NAME/$NAME-api"'"},
  {"Effect":"Allow","Action":"ecs:RunTask","Resource":"'"$ecs:task-definition/$NAME-migrate:*"'","Condition":{"ArnEquals":{"ecs:cluster":"'"$ecs:cluster/$NAME"'"}}},
  {"Effect":"Allow","Action":["ecs:DescribeTasks","ecs:StopTask"],"Resource":"'"$ecs:task/$NAME/*"'"},
  {"Effect":"Allow","Action":"ecs:TagResource","Resource":"'"$ecs:task-definition/$NAME-*:*"'"},
  {"Effect":"Allow","Action":"iam:PassRole","Resource":["arn:aws:iam::'"$ACCOUNT:role/$NAME-start"'","arn:aws:iam::'"$ACCOUNT:role/$NAME-api"'"],"Condition":{"StringEquals":{"iam:PassedToService":"ecs-tasks.amazonaws.com"}}},
  {"Effect":"Allow","Action":["logs:GetLogEvents","logs:FilterLogEvents"],"Resource":"'"$logs"'"}]}'
say "roles are ready"
