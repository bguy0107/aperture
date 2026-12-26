-- The ship a viewer says a reported pilot is flying, shown in Pilot Intel.
-- Null is unknown.
--
-- Rollback: src/db/migrations/0080_pilot_current_ship.rollback.sql.

ALTER TABLE "ap_map_pilot" ADD COLUMN "ship_type_id" integer;--> statement-breakpoint
ALTER TABLE "ap_map_pilot" ADD CONSTRAINT "ap_map_pilot_ship_type_id_universe_type_id_fk" FOREIGN KEY ("ship_type_id") REFERENCES "public"."universe_type"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
INSERT INTO "ap_event_kind" ("kind", "category") VALUES ('pilot.updated', 'pilot');
