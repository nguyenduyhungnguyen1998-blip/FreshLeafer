-- Disposable cluster only, applied inside one transaction after R2c.
CREATE SCHEMA family AUTHORIZATION bind_owner;
REVOKE ALL ON SCHEMA family FROM PUBLIC;
GRANT USAGE ON SCHEMA family TO bind_api,bind_server;
SET LOCAL ROLE bind_owner;
CREATE TABLE family.visitor(
 digest bytea PRIMARY KEY CHECK(octet_length(digest)=32),
 actor int NOT NULL CHECK(actor BETWEEN 1 AND 7),
 expires timestamptz NOT NULL DEFAULT clock_timestamp()+interval '15 min',
 revoked boolean NOT NULL DEFAULT false
);
CREATE TABLE family.invitation(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), verifier bytea UNIQUE NOT NULL CHECK(octet_length(verifier)=32),
 home int NOT NULL, sender int NOT NULL, sender_grant uuid NOT NULL, sender_version int NOT NULL,
 target int NOT NULL CHECK(target BETWEEN 1 AND 7 AND target<>sender),
 eligible_at_issue boolean NOT NULL, previous_version int NOT NULL, permission text NOT NULL CHECK(permission IN ('editor','viewer')),
 expires timestamptz NOT NULL DEFAULT clock_timestamp()+interval '15 min',
 state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','used','cancelled')),
 FOREIGN KEY(sender,home,sender_grant,sender_version) REFERENCES household.history(actor,home,grant_id,version)
);
CREATE TABLE family.receipt(
 actor int NOT NULL, action text NOT NULL CHECK(action IN ('issue','accept','cancel','remove')),
 op uuid NOT NULL, home int NOT NULL, grant_id uuid NOT NULL, version int NOT NULL,
 target int NOT NULL, invitation uuid REFERENCES family.invitation, removed uuid REFERENCES household.history,
 PRIMARY KEY(actor,action,op),
 CHECK((action='remove' AND removed IS NOT NULL AND invitation IS NULL) OR
       (action<>'remove' AND invitation IS NOT NULL AND removed IS NULL)),
 FOREIGN KEY(actor,home,grant_id,version) REFERENCES household.history(actor,home,grant_id,version)
);
CREATE TABLE family.audit(
 actor int NOT NULL, action text NOT NULL, op uuid NOT NULL, recorded timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(actor,action,op), FOREIGN KEY(actor,action,op) REFERENCES family.receipt
);
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['visitor','invitation','receipt','audit'] LOOP
  EXECUTE format('ALTER TABLE family.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE family.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('GRANT SELECT,INSERT ON family.%I TO bind_api',t);
  EXECUTE format('CREATE POLICY family_read ON family.%I FOR SELECT TO bind_api USING(session_user=''bind_server'')',t);
  EXECUTE format('CREATE POLICY family_write ON family.%I FOR INSERT TO bind_api WITH CHECK(session_user=''bind_server'')',t);
 END LOOP;
END $$;
GRANT UPDATE(revoked) ON family.visitor TO bind_api;
GRANT UPDATE(state) ON family.invitation TO bind_api;
CREATE POLICY retire ON family.visitor FOR UPDATE TO bind_api USING(session_user='bind_server') WITH CHECK(revoked);
CREATE POLICY close ON family.invitation FOR UPDATE TO bind_api USING(session_user='bind_server' AND state='open')
 WITH CHECK(state IN ('used','cancelled'));
GRANT INSERT ON household.member,household.history TO bind_api;
GRANT UPDATE(home,grant_id,version) ON household.member TO bind_api;
CREATE POLICY join_history ON household.history FOR INSERT TO bind_api
 WITH CHECK(session_user='bind_server' AND permission IN ('viewer','editor'));
CREATE POLICY join_pointer ON household.member FOR INSERT TO bind_api WITH CHECK(session_user='bind_server' AND enabled);
CREATE POLICY move_pointer ON household.member FOR UPDATE TO bind_api
 USING(session_user='bind_server') WITH CHECK(session_user='bind_server');
RESET ROLE;
GRANT CREATE ON SCHEMA family TO bind_api;
SET LOCAL ROLE bind_api;

CREATE FUNCTION family.sign_out(tok bytea) RETURNS void LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 PERFORM household.logout(tok);
 UPDATE family.visitor SET revoked=true WHERE digest=tok AND NOT revoked;
END $$;

CREATE FUNCTION family.sign_in(tok bytea,who int) RETURNS void LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(721,who);
 IF EXISTS(SELECT FROM household.member WHERE actor=who AND enabled) THEN
  PERFORM household.login_fixture(tok,who);
 ELSE
  INSERT INTO family.visitor(digest,actor) VALUES(tok,who);
 END IF;
END $$;

CREATE FUNCTION family.guest(tok bytea) RETURNS int LANGUAGE sql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
 SELECT actor FROM family.visitor WHERE digest=tok AND NOT revoked AND expires>clock_timestamp()
$$;

CREATE FUNCTION family.roster(tok bytea) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
DECLARE g household.history;
BEGIN
 g:=household.live(tok);
 IF g.permission<>'owner' THEN RAISE insufficient_privilege; END IF;
 RETURN jsonb_build_object('members',(SELECT jsonb_agg(jsonb_build_object(
  'person',m.actor,'role',h.permission,'grant',m.grant_id) ORDER BY m.actor)
  FROM household.member m JOIN household.history h USING(actor,home,grant_id,version)
  WHERE m.home=g.home AND m.enabled),
  'open',coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.id,'person',i.target,
   'role',i.permission,'expires',i.expires) ORDER BY i.expires) FROM family.invitation i
   WHERE i.home=g.home AND i.state='open' AND i.expires>clock_timestamp()),'[]'::jsonb));
END $$;

-- The first read only identifies mutexes. No authority follows from it.
CREATE FUNCTION family.locks(who int,act text,operation uuid,hid int,person int)
 RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('family/'||who||'/'||act||'/'||operation,0));
 PERFORM pg_advisory_xact_lock(720,hid);
 PERFORM pg_advisory_xact_lock(721,person);
END $$;

CREATE FUNCTION family.manage(tok bytea,act text,operation uuid,person int,kind text,ref uuid,mac bytea)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who int; hid int; g household.history; prior family.receipt; inv family.invitation; again boolean; active_home int;
BEGIN
 SELECT actor,home INTO STRICT who,hid FROM household.sessions WHERE digest=tok;
 IF act='cancel' THEN SELECT target INTO STRICT person FROM family.invitation WHERE id=ref AND home=hid; END IF;
 IF act='remove' THEN SELECT actor INTO STRICT person FROM household.history WHERE grant_id=ref AND home=hid; END IF;
 PERFORM family.locks(who,act,operation,hid,person);
 g:=household.live(tok);
 IF g.permission<>'owner' OR g.home<>hid OR person=who OR person NOT BETWEEN 1 AND 7
    OR act NOT IN ('issue','cancel','remove') THEN RAISE insufficient_privilege; END IF;
 SELECT * INTO prior FROM family.receipt WHERE actor=who AND action=act AND op=operation;
 again:=FOUND;
 IF again THEN
  IF (prior.home,prior.grant_id,prior.version,prior.target) IS DISTINCT FROM (hid,g.grant_id,g.version,person)
   THEN RAISE insufficient_privilege; END IF;
  IF act='issue' THEN
   SELECT * INTO STRICT inv FROM family.invitation WHERE id=prior.invitation AND permission=kind;
  ELSIF coalesce(prior.invitation,prior.removed) IS DISTINCT FROM ref THEN RAISE insufficient_privilege;
  END IF;
 ELSE
  IF act='issue' THEN
   -- Only the sender's own roster is visible. Freeze eligibility under the actor mutex.
   SELECT home INTO active_home FROM household.member WHERE actor=person AND enabled;
   IF active_home=hid THEN RAISE insufficient_privilege; END IF;
   INSERT INTO family.invitation(verifier,home,sender,sender_grant,sender_version,target,eligible_at_issue,previous_version,permission)
   VALUES(mac,hid,who,g.grant_id,g.version,person,active_home IS NULL,
     (SELECT coalesce(max(version),0) FROM household.history WHERE actor=person),kind) RETURNING * INTO inv;
  ELSIF act='cancel' THEN
   UPDATE family.invitation SET state='cancelled' WHERE id=ref AND home=hid AND state='open'
    AND expires>clock_timestamp() RETURNING * INTO STRICT inv;
  ELSE
   UPDATE household.member m SET enabled=false FROM household.history h
    WHERE m.actor=person AND m.home=hid AND m.enabled AND m.grant_id=ref
     AND h.grant_id=m.grant_id AND h.permission IN ('editor','viewer');
   IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
  END IF;
  INSERT INTO family.receipt VALUES(who,act,operation,hid,g.grant_id,g.version,person,inv.id,
    CASE WHEN act='remove' THEN ref END);
  INSERT INTO family.audit(actor,action,op) VALUES(who,act,operation);
 END IF;
 RETURN jsonb_build_object('id',coalesce(inv.id,ref),'fresh',NOT again,'expires',inv.expires);
END $$;

CREATE FUNCTION family.eligible(mac bytea,who int) RETURNS family.invitation
 LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $$
DECLARE i family.invitation;
BEGIN
 SELECT * INTO STRICT i FROM family.invitation WHERE verifier=mac AND target=who AND state='open';
 PERFORM FROM household.member m JOIN household.history h USING(actor,home,grant_id,version)
  WHERE m.actor=i.sender AND m.home=i.home AND m.enabled AND h.permission='owner'
   AND m.grant_id=i.sender_grant AND m.version=i.sender_version FOR SHARE OF m;
 IF NOT FOUND OR NOT i.eligible_at_issue OR i.expires<=clock_timestamp()
  OR EXISTS(SELECT FROM household.member WHERE actor=who AND enabled)
  OR i.previous_version<>(SELECT coalesce(max(version),0) FROM household.history WHERE actor=who)
 THEN RAISE insufficient_privilege; END IF;
 RETURN i;
END $$;

CREATE FUNCTION family.preview(tok bytea,mac bytea) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp AS $$
DECLARE i family.invitation; who int;
BEGIN
 who:=family.guest(tok);
 i:=family.eligible(mac,who);
 RETURN jsonb_build_object('home',i.home,'role',i.permission,'expires',i.expires);
END $$;

CREATE FUNCTION family.accept(tok bytea,operation uuid,mac bytea,newtok bytea)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE who int; hid int; i family.invitation; g household.history; prior family.receipt;
BEGIN
 SELECT actor INTO STRICT who FROM (
   SELECT actor FROM family.visitor WHERE digest=tok UNION ALL SELECT actor FROM household.sessions WHERE digest=tok
 ) hint;
 SELECT home INTO STRICT hid FROM family.invitation WHERE verifier=mac AND target=who;
 PERFORM family.locks(who,'accept',operation,hid,who);
 SELECT * INTO prior FROM family.receipt WHERE actor=who AND action='accept' AND op=operation;
 IF FOUND THEN
  g:=household.live(tok);
  IF (prior.home,prior.grant_id,prior.version) IS DISTINCT FROM (g.home,g.grant_id,g.version)
    OR NOT EXISTS(SELECT FROM family.invitation WHERE id=prior.invitation AND verifier=mac
       AND target=g.actor AND home=g.home AND state='used') THEN RAISE insufficient_privilege; END IF;
  RETURN false;
 END IF;
 PERFORM FROM family.visitor WHERE digest=tok AND actor=who AND NOT revoked AND expires>clock_timestamp() FOR UPDATE;
 IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
 i:=family.eligible(mac,who);
 IF i.home<>hid THEN RAISE insufficient_privilege; END IF;
 UPDATE family.invitation SET state='used' WHERE id=i.id AND state='open' AND expires>clock_timestamp();
 IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
 INSERT INTO household.history(actor,home,version,permission)
  VALUES(who,hid,i.previous_version+1,i.permission) RETURNING * INTO g;
 INSERT INTO household.member VALUES(who,hid,g.grant_id,g.version,true)
  ON CONFLICT(actor) DO UPDATE SET home=excluded.home,grant_id=excluded.grant_id,version=excluded.version,enabled=true
  WHERE NOT household.member.enabled;
 IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
 UPDATE family.visitor SET revoked=true WHERE actor=who AND NOT revoked;
 INSERT INTO household.sessions(digest,actor,home,grant_id,version,expires)
  VALUES(newtok,who,hid,g.grant_id,g.version,clock_timestamp()+interval '15 min');
 INSERT INTO family.receipt VALUES(who,'accept',operation,hid,g.grant_id,g.version,who,i.id,NULL);
 INSERT INTO family.audit(actor,action,op) VALUES(who,'accept',operation);
 RETURN true;
END $$;
RESET ROLE;
REVOKE CREATE ON SCHEMA family FROM bind_api;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA family FROM PUBLIC;
GRANT EXECUTE ON FUNCTION family.sign_in(bytea,int),family.sign_out(bytea),family.guest(bytea),
 family.preview(bytea,bytea),family.manage(bytea,text,uuid,int,text,uuid,bytea),
 family.roster(bytea),family.accept(bytea,uuid,bytea,bytea) TO bind_server;
