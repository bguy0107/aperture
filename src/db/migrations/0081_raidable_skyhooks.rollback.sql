-- Manual rollback for 0081_raidable_skyhooks.sql.
--   psql "$DATABASE_URL" -f src/db/migrations/0081_raidable_skyhooks.rollback.sql
DROP TABLE IF EXISTS "universe_raidable_skyhook";
DROP TABLE IF EXISTS "universe_planet";
