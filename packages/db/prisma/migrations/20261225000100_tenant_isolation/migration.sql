-- Tenant isolation, integrity rules and partial indexes that schema.prisma cannot express.
--
-- Two login roles inherit from the group roles below:
--   pp_tenant  every org-scoped request and every node execution. Subject to RLS.
--   pp_system  sign-in, webhook lookup, schedule sync and the recovery sweeper only.
-- Neither owns the tables, so neither can switch RLS off.

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pp_tenant') THEN CREATE ROLE pp_tenant NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pp_system') THEN CREATE ROLE pp_system NOLOGIN; END IF;
END $$;

GRANT USAGE ON SCHEMA public TO pp_tenant, pp_system;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO pp_system;
DO $$ BEGIN
  -- Prisma's own bookkeeping belongs to the owner alone.
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN REVOKE ALL ON _prisma_migrations FROM pp_system; END IF;
END $$;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO pp_tenant, pp_system;

-- The API sets this with set_config('app.org_id', $1, true), local to one transaction.
-- Unset means NULL, and NULL matches no row: forgetting to set it returns nothing.
CREATE FUNCTION current_org_id() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('app.org_id', true), '')::uuid $$;

-- ── Row-level security on every table that has organization_id ─────────────────
DO $$ DECLARE t text; BEGIN
  FOR t IN SELECT c.table_name FROM information_schema.columns c
           JOIN information_schema.tables x USING (table_schema, table_name)
           WHERE c.table_schema = 'public' AND c.column_name = 'organization_id' AND x.table_type = 'BASE TABLE'
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO pp_tenant', t);
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_rows ON %I TO pp_tenant USING (organization_id = current_org_id()) WITH CHECK (organization_id = current_org_id())', t);
    EXECUTE format('CREATE POLICY system_rows ON %I TO pp_system USING (true) WITH CHECK (true)', t);
  END LOOP;
END $$;

GRANT SELECT, UPDATE ON organizations TO pp_tenant;
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_rows ON organizations TO pp_tenant USING (id = current_org_id()) WITH CHECK (id = current_org_id());
CREATE POLICY system_rows ON organizations TO pp_system USING (true) WITH CHECK (true);

-- Tenants see profile columns of their own members. The password hash is never granted.
GRANT SELECT (id, email, name, created_at) ON users TO pp_tenant;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_rows ON users FOR SELECT TO pp_tenant
  USING (EXISTS (SELECT 1 FROM organization_members m WHERE m.user_id = users.id AND m.organization_id = current_org_id()));
CREATE POLICY system_rows ON users TO pp_system USING (true) WITH CHECK (true);

GRANT SELECT ON plans TO pp_tenant;

-- Plans change through billing, not through a tenant request.
REVOKE INSERT, UPDATE, DELETE ON subscriptions FROM pp_tenant;
-- The audit trail is append-only for everyone.
REVOKE UPDATE, DELETE ON audit_logs FROM pp_tenant, pp_system;

-- ── Integrity rules ────────────────────────────────────────────────────────────
ALTER TABLE users ADD CONSTRAINT users_email_lowercase CHECK (email = lower(email));
ALTER TABLE usage_records ADD CONSTRAINT usage_not_negative CHECK (quantity >= 0);
ALTER TABLE workflow_connections ADD CONSTRAINT connection_not_self CHECK (source_node_id <> target_node_id);
ALTER TABLE approval_requests ADD CONSTRAINT approval_has_approver CHECK (assignee_id IS NOT NULL OR assignee_role IS NOT NULL);
ALTER TABLE workflow_triggers ADD CONSTRAINT trigger_is_configured CHECK (
  (type <> 'WEBHOOK'  OR webhook_token_hash IS NOT NULL) AND
  (type <> 'SCHEDULE' OR (cron_expression IS NOT NULL AND timezone IS NOT NULL)));

CREATE UNIQUE INDEX one_draft_per_workflow ON workflow_versions (workflow_id) WHERE status = 'DRAFT';
CREATE UNIQUE INDEX one_owner_per_organization ON organization_members (organization_id) WHERE role = 'OWNER';
CREATE UNIQUE INDEX one_pending_invite_per_email ON invitations (organization_id, email) WHERE status = 'PENDING';

-- What the recovery sweeper scans. Small, because finished rows are excluded.
CREATE INDEX node_executions_open ON node_executions (status, lease_expires_at, wake_at)
  WHERE status IN ('QUEUED', 'RUNNING', 'WAITING');

-- Published and test versions are immutable: an execution always shows the graph it ran.
-- Cascading deletes still pass, because the parent version is already gone by then.
CREATE FUNCTION reject_frozen_graph_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (TG_OP <> 'INSERT' AND EXISTS (SELECT 1 FROM workflow_versions WHERE id = OLD.version_id AND status <> 'DRAFT'))
  OR (TG_OP <> 'DELETE' AND EXISTS (SELECT 1 FROM workflow_versions WHERE id = NEW.version_id AND status <> 'DRAFT')) THEN
    RAISE EXCEPTION 'workflow version is frozen' USING ERRCODE = 'check_violation';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER frozen_nodes BEFORE INSERT OR UPDATE OR DELETE ON workflow_nodes FOR EACH ROW EXECUTE FUNCTION reject_frozen_graph_change();
CREATE TRIGGER frozen_connections BEFORE INSERT OR UPDATE OR DELETE ON workflow_connections FOR EACH ROW EXECUTE FUNCTION reject_frozen_graph_change();

CREATE FUNCTION reject_unfreeze() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status <> 'DRAFT' AND NEW.status <> OLD.status THEN
    RAISE EXCEPTION 'workflow version is frozen' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER frozen_version BEFORE UPDATE ON workflow_versions FOR EACH ROW EXECUTE FUNCTION reject_unfreeze();
