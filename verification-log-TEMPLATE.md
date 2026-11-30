# Verification log (fill in with REAL output; copy to verification-log.md)

Date: ____  Commit: ____  Node: ____  pnpm: ____  Docker/PG: postgres:16

| Command | Result (pass/fail) | Notes / first error line |
|---|---|---|
| `pnpm install` | | |
| `pnpm lint` | | |
| `pnpm typecheck` | | |
| `pnpm test` | | |
| `pnpm build` | | |
| `python3 BD-005-audit/scripts/audit_schema.py apps/web` | | matches evidence/audit-output.md? |
| `BD-005-audit/scripts/rehearse.sh` | | |

## Rehearsal expectations vs actual
| Scenario | Expected | Actual |
|---|---|---|
| A clean: 0000_omniscient + 0001 + 0002 | all succeed | |
| A2 clean with 0000_unique_micromax | fails at 0002 (`is_archived`) | |
| B upgrade fixture + repo 0001 | FAILS (`tenant_id` contains null values) | |
| C upgrade fixture + safe 0001 + 0002 | succeeds; 30_post_upgrade_assertions all true | |
| D probes before hardening | P1-P6, P8 ACCEPTED; P7, P9 REJECTED | |
| E probes after 0003 | P1-P9 all REJECTED | |

If any actual differs from expected, record it and fix the SQL/doc; do not edit the expected column.
