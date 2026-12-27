-- Test harness only. Isolated database and cluster roles created by up.sql.
DROP SCHEMA df CASCADE;
ALTER DEFAULT PRIVILEGES FOR ROLE df_owner GRANT EXECUTE ON FUNCTIONS TO PUBLIC;
DROP ROLE df_a,df_b,df_web,df_read,df_write,df_owner;
