#!/bin/bash
set -uo pipefail
AGENT_PW="${PG_AGENT_PASSWORD:?set PG_AGENT_PASSWORD}"
PSQL="psql -v agent_pw=$AGENT_PW -v ON_ERROR_STOP=1 -U rda -d retail -q"
echo "=== [1/4] schema ==="
$PSQL -f /data/schema.sql
for t in dim_country dim_product dim_customer dim_date fact_sale; do
  start=$(date +%s)
  $PSQL -c "\copy $t from '/data/star/$t.csv' with (format csv, header true)" || exit 1
  n=$($PSQL -tAc "select count(*) from $t")
  printf "  %-14s %10s rows  %ss\n" "$t" "$n" "$(( $(date +%s) - start ))"
done
echo "=== [2/4] indexes ==="
$PSQL <<'SQL'
CREATE INDEX ix_fact_date     ON fact_sale (date_key);
CREATE INDEX ix_fact_product  ON fact_sale (product_key);
CREATE INDEX ix_fact_customer ON fact_sale (customer_key);
CREATE INDEX ix_fact_country  ON fact_sale (country_key);
CREATE INDEX ix_fact_invoice  ON fact_sale (invoice_no);
CREATE INDEX ix_fact_return   ON fact_sale (is_return);
CREATE INDEX ix_date_year_mon ON dim_date (year, month);
CREATE INDEX ix_product_desc  ON dim_product USING gin (to_tsvector('english', coalesce(description,'')));
SQL
echo "=== [3/4] read-only role ==="
$PSQL <<'SQL'
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='rda_agent') THEN
    EXECUTE format('CREATE ROLE rda_agent LOGIN PASSWORD %L', :'agent_pw');
  END IF;
END $$;
GRANT CONNECT ON DATABASE retail TO rda_agent;
GRANT USAGE  ON SCHEMA public TO rda_agent;
GRANT SELECT  ON ALL TABLES IN SCHEMA public TO rda_agent;
REVOKE CREATE ON SCHEMA public FROM rda_agent;
ALTER ROLE rda_agent SET default_transaction_read_only = on;
ALTER ROLE rda_agent SET statement_timeout = '15s';
ALTER ROLE rda_agent SET idle_in_transaction_session_timeout = '30s';
SQL
echo "=== [4/4] analyze ==="
$PSQL -c "ANALYZE;"
echo "LOAD COMPLETE"
