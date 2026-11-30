set -u
AUD="BD-005-audit"; MIG="apps/web/drizzle"; EV="$AUD/evidence"; SQL="$AUD/sql"
C=bd005-pg
mkdir -p "$EV"
docker rm -f $C >/dev/null 2>&1
docker run -d --rm --name $C -e POSTGRES_PASSWORD=bd005 postgres:16 >/dev/null || { echo "docker failed"; exit 1; }
trap 'docker rm -f $C >/dev/null 2>&1' EXIT
for i in $(seq 1 30); do docker exec $C pg_isready -U postgres >/dev/null 2>&1 && break; sleep 1; done
psqlc() { docker exec -i $C psql -U postgres -v ON_ERROR_STOP=1 "$@"; }
newdb() { docker exec $C psql -U postgres -c "DROP DATABASE IF EXISTS $1" -c "CREATE DATABASE $1" >/dev/null; }
run() { # run <db> <file>
  echo ">>> $2"; psqlc -d "$1" < "$2"; local rc=$?; echo "<<< exit=$rc"; return $rc; }
BASE="$MIG/0000_omniscient_azazel.sql"
{
echo "##### Scenario A: clean database, repo migrations as-is (0000_omniscient + 0001 + 0002)"
newdb clean
for f in "$BASE" "$MIG/0001_graceful_tag.sql" "$MIG/0002_smooth_ravenous.sql"; do
  sed 's/--> statement-breakpoint//' "$f" > /tmp/m.sql; run clean /tmp/m.sql; done
echo "tables after clean migrate:"; psqlc -d clean -tc "select count(*) from information_schema.tables where table_schema='public'"
echo "##### Scenario A2: clean DB using 0000_unique_micromax variant (expected to FAIL at 0002: is_archived)"
newdb clean2
for f in "$MIG/0000_unique_micromax.sql" "$MIG/0001_graceful_tag.sql" "$MIG/0002_smooth_ravenous.sql"; do
  sed 's/--> statement-breakpoint//' "$f" > /tmp/m.sql; run clean2 /tmp/m.sql || break; done
} > "$EV/rehearsal-A-clean.log" 2>&1
{
echo "##### Scenario B: upgrade fixture. 0000 -> load data -> repo 0001 (expected FAIL)"
newdb upg
sed 's/--> statement-breakpoint//' "$BASE" > /tmp/m.sql; run upg /tmp/m.sql
run upg "$SQL/00_fixture_at_0000.sql"
sed 's/--> statement-breakpoint//' "$MIG/0001_graceful_tag.sql" > /tmp/m.sql; run upg /tmp/m.sql
echo "##### Scenario C: upgrade fixture with PROPOSED safe 0001 (expected PASS), then 0002, then assertions"
newdb upg2
sed 's/--> statement-breakpoint//' "$BASE" > /tmp/m.sql; run upg2 /tmp/m.sql
run upg2 "$SQL/00_fixture_at_0000.sql"
run upg2 "$SQL/20_safe_0001_PROPOSED.sql"
sed 's/--> statement-breakpoint//' "$MIG/0002_smooth_ravenous.sql" > /tmp/m.sql; run upg2 /tmp/m.sql
psqlc -d upg2 < "$SQL/30_post_upgrade_assertions.sql"
echo "##### Scenario D: cross-tenant probes BEFORE hardening (defects expected)"
psqlc -d upg2 < "$SQL/40_cross_tenant_probe.sql" 2>&1
echo "##### Scenario E: preflight + PROPOSED 0003, then probes AGAIN (all bad writes must be REJECTED)"
psqlc -d upg2 < "$SQL/45_preflight_violations.sql"
run upg2 "$SQL/50_tenant_integrity_0003_PROPOSED.sql"
psqlc -d upg2 < "$SQL/40_cross_tenant_probe.sql" 2>&1
psqlc -d upg2 < "$SQL/30_post_upgrade_assertions.sql"
} > "$EV/rehearsal-B-upgrade.log" 2>&1
echo "Done. Review $EV/rehearsal-*.log and paste results into $EV/verification-log.md"
