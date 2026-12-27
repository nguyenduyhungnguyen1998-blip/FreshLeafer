-- One fresh, disposable cluster. No membership edges between these roles.
CREATE ROLE df_owner NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE df_write NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE df_read NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE df_a LOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
CREATE ROLE df_b LOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
CREATE ROLE df_web LOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
CREATE SCHEMA df AUTHORIZATION df_owner;
REVOKE ALL ON SCHEMA df FROM PUBLIC;
SET LOCAL ROLE df_owner;
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES REVOKE ALL ON TABLES FROM PUBLIC;
GRANT USAGE ON SCHEMA df TO df_write,df_read,df_a,df_b,df_web;

CREATE FUNCTION df.valid_id(s text) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $$
DECLARE alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
        remainder integer := 0;
BEGIN
 IF length(s)<>19 OR s COLLATE "C" !~ '^D1-[0-9A-HJKMNP-TV-Z]{13}-[01][0-9A-HJKMNP-TV-Z]$' THEN RETURN false; END IF;
 FOR i IN 4..16 LOOP
  remainder := (32*remainder+strpos(alphabet,substr(s,i,1))-1)%37;
 END LOOP;
 RETURN right(s,2)=substr(alphabet,1+remainder/32,1)||substr(alphabet,1+remainder%32,1);
END $$;
CREATE TABLE df.issuer(id integer PRIMARY KEY CHECK(id>0));
CREATE TABLE df.authority(
 actor name PRIMARY KEY, issuer integer NOT NULL REFERENCES df.issuer,
 grant_id integer UNIQUE NOT NULL, authz_version integer NOT NULL CHECK(authz_version>0),
 enabled boolean NOT NULL, UNIQUE(actor,issuer,grant_id)
);
CREATE TABLE df.batch(
 id integer PRIMARY KEY CHECK(id>0), issuer integer NOT NULL REFERENCES df.issuer,
 profile text NOT NULL CHECK(profile IN ('strip1','strip2')), UNIQUE(id,issuer,profile)
);
CREATE TABLE df.label(
 serial text PRIMARY KEY CHECK(df.valid_id(serial)), issuer integer NOT NULL,
 batch integer NOT NULL, profile text NOT NULL,
 key_version integer NOT NULL CHECK(key_version>0),
 mac bytea NOT NULL CHECK(octet_length(mac)=32),
 state text NOT NULL DEFAULT 'issued' CHECK(state IN ('issued','void')),
 FOREIGN KEY(batch,issuer,profile) REFERENCES df.batch(id,issuer,profile)
);
CREATE TABLE df.receipt(
 actor name NOT NULL, action text NOT NULL CHECK(action IN ('issue','void')),
 op uuid NOT NULL, fingerprint bytea NOT NULL CHECK(octet_length(fingerprint)=32),
 serial text NOT NULL REFERENCES df.label, issuer integer NOT NULL,
 grant_id integer NOT NULL, authz_version integer NOT NULL,
 PRIMARY KEY(actor,action,op), UNIQUE(serial,action),
 FOREIGN KEY(actor,issuer,grant_id) REFERENCES df.authority(actor,issuer,grant_id)
);
CREATE TABLE df.audit(
 actor name NOT NULL, action text NOT NULL, op uuid NOT NULL,
 occurred timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(actor,action,op), FOREIGN KEY(actor,action,op) REFERENCES df.receipt
);
-- Fixtures only, before forcing RLS.
INSERT INTO df.issuer VALUES(1),(2);
INSERT INTO df.authority VALUES('df_a',1,101,1,true),('df_b',2,102,1,true);
INSERT INTO df.batch VALUES(11,1,'strip1'),(12,1,'strip2'),(21,2,'strip1');
DO $$
DECLARE i text;
BEGIN
 FOR i IN SELECT unnest(ARRAY['issuer','authority','batch','label','receipt','audit']) LOOP
  EXECUTE format('ALTER TABLE df.%I ENABLE ROW LEVEL SECURITY',i);
  EXECUTE format('ALTER TABLE df.%I FORCE ROW LEVEL SECURITY',i);
 END LOOP;
END $$ LANGUAGE plpgsql;

GRANT SELECT,UPDATE(enabled) ON df.authority TO df_write;
GRANT SELECT ON df.batch TO df_write;
GRANT SELECT,INSERT,UPDATE(state) ON df.label TO df_write;
GRANT INSERT,SELECT ON df.receipt TO df_write;
GRANT INSERT ON df.audit TO df_write;
GRANT SELECT(serial,state) ON df.label TO df_read;
GRANT EXECUTE ON FUNCTION df.valid_id(text) TO df_write;
CREATE POLICY own_grant ON df.authority FOR SELECT TO df_write
 USING(actor=session_user AND enabled);
-- FOR SHARE requires update visibility. No new row version may pass.
CREATE POLICY lock_grant ON df.authority FOR UPDATE TO df_write
 USING(actor=session_user AND enabled) WITH CHECK(false);
CREATE POLICY own_batches ON df.batch FOR SELECT TO df_write
 USING(issuer IN (SELECT issuer FROM df.authority));
CREATE POLICY own_labels ON df.label FOR SELECT TO df_write
 USING(issuer IN (SELECT issuer FROM df.authority));
CREATE POLICY new_label ON df.label FOR INSERT TO df_write
 WITH CHECK(state='issued' AND issuer IN (SELECT issuer FROM df.authority));
CREATE POLICY retire_label ON df.label FOR UPDATE TO df_write
 USING(state='issued' AND issuer IN (SELECT issuer FROM df.authority))
 WITH CHECK(state='void' AND issuer IN (SELECT issuer FROM df.authority));
CREATE POLICY own_receipts ON df.receipt FOR SELECT TO df_write USING(actor=session_user);
CREATE POLICY record_result ON df.receipt FOR INSERT TO df_write
 WITH CHECK(actor=session_user AND issuer IN (SELECT issuer FROM df.authority));
CREATE POLICY append_event ON df.audit FOR INSERT TO df_write WITH CHECK(actor=session_user);
CREATE POLICY public_issued ON df.label FOR SELECT TO df_read USING(state='issued');

CREATE FUNCTION df.resolve(s text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM df.label WHERE serial=s AND state='issued')
$$;

CREATE FUNCTION df.operate(act text, token uuid, lot integer, kind text, sid text, kv integer, tag bytea)
RETURNS TABLE(code text, fresh boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE g df.authority%ROWTYPE; prior df.receipt%ROWTYPE; fp bytea;
BEGIN
 IF token IS NULL OR act IS NULL OR act NOT IN ('issue','void') THEN
  RAISE EXCEPTION 'invalid request' USING ERRCODE='22023';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(session_user::text||act||token::text,0));
 SELECT * INTO g FROM df.authority WHERE actor=session_user AND enabled FOR SHARE;
 IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
 IF act='issue' THEN
  IF NOT EXISTS(SELECT FROM df.batch WHERE id=lot AND issuer=g.issuer AND profile=kind)
   THEN RAISE insufficient_privilege; END IF;
  fp:=sha256(convert_to(jsonb_build_array('issue-v1',lot,kind)::text,'UTF8'));
 ELSE
  IF lot IS NOT NULL OR kind IS NOT NULL OR tag IS NOT NULL OR kv IS NOT NULL
   OR df.valid_id(sid) IS NOT TRUE THEN RAISE invalid_parameter_value; END IF;
  fp:=sha256(convert_to(jsonb_build_array('void-v1',sid)::text,'UTF8'));
 END IF;
 SELECT * INTO prior FROM df.receipt WHERE actor=session_user AND action=act AND op=token;
 IF FOUND THEN
  IF prior.grant_id<>g.grant_id OR prior.authz_version<>g.authz_version THEN RAISE insufficient_privilege; END IF;
  IF prior.fingerprint<>fp THEN RAISE EXCEPTION 'key conflict' USING ERRCODE='DF001'; END IF;
  RETURN QUERY SELECT prior.serial,false;
  RETURN;
 END IF;
 IF act='issue' THEN
  INSERT INTO df.label(serial,issuer,batch,profile,key_version,mac)
   VALUES(sid,g.issuer,lot,kind,kv,tag) ON CONFLICT(serial) DO NOTHING;
  IF NOT FOUND THEN RAISE EXCEPTION 'collision' USING ERRCODE='DF002'; END IF;
 ELSE
  UPDATE df.label SET state='void' WHERE issuer=g.issuer AND serial=sid AND state='issued';
  IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
 END IF;
 INSERT INTO df.receipt VALUES(session_user,act,token,fp,sid,g.issuer,g.grant_id,g.authz_version);
 INSERT INTO df.audit(actor,action,op) VALUES(session_user,act,token);
 RETURN QUERY SELECT sid,true;
END $$;
RESET ROLE;
GRANT CREATE ON SCHEMA df TO df_read,df_write;
ALTER FUNCTION df.resolve(text) OWNER TO df_read;
ALTER FUNCTION df.operate(text,uuid,integer,text,text,integer,bytea) OWNER TO df_write;
REVOKE CREATE ON SCHEMA df FROM df_read,df_write;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA df FROM PUBLIC;
GRANT EXECUTE ON FUNCTION df.resolve(text) TO df_web;
GRANT EXECUTE ON FUNCTION df.operate(text,uuid,integer,text,text,integer,bytea) TO df_a,df_b;
