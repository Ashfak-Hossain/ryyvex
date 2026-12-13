CREATE TABLE "listed_ticket_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"name" text NOT NULL,
	"price_paisa" bigint NOT NULL,
	"note" text,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "listed_ticket_types_price_nonneg" CHECK ("listed_ticket_types"."price_paisa" >= 0)
);
--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "external_ticket_url" text;--> statement-breakpoint
ALTER TABLE "listed_ticket_types" ADD CONSTRAINT "listed_ticket_types_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "listed_ticket_types_event_id_idx" ON "listed_ticket_types" USING btree ("event_id","position");--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_external_ticket_url_https" CHECK ("events"."external_ticket_url" IS NULL OR "events"."external_ticket_url" ~ '^https://\S+$');