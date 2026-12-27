DROP SCHEMA household CASCADE;
DROP POLICY bind_lock ON df.label;
DROP POLICY bind_read ON df.label;
ALTER TABLE df.label DROP CONSTRAINT bind_lifecycle;
REVOKE USAGE ON SCHEMA df FROM bind_owner,bind_api;
REVOKE REFERENCES(serial,state) ON df.label FROM bind_owner;
REVOKE SELECT(serial,state,key_version,mac),UPDATE(state) ON df.label FROM bind_api;
ALTER DEFAULT PRIVILEGES FOR ROLE bind_owner GRANT EXECUTE ON FUNCTIONS TO PUBLIC;
DROP ROLE bind_server,bind_api,bind_owner;
