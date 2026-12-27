-- Applies only after r2a/up.sql, within one transaction on a fresh cluster.
CREATE ROLE bind_owner NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE bind_api NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE bind_server LOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
CREATE SCHEMA household AUTHORIZATION bind_owner;
REVOKE ALL ON SCHEMA household FROM PUBLIC;
GRANT USAGE ON SCHEMA household TO bind_api,bind_server;
-- A void modifies the referenced key. PostgreSQL checks this even across RLS.
ALTER TABLE df.label ADD CONSTRAINT bind_lifecycle UNIQUE(serial,state);
GRANT USAGE ON SCHEMA df TO bind_owner,bind_api;
GRANT REFERENCES(serial,state) ON df.label TO bind_owner;
GRANT SELECT(serial,state,key_version,mac),UPDATE(state) ON df.label TO bind_api;
CREATE POLICY bind_read ON df.label FOR SELECT TO bind_api USING(state='issued');
CREATE POLICY bind_lock ON df.label FOR UPDATE TO bind_api USING(state='issued') WITH CHECK(false);

SET LOCAL ROLE bind_owner;
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
CREATE TABLE household.home(id int PRIMARY KEY);
CREATE TABLE household.history(
 grant_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 actor int NOT NULL, home int NOT NULL REFERENCES household.home,
 version int NOT NULL CHECK(version>0), permission text NOT NULL CHECK(permission IN ('owner','editor','viewer')),
 UNIQUE(actor,version), UNIQUE(actor,home,grant_id,version)
);
CREATE TABLE household.member(
 actor int PRIMARY KEY, home int NOT NULL, grant_id uuid NOT NULL, version int NOT NULL,
 enabled boolean NOT NULL,
 FOREIGN KEY(actor,home,grant_id,version) REFERENCES household.history(actor,home,grant_id,version)
);
CREATE TABLE household.sessions(
 digest bytea PRIMARY KEY CHECK(octet_length(digest)=32),
 actor int NOT NULL, home int NOT NULL, grant_id uuid NOT NULL, version int NOT NULL,
 expires timestamptz NOT NULL, revoked boolean NOT NULL DEFAULT false,
 FOREIGN KEY(actor,home,grant_id,version) REFERENCES household.history(actor,home,grant_id,version)
);
CREATE TABLE household.food(
 id uuid PRIMARY KEY, home int NOT NULL REFERENCES household.home,
 first_serial text NOT NULL, fields jsonb NOT NULL CHECK(jsonb_typeof(fields)='object'),
 UNIQUE(id,home)
);
CREATE TABLE household.binding(
 serial text PRIMARY KEY, lifecycle text NOT NULL DEFAULT 'issued' CHECK(lifecycle='issued'),
 food_id uuid NOT NULL, home int NOT NULL,
 UNIQUE(serial,food_id,home),
 FOREIGN KEY(serial,lifecycle) REFERENCES df.label(serial,state),
 FOREIGN KEY(food_id,home) REFERENCES household.food(id,home)
);
ALTER TABLE household.food ADD FOREIGN KEY(first_serial,id,home)
 REFERENCES household.binding(serial,food_id,home) DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE household.receipt(
 actor int NOT NULL, action text NOT NULL DEFAULT 'claim' CHECK(action='claim'), op uuid NOT NULL,
 home int NOT NULL, grant_id uuid NOT NULL, version int NOT NULL,
 serial text NOT NULL UNIQUE, food_id uuid NOT NULL, fingerprint bytea NOT NULL CHECK(octet_length(fingerprint)=32),
 PRIMARY KEY(actor,action,op),
 FOREIGN KEY(actor,home,grant_id,version) REFERENCES household.history(actor,home,grant_id,version),
 FOREIGN KEY(serial,food_id,home) REFERENCES household.binding(serial,food_id,home)
);
CREATE TABLE household.audit(
 actor int NOT NULL, action text NOT NULL, op uuid NOT NULL, happened timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(actor,action,op), FOREIGN KEY(actor,action,op) REFERENCES household.receipt
);
INSERT INTO household.home VALUES(1),(2);
INSERT INTO household.history(actor,home,version,permission)
 VALUES(1,1,1,'owner'),(2,1,1,'editor'),(3,1,1,'viewer'),(4,2,1,'owner'),(5,2,1,'editor');
INSERT INTO household.member SELECT actor,home,grant_id,version,true FROM household.history;
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['home','history','member','sessions','food','binding','receipt','audit'] LOOP
  EXECUTE format('ALTER TABLE household.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE household.%I FORCE ROW LEVEL SECURITY',t);
  IF t NOT IN ('home','audit') THEN
   EXECUTE format('GRANT SELECT ON household.%I TO bind_api',t);
   EXECUTE format('CREATE POLICY internal_read ON household.%I FOR SELECT TO bind_api USING(session_user=''bind_server'')',t);
  END IF;
  IF t IN ('sessions','food','binding','receipt','audit') THEN
   EXECUTE format('GRANT INSERT ON household.%I TO bind_api',t);
   EXECUTE format('CREATE POLICY internal_append ON household.%I FOR INSERT TO bind_api WITH CHECK(session_user=''bind_server'')',t);
  END IF;
 END LOOP;
END $$;
GRANT UPDATE(enabled) ON household.member TO bind_api;
CREATE POLICY lock_pointer ON household.member FOR UPDATE TO bind_api USING(session_user='bind_server') WITH CHECK(false);
GRANT UPDATE(revoked) ON household.sessions TO bind_api;
CREATE POLICY end_session ON household.sessions FOR UPDATE TO bind_api USING(session_user='bind_server') WITH CHECK(revoked);

CREATE FUNCTION household.logout(tok bytea) RETURNS void LANGUAGE sql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
 UPDATE household.sessions SET revoked=true WHERE digest=tok
$$;
-- Trusted fixture login only. Claim callers cannot supply an actor.
CREATE FUNCTION household.login_fixture(tok bytea, who int) RETURNS void LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 INSERT INTO household.sessions(digest,actor,home,grant_id,version,expires)
 SELECT tok,actor,home,grant_id,version,clock_timestamp()+interval '15 minutes'
 FROM household.member WHERE actor=who AND enabled FOR SHARE;
 IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
END $$;

CREATE FUNCTION household.live(tok bytea) RETURNS household.history LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
DECLARE ticket household.sessions; g household.history;
BEGIN
 SELECT * INTO STRICT ticket FROM household.sessions WHERE digest=tok AND NOT revoked FOR SHARE;
 SELECT h.* INTO STRICT g FROM household.member m JOIN household.history h USING(actor,home,grant_id,version)
 WHERE m.actor=ticket.actor AND m.grant_id=ticket.grant_id AND m.enabled FOR SHARE OF m;
 IF ticket.expires<=clock_timestamp() THEN RAISE insufficient_privilege; END IF;
 RETURN g;
END $$;
CREATE FUNCTION household.context(tok bytea, sid text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
DECLARE g household.history; summary jsonb;
BEGIN
 g:=household.live(tok);
 SELECT f.fields INTO summary FROM household.binding b JOIN household.food f ON (f.id,f.home)=(b.food_id,b.home)
 WHERE b.serial=sid AND b.home=g.home;
 RETURN jsonb_build_object('actor',g.actor,'house',g.home,'role',g.permission,'food',summary,
                           '_grant',g.grant_id,'_version',g.version);
END $$;

CREATE FUNCTION household.challenge(tok bytea, operation uuid, sid text)
 RETURNS TABLE(kv int, expected bytea, family int) LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
DECLARE g household.history; who int;
BEGIN
 SELECT actor INTO STRICT who FROM household.sessions WHERE digest=tok;
 PERFORM pg_advisory_xact_lock(hashtextextended('claim/'||who||'/'||operation,0));
 g:=household.live(tok);
 IF g.permission NOT IN ('owner','editor') THEN RAISE insufficient_privilege; END IF;
 SELECT key_version,mac INTO STRICT kv,expected FROM df.label WHERE serial=sid AND state='issued' FOR UPDATE;
 family:=g.home;
 RETURN NEXT;
END $$;

CREATE FUNCTION household.bind(tok bytea, operation uuid, sid text, kv int, proof bytea, fp bytea, body jsonb)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE g household.history; prior household.receipt; item uuid:=gen_random_uuid(); locked record;
BEGIN
 SELECT * INTO STRICT locked FROM household.challenge(tok,operation,sid);
 IF (locked.kv,locked.expected) IS DISTINCT FROM (kv,proof) THEN RAISE insufficient_privilege; END IF;
 g:=household.live(tok);
 SELECT * INTO prior FROM household.receipt WHERE actor=g.actor AND action='claim' AND op=operation;
 IF FOUND THEN
  IF (prior.home,prior.grant_id,prior.version,prior.serial,prior.fingerprint)
    IS DISTINCT FROM (g.home,g.grant_id,g.version,sid,fp) THEN RAISE insufficient_privilege; END IF;
  RETURN prior.food_id;
 END IF;
 IF EXISTS(SELECT FROM household.binding WHERE serial=sid) THEN RAISE insufficient_privilege; END IF;
 INSERT INTO household.food VALUES(item,g.home,sid,body);
 INSERT INTO household.binding(serial,food_id,home) VALUES(sid,item,g.home);
 INSERT INTO household.receipt VALUES(g.actor,'claim',operation,g.home,g.grant_id,g.version,sid,item,fp);
 INSERT INTO household.audit(actor,action,op) VALUES(g.actor,'claim',operation);
 RETURN item;
END $$;
RESET ROLE;
GRANT CREATE ON SCHEMA household TO bind_api;
DO $$
DECLARE f regprocedure;
BEGIN
 FOR f IN SELECT oid::regprocedure FROM pg_proc WHERE pronamespace='household'::regnamespace LOOP
  EXECUTE format('ALTER FUNCTION %s OWNER TO bind_api',f);
 END LOOP;
END $$;
REVOKE CREATE ON SCHEMA household FROM bind_api;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA household FROM PUBLIC;
GRANT EXECUTE ON FUNCTION household.login_fixture(bytea,int), household.logout(bytea),
 household.context(bytea,text), household.challenge(bytea,uuid,text),
 household.bind(bytea,uuid,text,int,bytea,bytea,jsonb) TO bind_server;
