-- When each Pilot Intel entry was last reported, so the pilot-reap job can remove
-- it a day later. Existing entries count from when they were first listed.
--
-- Rollback: src/db/migrations/0082_pilot_last_reported.rollback.sql.

ALTER TABLE "ap_map_pilot" ADD COLUMN "last_reported_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
UPDATE "ap_map_pilot" SET "last_reported_at" = "created_at";
