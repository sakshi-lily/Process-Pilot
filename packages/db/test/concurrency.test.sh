#!/usr/bin/env bash
# The two statements that must stay correct when many workers run them at once.
# Needs a migrated, disposable database: DATABASE_URL=... ./concurrency.test.sh
set -euo pipefail
q() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -qAtc "$1"; }
ORG=00000000-0000-0000-0000-0000000000c0
id() { echo "00000000-0000-0000-0000-0000000000c$1"; }
trap 'q "DELETE FROM organizations WHERE id='"'$ORG'"'"' EXIT
q "INSERT INTO organizations (id,name,slug,updated_at) VALUES ('$ORG','C','concurrency-test',now());
   INSERT INTO usage_records (id,organization_id,metric,period_start,period_end,updated_at) VALUES ('$(id 1)','$ORG','WORKFLOW_EXECUTIONS',now(),now(),now());
   INSERT INTO workflows (id,organization_id,name,updated_at) VALUES ('$(id 2)','$ORG','W',now());
   INSERT INTO workflow_versions (id,organization_id,workflow_id,number,updated_at) VALUES ('$(id 3)','$ORG','$(id 2)',1,now());
   INSERT INTO workflow_nodes (id,organization_id,version_id,key,type,name,updated_at) VALUES ('$(id 4)','$ORG','$(id 3)','n','TRIGGER','N',now());
   INSERT INTO workflow_executions (id,organization_id,workflow_id,version_id,trigger_type,updated_at) VALUES ('$(id 5)','$ORG','$(id 2)','$(id 3)','MANUAL',now());
   INSERT INTO node_executions (id,organization_id,execution_id,node_id,status,updated_at) VALUES ('$(id 6)','$ORG','$(id 5)','$(id 4)','QUEUED',now());"

export -f q; export DATABASE_URL
granted=$(seq 60 | xargs -P 20 -I{} bash -c "q \"UPDATE usage_records SET quantity=quantity+1 WHERE id='$(id 1)' AND quantity < 25 RETURNING 'granted'\"" | grep -c granted || true)
[ "$granted" = 25 ] && echo "ok   60 parallel starts against a limit of 25: exactly 25 allowed" || { echo "FAIL quota: $granted"; exit 1; }

claims=$(seq 40 | xargs -P 20 -I{} bash -c "q \"UPDATE node_executions SET status='RUNNING', attempt=attempt+1, lease_expires_at=now()+interval '60 seconds' WHERE id='$(id 6)' AND status='QUEUED' RETURNING 'claimed'\"" | grep -c claimed || true)
[ "$claims" = 1 ] && echo "ok   40 workers racing for one node: exactly 1 claims it" || { echo "FAIL claim: $claims"; exit 1; }
