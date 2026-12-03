// Reference queries of Arche's publications defined since Matrix's decision M-18 (Matrix defines, applies and owns the pub_
// views; no migration of Arche creates one: src/server/db/pub-views-owned-by-matrix.test.ts). Matrix copies these queries into
// its publications (screen « Publications ») and applies them; a published column is never removed or renamed, a new one goes
// at the end, an incompatible change is a `…_v2` view. Tested against a migrated database by definitions.test.ts.

/**
 * arche.pub_taches — contract norma/contrats/taches-v1.md § 2 (Norma 2.4): Arche's open tasks and approvals (the items of
 * "My approvals" and the open actions of the CAPEX action plans) and those closed in the last 30 days, one row per recipient,
 * from the projection `published_tasks` (src/server/tasks/projection.ts) and from it only: the view reads no other table.
 * `personne_id` is the recipient's Clavis id copied into the projection (`person_oid`, from users.entra_object_id once they
 * signed in through Clavis — the view never reads users: Matrix declares entra_object_id sensitive and refuses a publication
 * that reads it); only the recipients known to Clavis are published, and `pour_le_compte_de` is the absent person's Clavis id
 * (`on_behalf_oid`) when the recipient stands in for them. No decision from another tool yet (phase 1: `decision_a_distance` is
 * false, decisions are taken in Arche through `lien`); nothing in Arche is sensitive in the sense of § 3. `site` is the Matrix
 * code of the CAPEX's site, `filiale` the subsidiary code, both copied into the projection.
 */
export const PUB_TACHES = `SELECT 'arche'::text              AS outil,
       t.task_id                  AS tache_id,
       t.nature                   AS nature,
       t.type                     AS type,
       t.type_label               AS type_libelle,
       t.type_label_en            AS type_libelle_en,
       t.object_ref               AS objet_ref,
       t.title                    AS titre,
       t.person_oid               AS personne_id,
       t.on_behalf_oid            AS pour_le_compte_de,
       t.state                    AS etat,
       t.result                   AS resultat,
       t.due_on                   AS echeance,
       t.priority                 AS priorite,
       t.actions                  AS actions,
       false                      AS decision_a_distance,
       false                      AS sensible,
       NULL::text                 AS projet,
       t.site_code                AS site,
       t.subsidiary_code          AS filiale,
       t.link                     AS lien,
       t.version                  AS version,
       t.created_at               AS cree_le,
       t.updated_at               AS maj_le
FROM arche.published_tasks t
WHERE t.person_oid IS NOT NULL`;

/** Every reference query, by view name (schema arche). */
export const PUBLICATIONS = { pub_taches: PUB_TACHES } as const;
