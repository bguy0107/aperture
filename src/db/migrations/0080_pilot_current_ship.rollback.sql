-- Manual rollback for 0080_pilot_current_ship.sql.
--   psql "$DATABASE_URL" -f src/db/migrations/0080_pilot_current_ship.rollback.sql
DELETE FROM "ap_event_kind" WHERE "kind" = 'pilot.updated';--> statement-breakpoint
ALTER TABLE "ap_map_pilot" DROP COLUMN IF EXISTS "ship_type_id";
