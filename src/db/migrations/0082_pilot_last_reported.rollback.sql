-- Manual rollback for 0082_pilot_last_reported.sql.
--   psql "$DATABASE_URL" -f src/db/migrations/0082_pilot_last_reported.rollback.sql
ALTER TABLE "ap_map_pilot" DROP COLUMN IF EXISTS "last_reported_at";
