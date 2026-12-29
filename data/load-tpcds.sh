#!/bin/bash
# Runs INSIDE the rda-postgres container. Loads TPC-DS SF1 and locks down a read-only role.
set -uo pipefail
AGENT_PW="${PG_AGENT_PASSWORD:?set PG_AGENT_PASSWORD}"
PSQL="psql -v agent_pw=$AGENT_PW -v ON_ERROR_STOP=0 -U rda -d retail -q"

echo "=== [1/5] schema ==="
$PSQL -f /data/tpcds.sql 2>&1 | grep -vE '^$' | tail -5
echo "tables created: $($PSQL -tAc "select count(*) from information_schema.tables where table_schema='public'")"

echo "=== [2/5] copy data ==="
for f in /data/tpcds/*.dat; do
  t=$(basename "$f" .dat)
  exists=$($PSQL -tAc "select 1 from information_schema.tables where table_schema='public' and table_name='$t'")
  if [ "$exists" != "1" ]; then echo "  skip $t (no such table)"; continue; fi
  start=$(date +%s)
  out=$($PSQL -c "\copy $t from '$f' with (format text, delimiter '|', null '')" 2>&1)
  rc=$?
  n=$($PSQL -tAc "select count(*) from $t")
  printf "  %-26s %12s rows  %3ss %s\n" "$t" "$n" "$(( $(date +%s) - start ))" "$([ $rc -ne 0 ] && echo "ERR: $out")"
done

echo "=== [3/5] indexes on fact foreign keys ==="
$PSQL <<'SQL'
DO $$
DECLARE r record; n int := 0;
BEGIN
  FOR r IN
    SELECT table_name, column_name FROM information_schema.columns
    WHERE table_schema='public' AND column_name LIKE '%\_sk'
      AND table_name IN ('store_sales','store_returns','catalog_sales','catalog_returns',
                         'web_sales','web_returns','inventory')
  LOOP
    EXECUTE format('CREATE INDEX IF NOT EXISTS ix_%s_%s ON public.%I (%I)',
                   r.table_name, r.column_name, r.table_name, r.column_name);
    n := n + 1;
  END LOOP;
  RAISE NOTICE 'created/verified % indexes', n;
END $$;
CREATE INDEX IF NOT EXISTS ix_date_dim_year  ON public.date_dim (d_year);
CREATE INDEX IF NOT EXISTS ix_date_dim_ym    ON public.date_dim (d_year, d_moy);
CREATE INDEX IF NOT EXISTS ix_item_category  ON public.item (i_category);
SQL

echo "=== [4/5] read-only agent role ==="
$PSQL <<'SQL'
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='rda_agent') THEN
    EXECUTE format('CREATE ROLE rda_agent LOGIN PASSWORD %L', :'agent_pw');
  END IF;
END $$;
GRANT CONNECT ON DATABASE retail TO rda_agent;
GRANT USAGE  ON SCHEMA public TO rda_agent;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO rda_agent;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO rda_agent;
REVOKE CREATE ON SCHEMA public FROM rda_agent;
-- layer 2 of the guard: the role itself cannot open a writable transaction
ALTER ROLE rda_agent SET default_transaction_read_only = on;
ALTER ROLE rda_agent SET statement_timeout = '15s';
ALTER ROLE rda_agent SET idle_in_transaction_session_timeout = '30s';
SQL

echo "=== [5/5] analyze ==="
$PSQL -c "ANALYZE;" 2>&1 | tail -2
$PSQL -c "\dt" | tail -3
echo "LOAD COMPLETE"
