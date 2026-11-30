ALTER TABLE "arche"."sites" ADD COLUMN "matrix_code" text;--> statement-breakpoint
ALTER TABLE "arche"."sites" ADD CONSTRAINT "sites_matrix_code_uq" UNIQUE("matrix_code");--> statement-breakpoint
ALTER TABLE "arche"."sites" ADD CONSTRAINT "sites_matrix_code_shape" CHECK ("arche"."sites"."matrix_code" ~ '^[a-z][a-z0-9_]{1,31}$');