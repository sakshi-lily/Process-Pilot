-- Login roles for local development. In production, create these with your own secrets.
CREATE ROLE pp_tenant NOLOGIN;
CREATE ROLE pp_system NOLOGIN;
CREATE ROLE pp_tenant_login LOGIN PASSWORD 'dev_tenant' IN ROLE pp_tenant;
CREATE ROLE pp_system_login LOGIN PASSWORD 'dev_system' IN ROLE pp_system;
