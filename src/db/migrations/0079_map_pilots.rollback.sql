-- Manual rollback for 0079_map_pilots.sql.
--   psql "$DATABASE_URL" -f src/db/migrations/0079_map_pilots.rollback.sql
DELETE FROM "ap_event_kind" WHERE "kind" IN ('pilot.added', 'pilot.removed');--> statement-breakpoint
DROP TABLE IF EXISTS "ap_map_pilot";
