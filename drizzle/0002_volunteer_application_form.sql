ALTER TABLE "volunteers" ALTER COLUMN "location" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "volunteers" ALTER COLUMN "skills" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "volunteers" ALTER COLUMN "mode" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "volunteers" ALTER COLUMN "referee_name" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "volunteers" ALTER COLUMN "referee_contact" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "volunteers" ALTER COLUMN "age_confirmed_at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "volunteers" ALTER COLUMN "conduct_agreed_at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "date_of_birth" date;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "gender" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "nationality" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "address" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "region" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "district" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "community" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "whatsapp" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "qualification" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "institution" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "course" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "completion_year" integer;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "professional_qualification" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "occupation" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "employer" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "years_experience" integer;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "previous_experience" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "expertise" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "service_areas" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "preferred_region" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "digital_skills" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "ref1_name" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "ref1_org" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "ref1_phone" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "ref1_email" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "ref2_name" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "ref2_org" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "ref2_phone" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "ref2_email" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "signature_name" text;