#!/usr/bin/env bash
# The bucket for uploaded files (ADR 033), and the registry for the image.
. "$(dirname "$0")/lib.sh"

if ! aws s3api head-bucket --bucket "$BUCKET" >/dev/null 2>&1; then
  aws s3api create-bucket --bucket "$BUCKET" --create-bucket-configuration "LocationConstraint=$AWS_REGION" >/dev/null
  say "made bucket $BUCKET"
fi
aws s3api put-public-access-block --bucket "$BUCKET" \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-tagging --bucket "$BUCKET" \
  --tagging "TagSet=[{Key=product,Value=groundmount},{Key=environment,Value=$ENVIRONMENT}]"
# The browser uploads straight to the bucket, from the web app's address only.
aws s3api put-bucket-cors --bucket "$BUCKET" --cors-configuration \
  "{\"CORSRules\":[{\"AllowedOrigins\":[\"https://$WEB_DOMAIN\"],\"AllowedMethods\":[\"PUT\"],\"AllowedHeaders\":[\"*\"],\"MaxAgeSeconds\":3000}]}"
aws s3api put-bucket-policy --bucket "$BUCKET" --policy \
  "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Sid\":\"HttpsOnly\",\"Effect\":\"Deny\",\"Principal\":\"*\",\"Action\":\"s3:*\",\"Resource\":[\"arn:aws:s3:::$BUCKET\",\"arn:aws:s3:::$BUCKET/*\"],\"Condition\":{\"Bool\":{\"aws:SecureTransport\":\"false\"}}}]}"

# 1 registry for both environments: production runs the image that ran on
# staging (ADR 055), so it has no environment of its own. No rule deletes old
# images: it could delete the one that production runs, and they cost cents.
if ! aws ecr describe-repositories --repository-names "$REPOSITORY" >/dev/null 2>&1; then
  aws ecr create-repository --repository-name "$REPOSITORY" --image-tag-mutability IMMUTABLE \
    --tags Key=product,Value=groundmount Key=environment,Value=shared >/dev/null
  say "made registry $REPOSITORY"
fi
say "storage is ready"
