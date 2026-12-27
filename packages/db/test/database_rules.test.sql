-- Run as a superuser against a migrated, empty, disposable database:
--   psql -v ON_ERROR_STOP=1 -f test/database_rules.test.sql
-- Everything rolls back. Any failed expectation stops the script with an error.
\set QUIET on
BEGIN;
CREATE FUNCTION pg_temp.expect(label text, ok boolean) RETURNS void LANGUAGE plpgsql AS
$$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FAIL: %', label; END IF; RAISE NOTICE 'ok   %', label; END $$;
CREATE FUNCTION pg_temp.expect_error(label text, stmt text, code text) RETURNS void LANGUAGE plpgsql AS
$$ BEGIN
  BEGIN EXECUTE stmt; EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE = code THEN RAISE NOTICE 'ok   %', label; RETURN; END IF;
    RAISE EXCEPTION 'FAIL: % (expected %, got % %)', label, code, SQLSTATE, SQLERRM;
  END;
  RAISE EXCEPTION 'FAIL: % (no error)', label;
END $$;

-- Two organizations, A (…a) and B (…b), with one workflow each.
INSERT INTO users (id,email,password_hash,name,updated_at) VALUES
 ('00000000-0000-0000-0000-0000000000a1','a@example.test','x','A',now()),('00000000-0000-0000-0000-0000000000b1','b@example.test','x','B',now());
INSERT INTO organizations (id,name,slug,updated_at) VALUES
 ('00000000-0000-0000-0000-00000000000a','A','a',now()),('00000000-0000-0000-0000-00000000000b','B','b',now());
INSERT INTO organization_members (id,organization_id,user_id,role,updated_at)
 SELECT gen_random_uuid(), ('00000000-0000-0000-0000-00000000000'||x)::uuid, ('00000000-0000-0000-0000-0000000000'||x||'1')::uuid,'OWNER',now() FROM unnest('{a,b}'::text[]) x;
INSERT INTO workflows (id,organization_id,name,updated_at)
 SELECT ('00000000-0000-0000-0000-0000000000'||x||'2')::uuid, ('00000000-0000-0000-0000-00000000000'||x)::uuid,'W',now() FROM unnest('{a,b}'::text[]) x;
INSERT INTO workflow_versions (id,organization_id,workflow_id,number,updated_at)
 SELECT ('00000000-0000-0000-0000-0000000000'||x||'3')::uuid, ('00000000-0000-0000-0000-00000000000'||x)::uuid, ('00000000-0000-0000-0000-0000000000'||x||'2')::uuid,1,now() FROM unnest('{a,b}'::text[]) x;
INSERT INTO workflow_nodes (id,organization_id,version_id,key,type,name,updated_at)
 SELECT ('00000000-0000-0000-0000-0000000000'||x||n)::uuid, ('00000000-0000-0000-0000-00000000000'||x)::uuid, ('00000000-0000-0000-0000-0000000000'||x||'3')::uuid,'n'||n,CASE n WHEN '4' THEN 'TRIGGER' ELSE 'END' END::"NodeType",'N',now() FROM unnest('{a,b}'::text[]) x, unnest('{4,5}'::text[]) n;

\echo Tenant isolation
SET LOCAL ROLE pp_tenant;
SELECT pg_temp.expect('no organization set: no rows', (SELECT count(*) FROM workflows)=0);
SELECT set_config('app.org_id','00000000-0000-0000-0000-00000000000a',true) \g /dev/null
SELECT pg_temp.expect('A reads only its own workflow', (SELECT array_agg(id) FROM workflows)='{00000000-0000-0000-0000-0000000000a2}');
SELECT pg_temp.expect('A sees only its own organization', (SELECT count(*) FROM organizations)=1);
SELECT pg_temp.expect('A sees only its own members'' profiles', (SELECT array_agg(email) FROM users)='{a@example.test}');
WITH u AS (UPDATE workflows SET name='hacked' WHERE id='00000000-0000-0000-0000-0000000000b2' RETURNING 1) SELECT pg_temp.expect('A cannot update B''s workflow', (SELECT count(*) FROM u)=0);
WITH u AS (DELETE FROM workflows WHERE id='00000000-0000-0000-0000-0000000000b2' RETURNING 1) SELECT pg_temp.expect('A cannot delete B''s workflow', (SELECT count(*) FROM u)=0);
SELECT pg_temp.expect_error('A cannot insert a row owned by B', $$INSERT INTO workflows (id,organization_id,name,updated_at) VALUES (gen_random_uuid(),'00000000-0000-0000-0000-00000000000b','x',now())$$,'42501');
SELECT pg_temp.expect_error('A cannot attach its version to B''s workflow', $$INSERT INTO workflow_versions (id,organization_id,workflow_id,number,status,updated_at) VALUES (gen_random_uuid(),'00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000b2',9,'TEST',now())$$,'23503');
SELECT pg_temp.expect_error('password hashes are unreadable', 'SELECT password_hash FROM users','42501');
SELECT pg_temp.expect_error('sessions are unreadable', 'SELECT * FROM sessions','42501');
SELECT pg_temp.expect_error('a tenant cannot change its own plan', 'UPDATE subscriptions SET plan_id=''business''','42501');
SELECT pg_temp.expect_error('audit rows cannot be deleted', 'DELETE FROM audit_logs','42501');
RESET ROLE;
SELECT pg_temp.expect('every table with organization_id has RLS on', NOT EXISTS (
  SELECT 1 FROM information_schema.columns c JOIN pg_class k ON k.oid=format('%I.%I',c.table_schema,c.table_name)::regclass
  WHERE c.table_schema='public' AND c.column_name='organization_id' AND k.relkind='r' AND NOT k.relrowsecurity));

\echo Workflow graph rules
INSERT INTO workflow_connections (id,organization_id,version_id,source_node_id,target_node_id,updated_at) VALUES
 (gen_random_uuid(),'00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a3','00000000-0000-0000-0000-0000000000a4','00000000-0000-0000-0000-0000000000a5',now());
SELECT pg_temp.expect_error('an edge cannot cross into another graph', $$INSERT INTO workflow_connections (id,organization_id,version_id,source_node_id,target_node_id,updated_at) VALUES (gen_random_uuid(),'00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a3','00000000-0000-0000-0000-0000000000a4','00000000-0000-0000-0000-0000000000b5',now())$$,'23503');
SELECT pg_temp.expect_error('only one draft per workflow', $$INSERT INTO workflow_versions (id,organization_id,workflow_id,number,updated_at) VALUES (gen_random_uuid(),'00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a2',2,now())$$,'23505');
SELECT pg_temp.expect_error('cannot publish another workflow''s version', $$UPDATE workflows SET published_version_id='00000000-0000-0000-0000-0000000000b3' WHERE id='00000000-0000-0000-0000-0000000000a2'$$,'23503');
UPDATE workflow_versions SET status='PUBLISHED' WHERE id='00000000-0000-0000-0000-0000000000a3';
UPDATE workflows SET published_version_id='00000000-0000-0000-0000-0000000000a3' WHERE id='00000000-0000-0000-0000-0000000000a2';
SELECT pg_temp.expect_error('a published node cannot be edited', $$UPDATE workflow_nodes SET name='x' WHERE id='00000000-0000-0000-0000-0000000000a4'$$,'23514');
SELECT pg_temp.expect_error('a published edge cannot be deleted', $$DELETE FROM workflow_connections WHERE version_id='00000000-0000-0000-0000-0000000000a3'$$,'23514');
SELECT pg_temp.expect_error('a published version cannot return to draft', $$UPDATE workflow_versions SET status='DRAFT' WHERE id='00000000-0000-0000-0000-0000000000a3'$$,'23514');

\echo Execution rules
INSERT INTO workflow_executions (id,organization_id,workflow_id,version_id,trigger_type,idempotency_key,updated_at) VALUES
 ('00000000-0000-0000-0000-0000000000a6','00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a2','00000000-0000-0000-0000-0000000000a3','WEBHOOK','evt_1',now());
INSERT INTO node_executions (id,organization_id,execution_id,node_id,status,updated_at) VALUES
 ('00000000-0000-0000-0000-0000000000a7','00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a6','00000000-0000-0000-0000-0000000000a4','QUEUED',now());
SELECT pg_temp.expect_error('one webhook event starts one execution', $$INSERT INTO workflow_executions (id,organization_id,workflow_id,version_id,trigger_type,idempotency_key,updated_at) VALUES (gen_random_uuid(),'00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a2','00000000-0000-0000-0000-0000000000a3','WEBHOOK','evt_1',now())$$,'23505');
SELECT pg_temp.expect_error('a node is scheduled once per execution', $$INSERT INTO node_executions (id,organization_id,execution_id,node_id,updated_at) VALUES (gen_random_uuid(),'00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a6','00000000-0000-0000-0000-0000000000a4',now())$$,'23505');
SELECT pg_temp.expect_error('an approval needs an approver', $$INSERT INTO approval_requests (id,organization_id,execution_id,node_execution_id,title,updated_at) VALUES (gen_random_uuid(),'00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a6','00000000-0000-0000-0000-0000000000a7','T',now())$$,'23514');

\echo Deletion
DELETE FROM organizations WHERE id='00000000-0000-0000-0000-00000000000a';
SELECT pg_temp.expect('deleting an organization removes its published graph and history', (SELECT count(*) FROM workflow_nodes WHERE organization_id='00000000-0000-0000-0000-00000000000a')+(SELECT count(*) FROM node_executions)=0);
SELECT pg_temp.expect('and leaves the other organization intact', (SELECT count(*) FROM workflow_nodes)=2);
ROLLBACK;
