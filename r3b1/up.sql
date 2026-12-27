-- Only in a disposable R3a composition. list_items takes session then
-- membership FOR SHARE via household.live and projects one unfiltered page.
GRANT CREATE ON SCHEMA pantry TO bind_api;
SET LOCAL ROLE bind_api;
CREATE FUNCTION pantry.temporary_page(tok bytea) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE page jsonb; issued timestamptz; until_at timestamptz; ms int;
BEGIN
 page:=pantry.list_items(tok,'','all','all');
 SELECT expires INTO STRICT until_at FROM household.sessions WHERE digest=tok AND NOT revoked;
 issued:=clock_timestamp();
 ms:=floor(1000*extract(epoch FROM least(interval '300 seconds',until_at-issued)))::int;
 IF ms<1 OR page->>'day'<>to_char(issued AT TIME ZONE 'Asia/Ho_Chi_Minh','YYYY-MM-DD')
 THEN RAISE insufficient_privilege; END IF;
 RETURN (page-'counts'-'matched_total')||jsonb_build_object(
   'issued_at',issued,'duration_ms',ms);
END $$;
RESET ROLE;
REVOKE CREATE ON SCHEMA pantry FROM bind_api;
REVOKE EXECUTE ON FUNCTION pantry.temporary_page(bytea) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pantry.temporary_page(bytea) TO bind_server;
