#!/usr/bin/env bash
# The API's certificate, and the DNS entry that proves the domain is ours.
. "$(dirname "$0")/lib.sh"

arn="$(certificate)"
if missing "$arn"; then
  arn="$(aws acm request-certificate --domain-name "$API_DOMAIN" --validation-method DNS --tags "${TAGS[@]}" --query CertificateArn)"
  say "asked for a certificate for $API_DOMAIN"
  sleep 10 # AWS needs a moment to work out the DNS entry.
fi

say "status: $(aws acm describe-certificate --certificate-arn "$arn" --query Certificate.Status)"
echo "DNS entry that proves the domain (keep it, AWS uses it to renew):"
aws acm describe-certificate --certificate-arn "$arn" \
  --query 'Certificate.DomainValidationOptions[0].ResourceRecord.[Type,Name,Value]'
