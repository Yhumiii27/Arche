# Demandes d’Arche à Matrix (socle du serveur PostgreSQL commun)

> **1er nov. 2026 — décisions M-17 et M-18 de Matrix appliquées** (`REQUESTS.md`, `CLAUDE.md`) : Matrix définit et applique les vues
> `pub_` (plus de vue dans les migrations d’Arche, plus de copie dans `partage/`) ; un besoin d’accès se déclare à Matrix comme un
> lien (lecteur, objet, nature `lecture` | `execution`, raison).

> 22 oct. 2026. Décision M-01 du dépôt Matrix : une base commune (`epc2i` à l’époque, `atrium` une fois
> le serveur renommé par Matrix), un schéma par outil, partage par vues `pub_`. Arche **n’écrit
> pas** dans le dépôt Matrix : ces demandes sont à transmettre au chat Matrix par le responsable produit (règle M-05 : une
> branche et une PR par outil). Relevé du dépôt `Yhumiii27/Matrix` au commit `403ff37`.
>
> **Arche tourne sur PostgreSQL uniquement** (décision du responsable produit du 22 oct. 2026), schéma `arche`, rôle
> `arche_app` (N-1) — sur le serveur commun comme sur un poste de développement (`npm run db:local` y crée la même
> disposition). Ses tables sont déclarées dans le schéma (`arche.table(…)`, disposition de Codex) : ses migrations nomment
> `"arche".` elles-mêmes, sans `CREATE SCHEMA` ni réécriture de `"public".`. Verrous : `hashtext('arche.migrations')`
> (session, migration) et `hashtext('arche.ecritures')` (transaction, écritures). Journal : `arche.__drizzle_migrations`.

> **État côté Matrix (22 oct. 2026, PR Yhumiii27/Matrix#10)** :
> - **faites** : M-1, M-2, M-3, M-4 (`partage/70-arche.sql` : `pub_journal`, `pub_capex`), M-5, M-6, M-7, M-8 ;
> - **M-3, écart** : `users.entra_object_id` et `signatures.ip_hash` sont sensibles ; `users.email` **ne l’est pas** :
>   `pub_capex` publie `sponsor_email` et `chef_projet_email`, et le contrôle du partage refuse une vue `pub_` qui lit une
>   colonne sensible (aucun autre outil ne protège l’adresse professionnelle). Si l’adresse doit être protégée, retirer
>   ces deux colonnes de `pub_capex` passe par une `pub_capex_v2` ;
> - **M-9 tranchée** : décision **D21** de Matrix, « A · Matrix fait foi » ; Matrix publie `matrix.pub_zones`,
>   `pub_filiales` et `pub_sites` (colonne `filiale_code`). Les tables `zones`, `subsidiaries`, `sites` d’Arche deviennent
>   des **miroirs** de ces vues (plus de saisie dans Arche) : à faire dans une prochaine livraison d’Arche ;
> - **D22** : `arche.pub_rex` (REX des CAPEX, à créer) est déjà accordée à `matrix_app` ;
> - **P-01** : le serveur reste en PostgreSQL 16.

Aujourd’hui chaque outil est écrit en dur dans les scripts de Matrix ; ajouter Arche touche les fichiers suivants.

## M-1 · Rôle `arche_app` (`init/01-base-et-roles.sql`)

- `\getenv mdp_arche_app ARCHE_APP_PASSWORD` et les mêmes contrôles que pour les autres mots de passe (vide : arrêt ; moins
  de 16 caractères : avertissement) ; génération : `openssl rand -base64 30 | tr -d '/+=' | cut -c1-32`.
- `arche_app` dans la liste des rôles créés, puis `ALTER ROLE arche_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
  NOREPLICATION NOBYPASSRLS INHERIT PASSWORD …` (SCRAM).
- `GRANT arche_app TO matrix_admin WITH INHERIT FALSE, SET TRUE;`, `GRANT CONNECT ON DATABASE <base> TO arche_app;`
- `COMMENT ON ROLE arche_app IS 'Connexion d''Arche (CAPEX des filiales) : propriétaire du schéma arche ; ailleurs, seulement SELECT sur les vues pub_ accordées.';`
- `COMMENT ON DATABASE <base>` : ajouter `arche` à la liste des schémas.

## M-2 · Schéma `arche` (`init/02-schemas.sql`)

```sql
CREATE SCHEMA IF NOT EXISTS arche AUTHORIZATION arche_app;
ALTER SCHEMA arche OWNER TO arche_app;
REVOKE ALL ON SCHEMA arche FROM PUBLIC;
COMMENT ON SCHEMA arche IS 'Arche (CAPEX des filiales, DIG-PRODI) : tables, vues pub_ et journal des migrations (__drizzle_migrations). Propriétaire arche_app.';
ALTER ROLE arche_app IN DATABASE <base> SET search_path TO arche;
ALTER ROLE arche_app IN DATABASE <base> SET idle_in_transaction_session_timeout TO '5min';
```

## M-3 · Droits de base (`init/03-droits.sql`)

Ajouter `arche` / `arche_app` partout où les quatre outils sont énumérés : `GRANT USAGE ON SCHEMA arche TO matrix_lecture,
matrix_admin` ; `ALTER DEFAULT PRIVILEGES FOR ROLE arche_app IN SCHEMA arche …` (SELECT à `matrix_lecture`, tout à
`matrix_admin`, `REVOKE EXECUTE ON ROUTINES FROM PUBLIC`) ; les contraintes `colonnes_sensibles_schema_ck`,
`partage_lecteurs_vue_check` (`^(keystone|codex|cursus|vigie|matrix|arche)\.pub_…`) et `partage_lecteurs_lecteur_check` ;
les listes `nspname IN (…)` et `VALUES ('keystone_app','keystone') …` de `droits_ddl`, `appliquer_droits()` et
`droits.verifier()`.

Colonnes sensibles d’Arche (à ne pas montrer à `matrix_lecture`) : `arche.users.email`, `arche.users.entra_object_id`,
`arche.signatures.ip_hash` (livraison 3).

## M-4 · Partage (`partage/70-arche.sql`, nouveau, exécuté en `arche_app`)

Copie qualifiée des vues créées par les migrations d’Arche : `arche.pub_journal` (existe : `drizzle/0002_share_journal.sql`),
puis `arche.pub_capex`, `arche.pub_besoins_machines`, `arche.pub_rampup` (définitions : [`CONTRATS.md`](CONTRATS.md) §3 ; le fichier sera fourni avec la
livraison qui crée chaque vue). Le rejouer ne change rien. Numéro 70 : premier emplacement libre après `60-vigie-ecr-eco.sql`.

## M-5 · Droits des lecteurs (`partage/90-droits.sql`)

Ajouter `arche_app` au tableau de contrôle des rôles, puis à la liste (vue, lecteurs) :

| Vue | Lecteurs à ajouter |
|---|---|
| `keystone.pub_projets`, `keystone.pub_livrables`, `keystone.pub_parc_machines` | `arche_app` |
| `keystone.pub_catalogue_machines`, `pub_reponses_besoins`, `pub_jalons_projets`, `pub_avancement_projets`, `pub_avenants`, `pub_reserves`, `pub_pack_ingenierie` (à mesure que Keystone les publie) | `arche_app` |
| `codex.pub_documents`, `codex.pub_revisions_document`, `codex.pub_validations`, `codex.pub_types_document` | `arche_app` |
| `matrix.pub_pays`, `matrix.pub_sites`, `matrix.pub_organigramme` | `arche_app` |
| `arche.pub_capex`, `arche.pub_besoins_machines`, `arche.pub_rampup` (nouvelles) | `keystone_app`, `matrix_app` (et `codex_app` pour `pub_capex` si CX-01 retient un CAPEX comme contexte Codex) |
| `arche.pub_journal` (nouvelle) | `matrix_app` |

`droits.verifier()` doit rester sans ligne de gravité `erreur`.

## M-6 · Journal unifié (`partage/95-matrix-journal-unifie.sql`)

Ajouter `'arche'` au tableau `FOREACH v_outil IN ARRAY ARRAY['keystone','codex','cursus','vigie']`. `arche.pub_journal`
respecte le contrat exact (ordre et types) : `ref_source text, nature text, quand timestamptz, qui text, qui_ref text,
qui_role text, action text, objet text, detail text, projet text, qui_matricule text`.

## M-7 · Sauvegardes et vérifications

- `sauvegarde/sauvegarder.sh` : ajouter `arche` à la boucle des schémas.
- `verifier-droits.sql` : cas d’essai d’`arche_app` (aucun droit sur les tables d’un autre outil, lecture des seules vues
  accordées).

## M-8 · Déclaration des tables (application Matrix)

`serveur.mjs` : ajouter `'arche'` à `APPS` (aujourd’hui `['keystone','codex','cursus','vigie']` : une déclaration
`app: 'arche'` est refusée « outil inconnu »). Arche déclarera ses tables (`POST {MATRIX_URL}/api/declarations`, format
`matrix.schema/1`, comme Keystone) avec la livraison qui ajoute le connecteur Matrix.

## M-9 · Filiales dans le référentiel d’organisation (à décider, N-22)

`matrix.organigramme` ne connaît que les niveaux `departement | service | equipe` d’une seule société, et `matrix.sites`
(D14) ne porte pas de filiale. Arche a besoin des **filiales** (code à 3 lettres, pays, zone, devise) et de leurs **sites**.
Proposition : Matrix ajoute un niveau « société » (ou une table `matrix.societes`) et rattache chaque site à sa société ;
Arche lit alors `matrix.pub_sites` / `pub_organigramme` au lieu de tenir ses propres tables `zones`, `subsidiaries`, `sites`
(gardées en attendant, alimentées par l’administrateur d’Arche).

## M-13 · Partager `arche.pub_rampup` et `arche.pub_rex`, réunir le REX (D22)

**Déposée le 23 oct. 2026** dans le `REQUESTS.md` de Matrix (validée par Guillaume, Yhumiii27/Matrix#21), entrée OUVERTE.
(1) Déclarer dans `partage/70-arche.sql` les deux vues de la livraison 6 : `arche.pub_rampup` (lecteurs `keystone_app`,
`matrix_app`) et `arche.pub_rex_v2` (lecteur `matrix_app`) ; (2) accorder `arche.pub_rampup` et `arche.pub_rex_v2` dans
`90-droits.sql` ; (3) réunir `arche.pub_rex_v2` et `keystone.pub_rex` dans la vue commune de Matrix. Mise à jour du 23 oct.
2026 : Arche a adopté le contrat commun du REX demandé par Matrix (15 colonnes, `phase` en fin de vue) dans `pub_rex_v2`
(voir [`CONTRATS.md`](CONTRATS.md) §3) ; `arche.pub_rex` (v1) reste en place mais n'est plus à lire. Sans ces droits, les vues
existent mais ne sont pas lues ; Arche n'est pas bloqué.

## M-14 · Rôle de lecture pour Power BI (AR-042, 29 oct. 2026)

Déposée le 31 oct. 2026 dans le `REQUESTS.md` de Matrix (validée par le responsable produit). Créer un rôle `bi_reader` (connexion, mot de passe dans
le coffre de la DSI) qui lit **seulement** les vues `pub_` des outils (Arche : `pub_capex`, `pub_besoins_machines`,
`pub_rampup`, `pub_rex_v2`, `pub_journal`), sans accès aux tables ; Power BI s'y connecte avec son connecteur PostgreSQL.
Sans ce rôle, Power BI lit l'API métier d'Arche (`docs/API.md` §7).

## M-15 · Publication `vigie.pub_etudes_securite` et lecture par Arche (AR-033, 1er nov. 2026)

**Déposée le 1er nov. 2026** dans le `REQUESTS.md` de Matrix (validée par le responsable produit ; Yhumiii27/Matrix#52). Selon
la décision M-18 de Matrix (Matrix définit les vues `pub_` et applique les liens), elle demande : définir la publication
`vigie.pub_etudes_securite` sur les tables de Vigie (contrat `CONTRATS.md` §2.5) une fois les études tenues dans Vigie
(VG-01 à VG-05), et autoriser le lien `arche_app` → `vigie.pub_etudes_securite` (lecture). Sans elle, Arche reste en
déclaratif (N-13) pour les jalons HS.

## M-16 · Renommer les colonnes d’Arche qui portent l’ancien nom de la suite (Atrium, 27 nov. 2026) — **sans objet : fait par Arche**

La suite s’appelle Atrium (propriétaire, 27 nov. 2026). Le lot « noms stockés » (propriétaire, 27 nov. 2026 : « oui lance le
lot Arche ») renomme dans la migration générée `0037_atrium_stored_names` :

- les colonnes `arche.capex_lots.epc2i` → `from_keystone` et `arche.capex_snapshots.epc2i_pack_pct` → `keystone_pack_pct`
  (`RENAME COLUMN`, valeurs gardées). **Aucune vue `pub_` ne les lit** (vérifié le 27 nov. 2026 dans
  `data/publications-depot.json` de Matrix et dans les migrations d’Arche ; `arche.pub_editer` ne les ouvre pas) : la
  migration ne touche aucune publication et Matrix n’a rien à faire évoluer avant. Le catalogue de Matrix
  (`data/catalogue.json`) les décrit encore sous l’ancien nom : il suit à la déclaration suivante d’Arche (contrat
  `matrix.schema/1`) ou au prochain `npm run collecter` de Matrix ;
- la clé de rôle `epc2i_pmo` → `engineering_pmo` (valeurs de `role_assignments`, `users.granted_roles`, `capex_members`,
  `circuit_steps`, des circuits du concepteur et des matrices de délégation ; contraintes de domaine recréées). Clavis
  publie la nouvelle clé dans `clavis.pub_acces` (migration de Clavis) ; Arche lit encore l’ancienne pendant la transition
  (`LEGACY_ROLE_KEYS`), donc l’ordre de déploiement d’Arche et de Clavis est libre ;
- le code de critère `g2_epc2i_offers` → `g2_keystone_offers` (résultats de jalons, demandes de signature en cours) ;
- l’API garde `/api/v1/` telle qu’elle est publiée (champ `epc2i`, erreur `epc2i_lot`, dépréciée) et ajoute `/api/v2/`
  (`fromKeystone`, `keystone_lot` ; `docs/API.md` § 8).

Restent sous l’ancien nom, par règle : les migrations déjà appliquées (`0004_cycle`, `0012_governance`, `0035`, `0036`,
le commentaire de `pub_besoins_machines` dans `0009_share_needs`, désormais propriété de Matrix depuis M-18) et les lignes
déjà écrites des journaux en ajout seul (`audit_entries`, `signatures`), des versions de dossier figées et de la file des
webhooks envoyés.

## M-21 · Publication `arche.pub_taches` et lecture par `matrix_app` (contrat taches-v1, 3 déc. 2026) — **brouillon, non envoyé**

À déposer dans le `REQUESTS.md` de Matrix après le « validé » du responsable produit. Décision du propriétaire du 27 nov. 2026
(TA-1 à TA-16, Norma 2.4, `norma/contrats/taches-v1.md`) : chaque outil publie ses tâches et approbations ouvertes, Matrix les
réunit dans `matrix.pub_taches`. Demande :

1. **Publication** : définir et appliquer la vue `arche.pub_taches` d'après la requête de référence `PUB_TACHES` de
   `src/server/publications/definitions.ts` d'Arche (24 colonnes du contrat, dans son ordre ; elle ne lit que `arche.published_tasks`,
   migrations `0040_published_tasks` et `0041_published_tasks_clavis_oid` : l'identifiant Clavis, le site et la filiale y sont
   recopiés, la vue ne lit plus `arche.users.entra_object_id`, colonne sensible de `droits.colonnes_sensibles`) ;
2. **Lien** : lecteur `matrix_app`, objet `arche.pub_taches`, nature `lecture`, raison « réunion `matrix.pub_taches` des tâches et
   approbations de la suite (contrat taches-v1) » ;
3. l'ajouter à la réunion `matrix.pub_taches` (vue préparée `infra/postgres/partage/97-matrix-taches.sql`) ;
4. pour « Mes tâches » / « Mes approbations » d'Arche (phase 1, plus tard) : lien `arche_app` → `matrix.pub_taches` (lecture).

Sans elle, les tâches d'Arche restent visibles dans Arche seulement (« Mes approbations », « Mes actions ») et la réunion de
Matrix affiche Arche « absente ». Rien ne change dans Arche : la projection est tenue dès la migration 0040.

## M-20 · Sites des filiales fictives dans le référentiel de démonstration (30 nov. 2026)

**Envoyée le 30 nov. 2026** (« validé » du responsable produit du même jour) : entrée OUVERTE du `REQUESTS.md` de Matrix,
https://github.com/Yhumiii27/Matrix/pull/113. La bêta d’Arche ne tient que des données
fictives (D-1 à D-8, `DECISIONS.md` §6). Ses sites portent désormais un code au format de Matrix (`arche.sites.matrix_code`,
`^[a-z][a-z0-9_]{1,31}$`) : `smc` existe déjà dans le référentiel de démonstration de Matrix (filiale SMC) ; `kenitra` (filiale
APM, MA), `thies` et `kaolack` (filiale SAI, SN) n’y sont pas. Demande : ajouter ces trois sites et les filiales APM et SAI
(pays, zone, devise) au référentiel **de démonstration** de Matrix, pour que le futur miroir de `matrix.pub_sites` (D21)
retrouve les sites d’Arche par leur code. Sans cela, ces trois sites restent tenus par l’administrateur d’Arche.

