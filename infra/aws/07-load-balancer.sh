#!/usr/bin/env bash
# The load balancer: it ends HTTPS and sends requests to the API. It needs the
# certificate to be issued, so the DNS entry of 02-certificate.sh comes first.
. "$(dirname "$0")/lib.sh"

status="$(aws acm describe-certificate --certificate-arn "$(certificate)" --query Certificate.Status)"
[ "$status" = ISSUED ] || {
  echo "The certificate is $status. Make the DNS entry that 02-certificate.sh shows, and wait." >&2
  exit 1
}

balancer="$(load_balancer)"
if missing "$balancer"; then
  # shellcheck disable=SC2046
  balancer="$(aws elbv2 create-load-balancer --name "$NAME" --type application --scheme internet-facing \
    --subnets $(subnets) --security-groups "$(security_group "$NAME-load-balancer")" --tags "${TAGS[@]}" \
    --query 'LoadBalancers[0].LoadBalancerArn')"
  say "made load balancer $NAME"
fi
aws elbv2 modify-load-balancer-attributes --load-balancer-arn "$balancer" \
  --attributes Key=routing.http.drop_invalid_header_fields.enabled,Value=true >/dev/null

group="$(target_group)"
if missing "$group"; then
  group="$(aws elbv2 create-target-group --name "$NAME-api" --protocol HTTP --port "$BACKEND_PORT" --target-type ip \
    --vpc-id "$(vpc)" --health-check-path /actuator/health/readiness --health-check-interval-seconds 15 \
    --healthy-threshold-count 2 --unhealthy-threshold-count 4 --tags "${TAGS[@]}" --query 'TargetGroups[0].TargetGroupArn')"
  say "made target group $NAME-api"
fi
aws elbv2 modify-target-group-attributes --target-group-arn "$group" \
  --attributes Key=deregistration_delay.timeout_seconds,Value=30 >/dev/null

listener() { aws elbv2 describe-listeners --load-balancer-arn "$balancer" --query "Listeners[?Port==\`$1\`].ListenerArn | [0]"; }
if missing "$(listener 443)"; then
  aws elbv2 create-listener --load-balancer-arn "$balancer" --protocol HTTPS --port 443 \
    --ssl-policy ELBSecurityPolicy-TLS13-1-2-Res-PQ-2025-09 --certificates "CertificateArn=$(certificate)" \
    --default-actions "Type=forward,TargetGroupArn=$group" --tags "${TAGS[@]}" >/dev/null
fi
if missing "$(listener 80)"; then
  aws elbv2 create-listener --load-balancer-arn "$balancer" --protocol HTTP --port 80 \
    --default-actions 'Type=redirect,RedirectConfig={Protocol=HTTPS,Port=443,StatusCode=HTTP_301}' --tags "${TAGS[@]}" >/dev/null
fi

echo "DNS entry for the API:"
printf 'CNAME\t%s\t%s\n' "$API_DOMAIN" "$(aws elbv2 describe-load-balancers --load-balancer-arns "$balancer" --query 'LoadBalancers[0].DNSName')"
