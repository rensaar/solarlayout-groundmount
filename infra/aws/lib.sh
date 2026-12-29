#!/usr/bin/env bash
# Shared by every script here: the environment, the names and small helpers.
# Works with the bash that macOS has (3.2). See docs/infrastructure/README.md.
# shellcheck disable=SC2034 # The scripts that read this file use the names.
set -euo pipefail

ENVIRONMENT="${1:-}"
case "$ENVIRONMENT" in
staging) GITHUB_ENVIRONMENT=Staging ;;
production) GITHUB_ENVIRONMENT=Production ;;
*)
  echo "Usage: $0 staging|production" >&2
  exit 2
  ;;
esac

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SETTINGS="$HERE/$ENVIRONMENT.env"
[ -f "$SETTINGS" ] || {
  echo "$SETTINGS does not exist: this environment has no settings yet." >&2
  exit 2
}
# shellcheck source=staging.env
. "$SETTINGS"

ACCOUNT=378240665051
# GitHub's own numbers for rensaar and this repository. They never change.
GITHUB_OWNER_ID=368223143
GITHUB_REPOSITORY_ID=1496058130
export AWS_REGION=ap-south-1 AWS_DEFAULT_REGION=ap-south-1 AWS_PAGER="" AWS_DEFAULT_OUTPUT=text

# Never make anything in another account by mistake.
[ "$(aws sts get-caller-identity --query Account)" = "$ACCOUNT" ] || {
  echo "This is not the company's AWS account. Set AWS_PROFILE." >&2
  exit 2
}

NAME="groundmount-$ENVIRONMENT"
BUCKET="$NAME-files"
REPOSITORY=groundmount/backend
DATABASE="groundmount_$ENVIRONMENT"
DATABASE_SERVER=solarlayout-db
BACKEND_PORT=8080
LOG_GROUP="/groundmount/$ENVIRONMENT/backend"

TAGS=("Key=product,Value=groundmount" "Key=environment,Value=$ENVIRONMENT")
ECS_TAGS=("key=product,value=groundmount" "key=environment,value=$ENVIRONMENT")
EC2_TAGS="Tags=[{Key=product,Value=groundmount},{Key=environment,Value=$ENVIRONMENT},{Key=Name,Value=%s}]"

say() { echo "[$ENVIRONMENT] $*"; }

# An answer of AWS's text output that means "nothing found".
missing() { [ -z "$1" ] || [ "$1" = None ]; }

# The value of a setting that has to be there, for example `need CLERK_ISSUER`.
need() {
  [ -n "${!1:-}" ] || {
    echo "$1 is empty in $SETTINGS." >&2
    exit 1
  }
}

vpc() { aws rds describe-db-instances --db-instance-identifier "$DATABASE_SERVER" --query 'DBInstances[0].DBSubnetGroup.VpcId'; }
database_host() { aws rds describe-db-instances --db-instance-identifier "$DATABASE_SERVER" --query 'DBInstances[0].Endpoint.Address'; }
database_group() { aws rds describe-db-instances --db-instance-identifier "$DATABASE_SERVER" --query 'DBInstances[0].VpcSecurityGroups[0].VpcSecurityGroupId'; }

# 2 subnets in 2 zones: what a load balancer needs, and no more, because each
# one has a public address that is paid for.
subnets() {
  aws ec2 describe-subnets --filters "Name=vpc-id,Values=$(vpc)" "Name=availability-zone,Values=ap-south-1a,ap-south-1b" \
    --query 'Subnets[].SubnetId' | tr '\t' ' '
}

security_group() {
  aws ec2 describe-security-groups --filters "Name=vpc-id,Values=$(vpc)" "Name=group-name,Values=$1" --query 'SecurityGroups[0].GroupId'
}
certificate() {
  aws acm list-certificates --query "CertificateSummaryList[?DomainName=='$API_DOMAIN'].CertificateArn | [0]"
}
secret_arn() {
  aws secretsmanager describe-secret --secret-id "groundmount/$ENVIRONMENT/$1" --query ARN 2>/dev/null || true
}
load_balancer() {
  aws elbv2 describe-load-balancers --query "LoadBalancers[?LoadBalancerName=='$NAME'].LoadBalancerArn | [0]"
}
target_group() {
  aws elbv2 describe-target-groups --query "TargetGroups[?TargetGroupName=='$NAME-api'].TargetGroupArn | [0]"
}
