SET LOCAL ROLE bind_owner;
ALTER TABLE family.visitor ADD FOREIGN KEY(actor) REFERENCES gate.identity;
ALTER TABLE family.invitation ADD FOREIGN KEY(target) REFERENCES gate.identity;
ALTER TABLE family.receipt ADD FOREIGN KEY(target) REFERENCES gate.identity;
CREATE POLICY exchange_history ON household.member FOR SELECT TO bind_api USING(session_user='gate_auth');
CREATE POLICY exchange_lock ON household.member FOR UPDATE TO bind_api USING(session_user='gate_auth') WITH CHECK(false);
CREATE POLICY exchange_ticket ON household.sessions FOR INSERT TO bind_api WITH CHECK(session_user='gate_auth');
CREATE POLICY exchange_guest ON family.visitor FOR INSERT TO bind_api WITH CHECK(session_user='gate_auth');
RESET ROLE;
SET LOCAL ROLE bind_api;
CREATE FUNCTION gate.begin_flow(s bytea,b bytea,oldtok bytea,dest text,inv bytea) RETURNS void
 LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 INSERT INTO gate.flow(state_hash,browser_hash,prior,destination,invitation) VALUES(s,b,oldtok,dest,inv)
$$;
CREATE FUNCTION gate.consume(s bytea,b bytea,oldtok bytea) RETURNS TABLE(dest text,inv bytea)
 LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 DELETE FROM gate.flow WHERE state_hash=s AND browser_hash=b AND prior=oldtok
 AND deadline>clock_timestamp() RETURNING destination,invitation
$$;
CREATE FUNCTION gate.exchange(tok bytea,iss text,sub uuid,session_ref uuid,ends timestamptz,t bytea,inv bytea)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who int; expires_at timestamptz;
BEGIN
 SELECT i.actor,least(p.until_at,ends,clock_timestamp()+interval '15 min') INTO STRICT who,expires_at
 FROM gate.identity i JOIN gate.provider_session p USING(issuer,subject)
 WHERE i.issuer=iss AND i.subject=sub AND i.enabled AND p.sid=session_ref AND NOT p.revoked;
 PERFORM pg_advisory_xact_lock(721,who);
 IF ends IS NULL OR expires_at<=clock_timestamp() THEN RAISE insufficient_privilege; END IF;
 INSERT INTO gate.lease VALUES(tok,who,iss,sub,session_ref,expires_at,t,inv);
 INSERT INTO household.sessions(digest,actor,home,grant_id,version,expires)
 SELECT tok,actor,home,grant_id,version,expires_at FROM household.member WHERE actor=who AND enabled FOR SHARE;
 IF NOT FOUND THEN
  INSERT INTO family.visitor(digest,actor,expires) VALUES(tok,who,expires_at);
 END IF;
END $$;
CREATE FUNCTION gate.rotate(tok bytea,fresh bytea) RETURNS void LANGUAGE plpgsql
 SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 UPDATE gate.lease SET digest=fresh WHERE digest=tok;
 IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
END $$;
CREATE FUNCTION gate.invitation(tok bytea,t bytea) RETURNS bytea LANGUAGE sql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
 SELECT invitation FROM gate.lease WHERE digest=tok AND ticket=t AND gate.active(tok)
$$;
CREATE FUNCTION gate.labels(tok bytea) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
DECLARE g household.history;
BEGIN
 g:=household.live(tok);
 IF g.permission<>'owner' THEN RAISE insufficient_privilege; END IF;
 RETURN jsonb_build_object('contacts',coalesce((SELECT jsonb_agg(actor ORDER BY actor)
   FROM gate.contact WHERE home=g.home),'[]'::jsonb),
  'labels',(SELECT jsonb_object_agg(actor,label) FROM gate.identity WHERE actor IN (
    SELECT actor FROM household.member WHERE home=g.home AND enabled
    UNION SELECT actor FROM gate.contact WHERE home=g.home
    UNION SELECT target FROM family.invitation WHERE home=g.home AND state='open' AND expires>clock_timestamp())));
END $$;
CREATE FUNCTION gate.spend(k bytea) RETURNS int LANGUAGE sql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
 INSERT INTO gate.bucket AS b VALUES(k,floor(extract(epoch FROM clock_timestamp())/60)::bigint,1)
 ON CONFLICT(scope) DO UPDATE SET window_id=excluded.window_id,
 requests=CASE WHEN b.window_id=excluded.window_id THEN b.requests+1 ELSE 1 END RETURNING requests
$$;
RESET ROLE;
REVOKE CREATE ON SCHEMA gate FROM bind_api;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA gate FROM PUBLIC;
GRANT EXECUTE ON FUNCTION gate.begin_flow(bytea,bytea,bytea,text,bytea),gate.consume(bytea,bytea,bytea),
 gate.exchange(bytea,text,uuid,uuid,timestamptz,bytea,bytea) TO gate_auth;
GRANT EXECUTE ON FUNCTION gate.spend(bytea),gate.invitation(bytea,bytea),gate.labels(bytea) TO bind_server;
DO $$
DECLARE r text;
BEGIN
 FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
  IF EXISTS(SELECT FROM pg_roles WHERE rolname=r) THEN
   EXECUTE format('REVOKE ALL ON SCHEMA gate,household,family,paper,pantry,df FROM %I',r);
   EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA gate,household,family,paper,pantry,df FROM %I',r);
   EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA gate,household,family,paper,pantry,df FROM %I',r);
  END IF;
 END LOOP;
END $$;
