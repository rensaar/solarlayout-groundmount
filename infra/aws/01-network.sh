#!/usr/bin/env bash
# The security groups: the internet reaches the load balancer, the load
# balancer reaches the API, and the API reaches the database server.
. "$(dirname "$0")/lib.sh"

group() { # name, description
  local id
  id="$(security_group "$1")"
  if missing "$id"; then
    # shellcheck disable=SC2059
    id="$(aws ec2 create-security-group --group-name "$1" --description "$2" --vpc-id "$(vpc)" \
      --tag-specifications "ResourceType=security-group,$(printf "$EC2_TAGS" "$1")" --query GroupId)"
    say "made security group $1" >&2
  fi
  echo "$id"
}

allow() { # group, port, source as the CLI writes it, what it is for
  local found
  found="$(aws ec2 describe-security-group-rules --filters "Name=group-id,Values=$1" \
    --query "SecurityGroupRules[?!IsEgress && FromPort==\`$2\` && (CidrIpv4=='$3' || ReferencedGroupInfo.GroupId=='$3')].SecurityGroupRuleId | [0]")"
  missing "$found" || return 0
  case "$3" in
  sg-*) source="UserIdGroupPairs=[{GroupId=$3,Description=\"$4\"}]" ;;
  *) source="IpRanges=[{CidrIp=$3,Description=\"$4\"}]" ;;
  esac
  aws ec2 authorize-security-group-ingress --group-id "$1" \
    --ip-permissions "IpProtocol=tcp,FromPort=$2,ToPort=$2,$source" >/dev/null
  say "allowed port $2 into $1 from $3"
}

balancer="$(group "$NAME-load-balancer" "Ground-mount $ENVIRONMENT: the load balancer")"
api="$(group "$NAME-api" "Ground-mount $ENVIRONMENT: the API")"

allow "$balancer" 443 0.0.0.0/0 "HTTPS from the internet"
allow "$balancer" 80 0.0.0.0/0 "HTTP, sent on to HTTPS"
allow "$api" "$BACKEND_PORT" "$balancer" "The load balancer"
# This adds 1 rule to the shared database server's group, and changes none.
# It keeps the API working when the server is closed to the internet.
allow "$(database_group)" 5432 "$api" "Ground-mount $ENVIRONMENT API"
say "network is ready"
