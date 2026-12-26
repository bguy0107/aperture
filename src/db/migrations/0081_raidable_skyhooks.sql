-- Raidable skyhooks near null-sec systems, listed in the Intel panel.
--
-- universe_raidable_skyhook — skyhooks whose theft window is open or opens
--   shortly, full-replaced each refresh by the skyhook-refresh job.
-- universe_planet — name and type of each planet seen in that feed, looked up once.
--
-- Rollback: src/db/migrations/0081_raidable_skyhooks.rollback.sql.

CREATE TABLE "universe_planet" (
	"id" integer PRIMARY KEY NOT NULL,
	"system_id" integer NOT NULL,
	"name" text NOT NULL,
	"type_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "universe_raidable_skyhook" (
	"planet_id" integer PRIMARY KEY NOT NULL,
	"system_id" integer NOT NULL,
	"raidable_from" timestamp with time zone NOT NULL,
	"raidable_until" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "universe_planet" ADD CONSTRAINT "universe_planet_system_id_universe_system_id_fk" FOREIGN KEY ("system_id") REFERENCES "public"."universe_system"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "universe_raidable_skyhook" ADD CONSTRAINT "universe_raidable_skyhook_system_id_universe_system_id_fk" FOREIGN KEY ("system_id") REFERENCES "public"."universe_system"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "universe_raidable_skyhook_system_id_idx" ON "universe_raidable_skyhook" USING btree ("system_id");