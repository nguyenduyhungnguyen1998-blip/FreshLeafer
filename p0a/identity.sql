CREATE ROLE gate_auth LOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
CREATE SCHEMA gate AUTHORIZATION bind_owner;
REVOKE ALL ON SCHEMA gate FROM PUBLIC;
GRANT USAGE ON SCHEMA gate TO bind_api,bind_server,gate_auth;
SET LOCAL ROLE bind_owner;
CREATE TABLE gate.identity(
 actor int GENERATED ALWAYS AS IDENTITY (START WITH 100) PRIMARY KEY,
 issuer text NOT NULL, subject uuid NOT NULL, enabled boolean NOT NULL DEFAULT true,
 label text NOT NULL CHECK(length(label) BETWEEN 1 AND 64),
 UNIQUE(issuer,subject), UNIQUE(actor,issuer,subject)
);
ALTER TABLE household.history ADD FOREIGN KEY(actor) REFERENCES gate.identity;
CREATE TABLE gate.contact(
 home int REFERENCES household.home, actor int REFERENCES gate.identity,
 PRIMARY KEY(home,actor)
);
-- No sync job or local fallback. Test issuer supplies this relation only inside CI.
CREATE TABLE gate.provider_session(
 issuer text NOT NULL, subject uuid NOT NULL, sid uuid NOT NULL,
 until_at timestamptz NOT NULL, revoked boolean NOT NULL DEFAULT false,
 PRIMARY KEY(issuer,subject,sid)
);
CREATE TABLE gate.lease(
 digest bytea PRIMARY KEY CHECK(octet_length(digest)=32), actor int NOT NULL,
 issuer text NOT NULL, subject uuid NOT NULL, sid uuid NOT NULL,
 until_at timestamptz NOT NULL, ticket bytea, invitation bytea,
 UNIQUE(issuer,sid),
 FOREIGN KEY(actor,issuer,subject) REFERENCES gate.identity(actor,issuer,subject),
 FOREIGN KEY(issuer,subject,sid) REFERENCES gate.provider_session
);
CREATE TABLE gate.flow(
 state_hash bytea PRIMARY KEY, browser_hash bytea NOT NULL, prior bytea NOT NULL,
 destination text NOT NULL, invitation bytea,
 deadline timestamptz NOT NULL DEFAULT clock_timestamp()+interval '3 min'
);
CREATE TABLE gate.bucket(
 scope bytea PRIMARY KEY, window_id bigint NOT NULL, requests int NOT NULL
);
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['identity','contact','provider_session','lease','flow','bucket'] LOOP
  EXECUTE format('ALTER TABLE gate.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE gate.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('GRANT SELECT ON gate.%I TO bind_api',t);
  EXECUTE format('CREATE POLICY inspect ON gate.%I FOR SELECT TO bind_api USING(session_user IN (''gate_auth'',''bind_server''))',t);
 END LOOP;
END $$;
GRANT INSERT ON gate.lease,gate.flow,gate.bucket TO bind_api;
GRANT DELETE ON gate.flow TO bind_api;
GRANT UPDATE(digest) ON gate.lease TO bind_api;
GRANT UPDATE ON gate.bucket TO bind_api;
CREATE POLICY exchange ON gate.lease FOR INSERT TO bind_api WITH CHECK(session_user='gate_auth');
CREATE POLICY rotate ON gate.lease FOR UPDATE TO bind_api USING(session_user='bind_server') WITH CHECK(session_user='bind_server');
CREATE POLICY begin_flow ON gate.flow FOR INSERT TO bind_api WITH CHECK(session_user='gate_auth');
CREATE POLICY finish_flow ON gate.flow FOR DELETE TO bind_api USING(session_user='gate_auth');
CREATE POLICY spend ON gate.bucket FOR ALL TO bind_api USING(session_user='bind_server');
RESET ROLE;
GRANT CREATE ON SCHEMA gate TO bind_api;
SET LOCAL ROLE bind_api;
CREATE FUNCTION gate.active(tok bytea) RETURNS boolean LANGUAGE sql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
 SELECT EXISTS(SELECT FROM gate.lease l JOIN gate.identity i USING(actor,issuer,subject)
 JOIN gate.provider_session p USING(issuer,subject,sid)
 WHERE l.digest=tok AND i.enabled AND NOT p.revoked AND least(l.until_at,p.until_at)>clock_timestamp())
$$;
CREATE FUNCTION gate.require_live(tok bytea) RETURNS void LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF NOT gate.active(tok) THEN RAISE insufficient_privilege; END IF;
END $$;
RESET ROLE;
