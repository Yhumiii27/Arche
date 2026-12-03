CREATE TABLE "arche"."published_tasks" (
	"task_id" text NOT NULL,
	"user_id" uuid NOT NULL,
	"on_behalf_of_user_id" uuid,
	"capex_id" uuid NOT NULL,
	"nature" text NOT NULL,
	"type" text NOT NULL,
	"type_label" text NOT NULL,
	"type_label_en" text NOT NULL,
	"object_ref" text NOT NULL,
	"title" text NOT NULL,
	"state" text NOT NULL,
	"result" text,
	"due_on" date,
	"priority" text DEFAULT 'normale' NOT NULL,
	"actions" text[] NOT NULL,
	"link" text NOT NULL,
	"version" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "published_tasks_pk" PRIMARY KEY("task_id","user_id"),
	CONSTRAINT "published_tasks_task_id_shape" CHECK ("arche"."published_tasks"."task_id" ~ '^(step|budget|typology|change|post_audit|action):[A-Za-z0-9:-]+$'),
	CONSTRAINT "published_tasks_nature_domain" CHECK ("arche"."published_tasks"."nature" in ('tache', 'approbation')),
	CONSTRAINT "published_tasks_type_domain" CHECK ("arche"."published_tasks"."type" in ('step', 'budget', 'typology', 'change', 'post_audit', 'action')),
	CONSTRAINT "published_tasks_state_domain" CHECK ("arche"."published_tasks"."state" in ('a_faire', 'en_cours', 'en_attente', 'faite', 'annulee')),
	CONSTRAINT "published_tasks_result_domain" CHECK ("arche"."published_tasks"."result" in ('approuvee', 'refusee')),
	CONSTRAINT "published_tasks_priority_domain" CHECK ("arche"."published_tasks"."priority" in ('normale', 'haute')),
	CONSTRAINT "published_tasks_type_label_filled" CHECK (length(btrim("arche"."published_tasks"."type_label")) > 0),
	CONSTRAINT "published_tasks_type_label_en_filled" CHECK (length(btrim("arche"."published_tasks"."type_label_en")) > 0),
	CONSTRAINT "published_tasks_object_ref_filled" CHECK (length(btrim("arche"."published_tasks"."object_ref")) > 0),
	CONSTRAINT "published_tasks_title_filled" CHECK (length(btrim("arche"."published_tasks"."title")) > 0),
	CONSTRAINT "published_tasks_version_filled" CHECK (length(btrim("arche"."published_tasks"."version")) > 0),
	CONSTRAINT "published_tasks_title_length" CHECK (length("arche"."published_tasks"."title") <= 200),
	CONSTRAINT "published_tasks_result_decided" CHECK ("arche"."published_tasks"."result" is null or ("arche"."published_tasks"."nature" = 'approbation' and "arche"."published_tasks"."state" = 'faite')),
	CONSTRAINT "published_tasks_actions_known" CHECK ("arche"."published_tasks"."actions" <@ array['ouvrir', 'commenter', 'approuver', 'refuser', 'demarrer', 'suspendre', 'reprendre', 'terminer']::text[]),
	CONSTRAINT "published_tasks_link_absolute" CHECK ("arche"."published_tasks"."link" ~ '^https?://'),
	CONSTRAINT "published_tasks_dated" CHECK ("arche"."published_tasks"."updated_at" >= "arche"."published_tasks"."created_at")
);
--> statement-breakpoint
ALTER TABLE "arche"."published_tasks" ADD CONSTRAINT "published_tasks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "arche"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "arche"."published_tasks" ADD CONSTRAINT "published_tasks_on_behalf_of_user_id_users_id_fk" FOREIGN KEY ("on_behalf_of_user_id") REFERENCES "arche"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "arche"."published_tasks" ADD CONSTRAINT "published_tasks_capex_id_capex_id_fk" FOREIGN KEY ("capex_id") REFERENCES "arche"."capex"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "published_tasks_user_idx" ON "arche"."published_tasks" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "published_tasks_capex_idx" ON "arche"."published_tasks" USING btree ("capex_id");