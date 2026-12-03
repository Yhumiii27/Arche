ALTER TABLE "arche"."published_tasks" ADD COLUMN "person_oid" uuid;--> statement-breakpoint
ALTER TABLE "arche"."published_tasks" ADD COLUMN "on_behalf_oid" uuid;--> statement-breakpoint
ALTER TABLE "arche"."published_tasks" ADD COLUMN "site_code" text;--> statement-breakpoint
ALTER TABLE "arche"."published_tasks" ADD COLUMN "subsidiary_code" text;--> statement-breakpoint
ALTER TABLE "arche"."published_tasks" ADD CONSTRAINT "published_tasks_on_behalf_oid_with_user" CHECK ("arche"."published_tasks"."on_behalf_oid" is null or "arche"."published_tasks"."on_behalf_of_user_id" is not null);--> statement-breakpoint
ALTER TABLE "arche"."published_tasks" ADD CONSTRAINT "published_tasks_site_code_shape" CHECK ("arche"."published_tasks"."site_code" ~ '^[a-z][a-z0-9_]{1,31}$');--> statement-breakpoint
ALTER TABLE "arche"."published_tasks" ADD CONSTRAINT "published_tasks_subsidiary_code_shape" CHECK ("arche"."published_tasks"."subsidiary_code" ~ '^[A-Z]{3}$');--> statement-breakpoint
-- Hand-written: fills the copies for the rows already projected, so that arche.pub_taches (which reads published_tasks only)
-- is complete at once instead of waiting for the next rewrite of the projection (job tasks-projection, every 15 minutes).
UPDATE "arche"."published_tasks" t SET
  "person_oid" = CASE WHEN u."entra_object_id" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN lower(u."entra_object_id")::uuid END,
  "on_behalf_oid" = CASE WHEN b."entra_object_id" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN lower(b."entra_object_id")::uuid END,
  "site_code" = s."matrix_code",
  "subsidiary_code" = c."subsidiary_code"
FROM "arche"."users" u, "arche"."capex" c
LEFT JOIN "arche"."sites" s ON s."id" = c."site_id",
"arche"."published_tasks" p
LEFT JOIN "arche"."users" b ON b."id" = p."on_behalf_of_user_id"
WHERE u."id" = t."user_id" AND c."id" = t."capex_id" AND p."task_id" = t."task_id" AND p."user_id" = t."user_id";
