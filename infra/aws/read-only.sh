#!/usr/bin/env bash
# The role for looking. AWS itself refuses every change with it, whatever is
# typed. It opens no secret, no customer's file and no other product's logs.
# 1 role for the whole account, so it takes no environment.
set -- staging
. "$(dirname "$0")/lib.sh"

ROLE=solarlayout-readonly
WHO="arn:aws:iam::$ACCOUNT:user/journium-dev"
here="$AWS_REGION:$ACCOUNT"

trust='{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"AWS":"'"$WHO"'"},"Action":"sts:AssumeRole"}]}'

# What has no resource below cannot be limited to 1 product by AWS. It shows
# names, sizes and states. A task definition is left out on purpose: it can
# hold another product's settings in plain text.
access='{"Version":"2012-10-17","Statement":[
  {"Effect":"Allow","Resource":"*","Action":[
    "ecs:DescribeClusters","ecs:DescribeServices","ecs:DescribeTasks","ecs:ListClusters","ecs:ListServices","ecs:ListTasks",
    "elasticloadbalancing:Describe*","rds:Describe*","acm:ListCertificates","acm:DescribeCertificate",
    "ec2:DescribeVpcs","ec2:DescribeSubnets","ec2:DescribeSecurityGroups","ec2:DescribeSecurityGroupRules",
    "ec2:DescribeRouteTables","ec2:DescribeNetworkInterfaces","ec2:DescribeAvailabilityZones",
    "cloudwatch:GetMetricData","cloudwatch:GetMetricStatistics","cloudwatch:ListMetrics","cloudwatch:DescribeAlarms",
    "logs:DescribeLogGroups","logs:GetQueryResults","tag:GetResources"]},
  {"Effect":"Allow","Action":["logs:DescribeLogStreams","logs:GetLogEvents","logs:FilterLogEvents","logs:StartQuery"],
    "Resource":["arn:aws:logs:'"$here"':log-group:/groundmount/*","arn:aws:logs:'"$here"':log-group:/groundmount/*:*"]},
  {"Effect":"Allow","Action":["ecr:DescribeRepositories","ecr:DescribeImages","ecr:ListImages","ecr:GetLifecyclePolicy"],
    "Resource":"arn:aws:ecr:'"$here:repository/$REPOSITORY"'"},
  {"Effect":"Allow","Action":["iam:GetRole","iam:GetRolePolicy","iam:ListRolePolicies","iam:ListAttachedRolePolicies"],
    "Resource":["arn:aws:iam::'"$ACCOUNT"':role/groundmount-*","arn:aws:iam::'"$ACCOUNT:role/$ROLE"'"]},
  {"Effect":"Allow","Action":"secretsmanager:DescribeSecret","Resource":"arn:aws:secretsmanager:'"$here"':secret:groundmount/*"},
  {"Effect":"Allow","Action":["s3:GetBucketLocation","s3:GetBucketCORS","s3:GetBucketPolicy","s3:GetBucketPublicAccessBlock","s3:GetEncryptionConfiguration","s3:GetLifecycleConfiguration"],
    "Resource":"arn:aws:s3:::groundmount-*"}]}'

if ! aws iam get-role --role-name "$ROLE" >/dev/null 2>&1; then
  aws iam create-role --role-name "$ROLE" --description "Looks at SolarLayout ground-mount, and changes nothing" \
    --assume-role-policy-document "$trust" --tags Key=product,Value=groundmount Key=environment,Value=all >/dev/null
  echo "made role $ROLE"
fi
aws iam update-assume-role-policy --role-name "$ROLE" --policy-document "$trust"
aws iam put-role-policy --role-name "$ROLE" --policy-name access --policy-document "$access"
echo "role $ROLE is ready"
