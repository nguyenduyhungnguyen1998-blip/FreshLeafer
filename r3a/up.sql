-- Disposable R2d database only. No tables, new writers or changes to existing grants.
CREATE SCHEMA pantry AUTHORIZATION bind_owner;
REVOKE ALL ON SCHEMA pantry FROM PUBLIC;
GRANT USAGE ON SCHEMA pantry TO bind_api,bind_server;
GRANT CREATE ON SCHEMA pantry TO bind_api;
SET LOCAL ROLE bind_api;
CREATE FUNCTION pantry.fold(v text) RETURNS text LANGUAGE sql IMMUTABLE STRICT
 SET search_path=pg_catalog,pg_temp AS $$
 SELECT lower(translate(normalize(v,NFD), U&'Đđ\0300\0301\0303\0309\0323\0302\0306\031B','dd') COLLATE "C")
$$;

CREATE FUNCTION pantry.list_items(tok bytea,q text,task text,location text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE g household.history; today date; result jsonb;
BEGIN
 IF q IS NULL OR length(q)>96 OR q ~ '[[:cntrl:]]'
   OR task IS NULL OR task NOT IN ('all','label','storage','unread','saved')
   OR location IS NULL OR location NOT IN ('all','missing','cool','room','frozen','other')
 THEN RAISE invalid_parameter_value; END IF;
 g:=household.live(tok);
 today:=(clock_timestamp() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
 q:=pantry.fold(btrim(q));
 WITH items AS MATERIALIZED (
   SELECT f.id, f.first_serial AS sid, f.fields AS v, o.source,o.hex,o.saved_at,
          coalesce(nullif(f.fields->>'expiry','')::date<=today,false) AS due,
          coalesce(nullif(f.fields->>'place',''),'missing') AS place
   FROM household.food f
   JOIN household.binding b ON (b.serial,b.food_id,b.home)=(f.first_serial,f.id,f.home)
   LEFT JOIN paper.observation o ON (o.serial,o.food_id,o.home)=(b.serial,b.food_id,b.home)
   WHERE f.home=g.home
 ), flags AS MATERIALIZED (
   SELECT *,place IN ('missing','room') AS check_place,source IS NULL AS unread FROM items
 ), matches AS MATERIALIZED (
   SELECT *,CASE WHEN due THEN 0 WHEN check_place THEN 1 WHEN unread THEN 2 ELSE 3 END AS priority
   FROM flags WHERE (location='all' OR location=place)
    AND CASE task WHEN 'label' THEN due WHEN 'storage' THEN check_place
      WHEN 'unread' THEN unread WHEN 'saved' THEN NOT unread ELSE true END
    AND (q='' OR pantry.fold(sid)=q OR strpos(pantry.fold(v->>'name'),q)>0
      OR strpos(pantry.fold(v->>'alias'),q)>0)
 ), page AS (
   SELECT * FROM matches ORDER BY priority,sid COLLATE "C" LIMIT 100
 ), stats AS (
   SELECT count(*) AS total,count(*) FILTER(WHERE due) AS labels,
          count(*) FILTER(WHERE check_place) AS storage,count(*) FILTER(WHERE unread) AS unread
   FROM flags
 ), output AS (
   SELECT count(*) AS n,jsonb_agg(jsonb_build_object(
     'food_id',id,'first_serial',sid,'name',v->>'name','alias',v->>'alias',
     'place',v->>'place','bought',nullif(v->>'bought',''),'expiry',nullif(v->>'expiry',''),
     'grams',nullif(v->>'grams','')::int,'shop',v->>'shop','priority',priority,
     'observation',CASE WHEN NOT unread THEN jsonb_build_object('source',source,'hex',hex,'saved_at',saved_at) END
   ) ORDER BY priority,sid COLLATE "C") AS rows FROM page
 )
 SELECT jsonb_build_object('day',to_char(today,'YYYY-MM-DD'),'_grant',g.grant_id,'_version',g.version,
    'total_household',total,'matched_total',hits,'returned',n,'has_more',hits>n,
    'counts',jsonb_build_object('label',labels,'storage',storage,'unread',unread,'saved',total-unread),
    'items',coalesce(rows,'[]'::jsonb))
 INTO result FROM stats CROSS JOIN output CROSS JOIN (SELECT count(*) AS hits FROM matches) m;
 RETURN result;
END $$;
RESET ROLE;
REVOKE CREATE ON SCHEMA pantry FROM bind_api;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA pantry FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pantry.list_items(bytea,text,text,text) TO bind_server;
