DROP SCHEMA family CASCADE;
DROP POLICY join_history ON household.history;
DROP POLICY join_pointer ON household.member;
DROP POLICY move_pointer ON household.member;
REVOKE INSERT ON household.member,household.history FROM bind_api;
REVOKE UPDATE(home,grant_id,version) ON household.member FROM bind_api;
