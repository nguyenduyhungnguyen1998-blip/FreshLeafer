-- Disposable only. Apply after R2b in a single administrative transaction.
DO $$ BEGIN IF current_setting('track_commit_timestamp') <> 'on' THEN RAISE EXCEPTION 'Require disposable cluster with track_commit_timestamp=on'; END IF; END $$;
CREATE SCHEMA paper AUTHORIZATION bind_owner;
REVOKE ALL ON SCHEMA paper FROM PUBLIC;
GRANT USAGE ON SCHEMA paper TO bind_api,bind_server;
GRANT SELECT(profile) ON df.label TO bind_api;
SET LOCAL ROLE bind_owner;
CREATE TABLE paper.observation(
 observation_id uuid PRIMARY KEY, serial text NOT NULL UNIQUE, food_id uuid NOT NULL, home int NOT NULL,
 actor int NOT NULL, grant_id uuid NOT NULL, version int NOT NULL,
 profile text NOT NULL CHECK(profile IN ('strip1','strip2')),
 reader text NOT NULL CHECK(reader ~ '^B0-[a-f0-9]{64}$'),
 source text NOT NULL CHECK(source IN ('manual','photo')),
 hex text NOT NULL CHECK(hex ~ '^#[0-9A-F]{6}$'),
 CHECK(source='photo' OR hex IN ('#9861B1','#D66A86','#E69446')),
 UNIQUE(observation_id,actor),
 FOREIGN KEY(serial,food_id,home) REFERENCES household.binding(serial,food_id,home),
 FOREIGN KEY(actor,home,grant_id,version) REFERENCES household.history(actor,home,grant_id,version)
);
CREATE TABLE paper.seal_receipt(
 actor int NOT NULL, op uuid NOT NULL, observation_id uuid NOT NULL UNIQUE,
 fingerprint bytea NOT NULL CHECK(octet_length(fingerprint)=32),
 PRIMARY KEY(actor,op), FOREIGN KEY(observation_id,actor) REFERENCES paper.observation(observation_id,actor)
);
CREATE TABLE paper.seal_audit(
 actor int NOT NULL, op uuid NOT NULL,
 PRIMARY KEY(actor,op), FOREIGN KEY(actor,op) REFERENCES paper.seal_receipt
);
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['observation','seal_receipt','seal_audit'] LOOP
  EXECUTE format('ALTER TABLE paper.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE paper.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('GRANT SELECT,INSERT ON paper.%I TO bind_api',t);
  EXECUTE format('CREATE POLICY read_rows ON paper.%I FOR SELECT TO bind_api USING(session_user=''bind_server'')',t);
  EXECUTE format('CREATE POLICY append_rows ON paper.%I FOR INSERT TO bind_api WITH CHECK(session_user=''bind_server'')',t);
 END LOOP;
END $$;
RESET ROLE;
GRANT CREATE ON SCHEMA paper TO bind_api;
SET LOCAL ROLE bind_api;
CREATE FUNCTION paper.summary(tok bytea,sid text) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE g household.history; result jsonb;
BEGIN
 g:=household.live(tok);
 SELECT jsonb_build_object('source',o.source,'hex',o.hex,'saved_at',pg_xact_commit_timestamp(a.xmin))
 INTO result FROM paper.observation o JOIN paper.seal_receipt USING(observation_id,actor)
 JOIN paper.seal_audit a USING(actor,op) WHERE o.serial=sid AND o.home=g.home;
 RETURN result;
END $$;

CREATE FUNCTION paper.scope(tok bytea,operation uuid,sid text)
 RETURNS TABLE(item uuid,family int,kind text,who int,gid uuid,ver int)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE g household.history;
BEGIN
 SELECT actor INTO STRICT who FROM household.sessions WHERE digest=tok;
 PERFORM pg_advisory_xact_lock(hashtextextended('seal/'||who||'/'||operation,0));
 g:=household.live(tok);
 IF g.permission NOT IN ('owner','editor') THEN RAISE insufficient_privilege; END IF;
 SELECT profile INTO STRICT kind FROM df.label WHERE serial=sid AND state='issued' FOR UPDATE;
 SELECT food_id,home INTO STRICT item,family FROM household.binding WHERE serial=sid AND home=g.home;
 gid:=g.grant_id; ver:=g.version;
 RETURN NEXT;
END $$;

CREATE FUNCTION paper.seal(tok bytea,operation uuid,sid text,src text,rgb text,build text,fp bytea)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE s record; prev record; result uuid:=gen_random_uuid();
BEGIN
 SELECT * INTO STRICT s FROM paper.scope(tok,operation,sid);
 SELECT o.*,r.fingerprint INTO prev FROM paper.seal_receipt r JOIN paper.observation o USING(observation_id,actor)
 WHERE r.actor=s.who AND r.op=operation;
 IF FOUND THEN
  IF (prev.serial,prev.food_id,prev.home,prev.grant_id,prev.version,prev.profile,prev.source,prev.hex,prev.reader,prev.fingerprint)
   IS DISTINCT FROM (sid,s.item,s.family,s.gid,s.ver,s.kind,src,rgb,build,fp) THEN RAISE insufficient_privilege; END IF;
  RETURN prev.observation_id;
 END IF;
 INSERT INTO paper.observation VALUES(result,sid,s.item,s.family,s.who,s.gid,s.ver,s.kind,build,src,rgb);
 INSERT INTO paper.seal_receipt VALUES(s.who,operation,result,fp);
 INSERT INTO paper.seal_audit(actor,op) VALUES(s.who,operation);
 RETURN result;
END $$;
RESET ROLE;
REVOKE CREATE ON SCHEMA paper FROM bind_api;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA paper FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA paper TO bind_server;
