CREATE TABLE "volunteer_roles" (
	"id" serial PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"confirmed" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "volunteers" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"location" text NOT NULL,
	"areas" text NOT NULL,
	"skills" text NOT NULL,
	"availability" text NOT NULL,
	"mode" text NOT NULL,
	"learner_contact" boolean DEFAULT false NOT NULL,
	"motivation" text NOT NULL,
	"link" text,
	"referee_name" text NOT NULL,
	"referee_contact" text NOT NULL,
	"age_confirmed_at" timestamp with time zone NOT NULL,
	"conduct_agreed_at" timestamp with time zone NOT NULL,
	"consent_at" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"admin_notes" text,
	"references_checked_at" timestamp with time zone,
	"safeguarding_briefed_at" timestamp with time zone,
	"reviewed_at" timestamp with time zone,
	"reviewed_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "volunteers_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
ALTER TABLE "volunteers" ADD CONSTRAINT "volunteers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;