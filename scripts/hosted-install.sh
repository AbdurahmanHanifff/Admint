#!/bin/sh
# Install step for hosts that fetch the source themselves (see docs/DEPLOY.md).
set -e
npm ci --no-audit --no-fund
npm run verify
npm test
npm run typecheck
npm audit --audit-level=high
mkdir -p certs
curl -sSfL https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt -o certs/db-ca.crt
grep -q "BEGIN CERTIFICATE" certs/db-ca.crt
