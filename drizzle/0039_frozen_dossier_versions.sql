-- Custom SQL migration file, put your code below! ---- A frozen dossier version never changes (delivery 3, src/domain/dossiers.ts): its content, its computed values, its
-- completeness, its SHA-256 and the record of its freezing are fixed by the database too, not only by the Server Functions.
-- Once a version has left the draft state, a row trigger refuses:
--   - any change of number, dossier, content, computed values, completeness, hash, freezing date and author, creator,
--     template version or creation date;
--   - its return to the draft state;
--   - a second Codex deposit: the Codex reference of its PDF (legal hold, CX-07) and who deposited it are written once;
--   - its deletion (also through the cascade of its dossier or CAPEX).
-- What the cycle still writes passes: the state (frozen → approved / rejected / superseded, approved → superseded),
-- updated_at, row_version (0021) and the first Codex deposit. A draft stays free. A statement trigger refuses TRUNCATE.
-- Being a trigger, it also binds a SECURITY DEFINER function (arche.pub_editer, M-19, which opens no dossier table anyway).
CREATE OR REPLACE FUNCTION "arche"."dossier_versions_frozen_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'dossier_versions: TRUNCATE refused'
      USING ERRCODE = 'restrict_violation', HINT = 'A frozen dossier version is kept.';
  END IF;
  IF OLD.state = 'draft' THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'dossier_versions: version % is frozen (%), its deletion is refused', OLD.id, OLD.state
      USING ERRCODE = 'restrict_violation', HINT = 'A frozen dossier version is kept.';
  END IF;
  IF NEW.state = 'draft'
    OR NEW.number IS DISTINCT FROM OLD.number
    OR NEW.dossier_id IS DISTINCT FROM OLD.dossier_id
    OR NEW.content IS DISTINCT FROM OLD.content
    OR NEW.computed IS DISTINCT FROM OLD.computed
    OR NEW.completeness_pct IS DISTINCT FROM OLD.completeness_pct
    OR NEW.content_hash IS DISTINCT FROM OLD.content_hash
    OR NEW.frozen_at IS DISTINCT FROM OLD.frozen_at
    OR NEW.frozen_by_name IS DISTINCT FROM OLD.frozen_by_name
    OR NEW.frozen_by_user_id IS DISTINCT FROM OLD.frozen_by_user_id
    OR NEW.created_by_name IS DISTINCT FROM OLD.created_by_name
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR NEW.template_version IS DISTINCT FROM OLD.template_version
  THEN
    RAISE EXCEPTION 'dossier_versions: version % is frozen (%), its content is immutable', OLD.id, OLD.state
      USING ERRCODE = 'restrict_violation', HINT = 'A change makes the next version of the dossier.';
  END IF;
  IF OLD.codex_document_id IS NOT NULL AND (
    NEW.codex_document_id IS DISTINCT FROM OLD.codex_document_id
    OR NEW.codex_deposited_at IS DISTINCT FROM OLD.codex_deposited_at
    OR NEW.codex_deposited_by_name IS DISTINCT FROM OLD.codex_deposited_by_name
  ) THEN
    RAISE EXCEPTION 'dossier_versions: version % is already deposited in Codex', OLD.id
      USING ERRCODE = 'restrict_violation', HINT = 'The PDF of a frozen version is deposited once (legal hold).';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "dossier_versions_frozen" BEFORE UPDATE OR DELETE ON "arche"."dossier_versions"
FOR EACH ROW EXECUTE FUNCTION "arche"."dossier_versions_frozen_guard"();
--> statement-breakpoint
CREATE TRIGGER "dossier_versions_no_truncate" BEFORE TRUNCATE ON "arche"."dossier_versions"
FOR EACH STATEMENT EXECUTE FUNCTION "arche"."dossier_versions_frozen_guard"();
