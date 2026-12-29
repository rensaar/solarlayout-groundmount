#!/usr/bin/env bash
# The database and its 2 logins, on the shared server (ADR 056). A person runs
# it in a terminal, because it asks for the administrator's password.
. "$(dirname "$0")/lib.sh"

api="${DATABASE}_api"
migrate="${DATABASE}_migrate"
PGHOST="$(database_host)"
export PGHOST PGPORT=5432 PGSSLMODE=verify-full
export PGSSLROOTCERT="$HERE/../../backend/bootstrap/src/container/rds-ap-south-1-bundle.pem"
administrator="$(aws rds describe-db-instances --db-instance-identifier "$DATABASE_SERVER" --query 'DBInstances[0].MasterUsername')"

value() { aws secretsmanager get-secret-value --secret-id "groundmount/$ENVIRONMENT/$1" --query SecretString; }
API_PASSWORD="$(value database-api-password)"
MIGRATE_PASSWORD="$(value database-migrate-password)"
export API_PASSWORD MIGRATE_PASSWORD

printf 'Password of %s on %s (not shown): ' "$administrator" "$DATABASE_SERVER"
read -rs PGPASSWORD
echo
export PGPASSWORD

run() { psql --no-psqlrc --quiet --set ON_ERROR_STOP=1 --set "api=$api" --set "migrate=$migrate" --set "database=$DATABASE" --set "limit=$API_CONNECTION_LIMIT" "$@"; }

# psql reads the passwords from the environment, so they are in no argument.
run --username "$administrator" --dbname postgres <<'SQL'
\getenv api_password API_PASSWORD
\getenv migrate_password MIGRATE_PASSWORD
SELECT format('CREATE ROLE %I LOGIN', name) FROM unnest(ARRAY[:'migrate', :'api']) AS name
  WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = name) \gexec
ALTER ROLE :"migrate" CONNECTION LIMIT 3 PASSWORD :'migrate_password';
ALTER ROLE :"api" CONNECTION LIMIT :limit PASSWORD :'api_password';
SELECT format('CREATE DATABASE %I', :'database')
  WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = :'database') \gexec
REVOKE ALL ON DATABASE :"database" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"database" TO :"migrate", :"api";
SQL

run --username "$administrator" --dbname "$DATABASE" <<'SQL'
CREATE EXTENSION IF NOT EXISTS postgis;
GRANT USAGE, CREATE ON SCHEMA public TO :"migrate";
GRANT USAGE ON SCHEMA public TO :"api";
SQL

PGPASSWORD="$MIGRATE_PASSWORD" run --username "$migrate" --dbname "$DATABASE" <<'SQL'
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO :"api";
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE ON SEQUENCES TO :"api";
SQL

# The API's login can connect, and cannot change the schema.
if PGPASSWORD="$API_PASSWORD" run --username "$api" --dbname "$DATABASE" --command 'CREATE TABLE not_allowed (id int)' 2>/dev/null; then
  echo "The API's login can change the schema. Stop, and look at its rights." >&2
  exit 1
fi
PGPASSWORD="$API_PASSWORD" run --username "$api" --dbname "$DATABASE" --tuples-only --command 'SELECT postgis_lib_version()'
say "database $DATABASE is ready"
