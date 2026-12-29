#!/usr/bin/env bash
# Registers the next revision of an ECS task definition: the same as the newest
# one, with another image. The settings in it come from infra/aws/. Prints its ARN. The deployment job uses it
# (.github/workflows/deployment.yml).
#
#   scripts/register-task-definition.sh <name> <image>
set -euo pipefail

aws ecs describe-task-definition --task-definition "$1" --include TAGS --output json |
  jq --arg image "$2" '
    (.taskDefinition
      | del(.taskDefinitionArn, .revision, .status, .requiresAttributes, .compatibilities,
            .registeredAt, .registeredBy, .deregisteredAt)
      | .containerDefinitions[0].image = $image)
    + (if (.tags // []) == [] then {} else {tags: .tags} end)' > "${TMPDIR:-/tmp}/task-definition.json"
aws ecs register-task-definition --cli-input-json "file://${TMPDIR:-/tmp}/task-definition.json" \
  --query 'taskDefinition.taskDefinitionArn' --output text
