CREATE TYPE "public"."sponsor_scope" AS ENUM('site', 'event');--> statement-breakpoint
CREATE TABLE "event_sponsors" (
	"event_id" uuid NOT NULL,
	"sponsor_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_sponsors_event_id_sponsor_id_pk" PRIMARY KEY("event_id","sponsor_id")
);
--> statement-breakpoint
ALTER TABLE "sponsors" ADD COLUMN "scope" "sponsor_scope" DEFAULT 'site' NOT NULL;--> statement-breakpoint
ALTER TABLE "event_sponsors" ADD CONSTRAINT "event_sponsors_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_sponsors" ADD CONSTRAINT "event_sponsors_sponsor_id_sponsors_id_fk" FOREIGN KEY ("sponsor_id") REFERENCES "public"."sponsors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_sponsors_sponsor_id_idx" ON "event_sponsors" USING btree ("sponsor_id");--> statement-breakpoint
ALTER TABLE "sponsors" ADD CONSTRAINT "sponsors_event_scope_not_presenting" CHECK ("sponsors"."scope" = 'site' OR "sponsors"."level" <> 'presenting');