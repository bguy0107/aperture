-- Pilots reported from Local, listed per chain in the Intel panel.
--
-- Rows hang off the system they were reported in and ride the existing
-- `ap_map_event` -> `tg_map_event_notify` -> `mapUpdate` path; no new trigger.
-- `ap_map_event.kind` has no FK to `ap_event_kind`, so the seed rows are
-- documentation-grade, as in 0044.
--
-- Rollback: src/db/migrations/0079_map_pilots.rollback.sql.

CREATE TABLE "ap_map_pilot" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"map_id" bigint NOT NULL,
	"map_system_id" bigint NOT NULL,
	"eve_character_id" bigint NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ap_map_pilot" ADD CONSTRAINT "ap_map_pilot_map_id_ap_map_id_fk" FOREIGN KEY ("map_id") REFERENCES "public"."ap_map"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ap_map_pilot" ADD CONSTRAINT "ap_map_pilot_map_system_id_ap_map_system_id_fk" FOREIGN KEY ("map_system_id") REFERENCES "public"."ap_map_system"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ap_map_pilot_map_id_idx" ON "ap_map_pilot" USING btree ("map_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ap_map_pilot_system_character_uq" ON "ap_map_pilot" USING btree ("map_system_id","eve_character_id");--> statement-breakpoint
INSERT INTO "ap_event_kind" ("kind", "category") VALUES
	('pilot.added', 'pilot'),
	('pilot.removed', 'pilot');
