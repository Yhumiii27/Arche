# Arche — instructions for Claude sessions

@norma/REGLES.md

The line above imports the common rules of the Atrium suite (Norma, versioned copy in `norma/`, checked by `npm run
norma:check`): they are changed in `Yhumiii27/Norma`, never in this copy. The rules below are Arche's own.

Arche is the group's application for steering subsidiaries' CAPEX with the **DIG-PRODI v4.0** method (level N1).
Keystone (`Yhumiii27/Keystone`, read-only for Arche) owns the machine catalogue, the answers to machine needs and the
engineering projects. Other group apps: Codex (documents), Vigie (QHSE), Cursus (HR), Matrix (shared PostgreSQL server). Their repositories can be
added read-only to a session (never modified); requests to them go in `docs/DEMANDES-<APP>.md`.

## Where the project stands

- **Delivery 0 (framing) is done** (`docs/spec/00`–`08`, `docs/DECISIONS.md`, `docs/CONTRATS.md`, `docs/DEMANDES-*.md`,
  `docs/PLAN.md`, `docs/SOCLE.md`). The owner started delivery 1 with the default answers of `DECISIONS.md`.
- **Delivery 1 (platform) and 1b (operations, administration) are done** (`docs/DELIVERY-1.md`, `docs/DELIVERY-1b.md`).
- **Delivery 2 (CAPEX and the DIG-PRODI cycle) is done** (`docs/DELIVERY-2.md`): pure model and engine
  `src/domain/lifecycle.ts` (criteria without data are "not evaluated yet" until their delivery), budget and typology
  `src/domain/budget.ts`, CAPEX rules and write rights `src/domain/capex.ts` (`canDo`), Server Functions
  `src/features/capex/actions.ts` (each re-reads the CAPEX through the visibility filter inside its transaction), reads
  `src/server/dal/cycle.ts`, view `pub_capex`.
- **Delivery 3 (living dossiers, circuits, MoC) is done** (`docs/DELIVERY-3.md`): dossiers `src/domain/dossiers.ts` (frozen
  version = immutable, also in the database: trigger of migration 0039, SHA-256 of the canonical content), circuits `src/domain/circuits.ts` (gate decisions only through the
  deciding step; `src/server/cycle/gate-decision.ts`), signatures append-only (trigger), delegation `src/domain/delegation.ts`,
  BP `src/domain/bp.ts`, "My approvals" `src/server/dal/approvals.ts`, Codex connector `src/server/integrations/codex/`
  (simulated catalogue in the demo data set); deposit in Codex `src/server/integrations/codex/deposit.ts` (CX-03,
  `POST /api/documents`: a file from a section, the PDF of a frozen version; called before the write transaction,
  `capexBeforeCall`; Arche keeps the identifier only). AR-026 (owner, 1 Nov 2026): sub-types of existing Codex types
  (`CAPEX_SUBTYPES`, `DOSSIER_CODEX`), the CAPEX attachment and the legal hold of a frozen version sent once `CODEX_CAPEX=on`.
- **Delivery 4 (machine needs, Keystone connector) is done** (`docs/DELIVERY-4.md`): needs `src/domain/needs.ts`,
  `src/features/needs/`, view `pub_besoins_machines`; Keystone connector `src/server/integrations/keystone/` — the mirror
  (`keystone_mirror`, written only by `mirror.ts`), modes `ARCHE_KEYSTONE` off / simulation / views (a missing view is
  simulated on the demo data set only; the simulation serves Keystone's own demo rows for the needs it knows,
  `keystone-demo.ts`), job `keystone-sync`; G2 Go orders the needs covered by a valid firm offer. The CI runs
  the Coolify kit end to end (`docs/EXPLOITATION.md` §4).
- **Delivery 4b (interface) is done** (`docs/DELIVERY-4b.md`, mockups validated by the owner): sidebar sections grouped by
  theme (`group` in `src/config/screens.ts`), CAPEX section always visible with the CAPEX switcher, ⌘K page search; `Folded`
  is a button opening a side panel (closed on success); main actions in the page header; CAPEX map `/map` (Keystone's map,
  origin `6645cb6`) and the zone selector (`arche-zone`).
- **Delivery 5 (dashboards and governance) is done** (`docs/DELIVERY-5.md`), to be validated by the owner on the demo data
  set. Lot 5a: safety milestones declared by the group HSE (`src/domain/safety.ts`, right `safety`; the PSSR discharge is the
  G3 circuit's quitus step), permits (`src/domain/permits.ts`), engineering pack (`src/domain/pack.ts`, seed list until the
  owner's C-9 list), monthly actuals and CSV import, S-curve, SPI / CPI / EAC, uncertainty gap (`src/domain/execution.ts`,
  `src/server/dal/execution.ts`); the L5 gate criteria are evaluated in `deliveryFacts`. Lot 5b: reviews and audits
  (`src/domain/governance.ts`, right `audit`), rule-based alerts (`src/domain/alerts.ts`), dashboards (`capexDashboard`,
  `portfolioDashboard`, `copilAgenda` in `src/server/dal/governance.ts`), Copil report `/print/capex/[code]/report`, job
  `weekly-snapshot`.
- **Delivery 6 (start-up, ramp-up, transfer) is done** (`docs/DELIVERY-6.md`): start of commissioning after the PSSR,
  production lines and daily ramp-up (`src/domain/rampup.ts`, right `rampup`: project lead or the CAPEX's operations expert;
  line results stored on `production_lines` by `recomputeLines`, read by `pub_rampup`), accounting closure (`src/domain/closure.ts`,
  right `closure`), lessons learned and library `/rex` (right `rex`, published by the lead or sponsor, view `pub_rex_v2`: the common REX contract of Matrix; `pub_rex` v1 kept), G3
  criteria in `startupFacts`. Every screen of the registry is built.
- **The pilot has started** (`docs/PILOTE.md` procedure and prerequisites; `docs/DELIVERY-PILOTE.md` the development lot):
  takeover of a CAPEX in progress by its sponsor (N-20, `src/domain/takeover.ts`, `takeoverCapexAction`; gates
  `taken_over`, no circuit), DIG-PRODI objectives `/kpi` (C-10, `src/domain/kpi.ts`, `src/server/dal/kpi.ts`; reference of
  the existing process `kpi_baselines`, entered by the group industrial director), role guides `docs/guide/`, feedback log
  `docs/RETOURS-PILOTE.md` (record each user feedback there). Next: the owner's prerequisites (hosting C-13, Entra, D-1 to
  D-4, survey of the existing process), then corrections from the feedback; L7 after the pilot.
- **Pilot feedback (owner, 24 Oct 2026; `docs/RETOURS-PILOTE.md`)**: guided opening `/open` (`src/domain/guided.ts`,
  `openGuidedAction`, `src/features/capex/guided-form.tsx`; writes in one transaction through `src/server/capex/cycle-writes.ts`),
  sidebar sections Group portfolio / Subsidiary portfolio (subsidiary selector, cookie `arche-subsidiary`, `subsidiaryChoice`)
  / Steering (the selected CAPEX), FR / EN toggle in the page header, richer demo data, `npm run db:reset-demo`; CAPEX action
  plan (`capex_actions`, `src/domain/actions.ts`, right `actions`; "New action" added to every CAPEX page header by
  `PageHeader`, page `/capex/[code]/actions`, "My actions" on Home). WBS and Gantt: `wbs_tasks`, `src/domain/schedule.ts`,
  `src/server/dal/schedule.ts`, right `schedule`, page `/capex/[code]/schedule`, `src/components/charts/capex-gantt.tsx`
  (Keystone's Gantt look, origin `5b425d5`); a Keystone project and, at subsidiary and group level, each CAPEX are one
  summary bar. Page actions (owner, 25 Oct 2026): every page passes the actions its viewer may take to `PageHeader`
  (`primary`, `actions`: client elements only, so that they can be counted); beyond 3 they go in the "Actions" list
  (`HeaderActions` of `@norma/charte/ds`, main action rightmost; `Folded`, `ActionButton`, `ActionLink` read `useHeaderMenu`
  and render as menu rows there).
- **Delivery 7 has started** (owner, 29 Oct 2026: the 14 points of the market gap analysis, AR-039 to AR-052, all retained;
  `docs/DECISIONS.md` §5 holds the default choice of each). Lot 7a: optimistic lock (`row_version` + trigger on capex,
  budget_versions, dossier_versions, circuit_steps; `src/domain/concurrency.ts`: a form sends `rowVersion`, a dossier section
  its shown text `base`), portfolio views in a fixed number of queries (`capexDashboards`, `versionsOfMany`,
  `projectsOfMany`, `schedulesOf`; load test `src/server/dal/portfolio-load.test.ts`); exports (AR-042: `src/lib/export/` CSV,
  XLSX and a PDF writer without dependency, tables `src/server/export/datasets.ts` served by `/export/[dataset]`, header links
  `exportLinks`, printable documents `src/features/print/documents.ts` shown as HTML or PDF); business API and webhooks (AR-048,
  `docs/API.md`: `/api/v2/` (and `/api/v1/`, deprecated) by API client key, signed writes, outbox `webhook_deliveries` sent by the job `webhooks`, page
  `/admin/api`). Lot 7b: currencies (AR-039: `exchange_rates`, `src/domain/currency.ts`, `converterFor`; amounts typed in the
  subsidiary's currency, consolidated in k€), envelopes (AR-040: `envelopes`, `envelope_movements`, `src/domain/envelopes.ts`,
  page `/envelopes`, G2 criterion `g2_envelope`, alert `envelope_over`), phased cash-flow (AR-045: `lot_forecasts`,
  `src/domain/cashflow.ts`, `phasedCapex`), depreciation (AR-050: `asset_classes`, `fixed_asset_transfers`,
  `src/domain/depreciation.ts`; export `fixed-assets`). Lot 7c: prioritisation (AR-044: `scoring_weights`, `capex_scores`,
  `src/domain/scoring.ts`, a score only from 80 % of the weight scored; `prioritiesOf` in `src/server/dal/priority.ts`; ranking on the
  Group portfolio, scores on the Governance page) and scenarios (AR-043: `portfolio_scenarios`, `scenario_items`,
  `src/domain/scenarios.ts`, page `/scenarios`, retained scenario on `/copil`; actions `src/features/portfolio/actions.ts`). Lot 7d:
  circuit notifications (AR-041: `src/domain/notify.ts` `noticesOf`, outbox `email_outbox` filled by `planNotices` and sent by
  `deliverEmails` in the job `notifications`, `ARCHE_MAIL_TRANSPORT` none | file; absences `absences`, a delegate acts "on behalf
  of" through `standInsOf` / `standInFor` and reads the CAPEX of the step, `src/server/dal/absences.ts`) and the no-code designer
  (AR-052: `designs`, `src/domain/designer.ts`, page `/admin/designer`; `circuitFor` and `currentSections` / `sectionsFor` in
  `src/server/dal/designs.ts`, `dossier_versions.template_version`; never read `SECTIONS` or `circuitTemplate` directly for a
  CAPEX). Lot 7e: ideas backlog (AR-051: `ideas`, `src/domain/ideas.ts`, page `/ideas`, `/open?idea=` converts a retained idea),
  benefits and post-audits (AR-046: `benefit_actuals`, `post_audits`, `src/domain/benefits.ts`, page `/capex/[code]/benefits`,
  rights `benefits` / `post_audit` also on a closed CAPEX) and the Sage connector (AR-047: `capex_lots.sage_code`, `sage_imports`,
  `sage_lines`, `sage_rejects`, `src/domain/sage.ts`, `src/server/integrations/sage/`, page `/sage`, job `sage-import` on
  `ARCHE_SAGE_DIR`). Delivery 7's 14 points are delivered.
- **AR-037 has started** (owner, 31 Oct 2026; `docs/DECISIONS.md` §5): decision aid by rules, no AI (C-13) — forecast and
  drift (`src/domain/forecast.ts`, alerts `cost_drift` / `schedule_drift`), reference class of the CAPEX already built and the
  gate brief (`src/server/dal/decision-aid.ts`, `src/features/decision/aid.tsx`); advanced signature of the G2 / AFE
  (`ARCHE_SIGNATURE_PROVIDER` none | simulation | yousign, `src/domain/signature.ts`, `signature_requests`,
  `src/server/cycle/step.ts` shared by every step action, `src/server/signature/advanced.ts`, Yousign client
  `src/server/integrations/signature/yousign.ts`, routes `/signature/[id]/…`, job `signature-status`). Left: the group's
  Yousign key, and AI once a compliant provider is validated (C-13).
- **AR-033 has started** (owner, 1 Nov 2026): process safety studies are held in Vigie; Arche reads
  `vigie.pub_etudes_securite` (contract `docs/CONTRATS.md` §2.5, `src/domain/process-safety.ts`) through the Vigie connector
  (`src/server/integrations/vigie/sync.ts`, mirror `vigie_studies`, `ARCHE_VIGIE` off | simulation | views, job `vigie-sync`):
  a milestone with studies takes its status from Vigie (`hs_statuses.source = vigie`), alert `safety_recommendations_late`.
  Left: Vigie publishes the view (VG-01 to VG-05) and Matrix grants `arche_app` its reading.
- **One database, rights from Clavis (owner, 23–24 Nov 2026)**: signed in through Clavis (`ENTRA_ISSUER` = Clavis), with
  `ARCHE_ACCESS_FROM_CLAVIS=on` the roles Clavis grants are read in `clavis.pub_acces` (shared server, granted by Matrix) at
  sign-in and on every request (`src/server/integrations/clavis/access.ts`, `grantedRolesFromClavisAccess`), never in the
  token; a group role applies at once, a scoped one through an Arche assignment (`effectiveAssignments`); a failed read refuses.
- **Norma adopted (1.0.0 on 24 Nov 2026, copy now 3.4.1)**: `norma.config.json` (`arche`), copy `norma/` checked by `npm run norma:check` (CI),
  Next.js 16.4.6; the Nocturne sheet is `norma/charte/nocturne.css` (alias `@norma/*`, dark and light themes), then
  `touch.css` and `coque.css`. Colours come from the variables only.
- **One-level bar (Norma 3.4.1, `norma/charte/COQUE.md` § 2 quater; owner, 16 Dec 2026)**: fixed bar, common block then one icon per section (`RailSections` / `RailSection`: Group, Subsidiary — subsidiary selector in `before` —, CAPEX — one entry opening the current CAPEX —, Administration), the person alone in the footer, `railProblem` tested per profile (`nav-model.test.ts`, 10 rows for the admin); a CAPEX page shows its 17 pages as `ObjectTabs` (`capexTabs`) and the CAPEX switcher (`capex-switcher.tsx`) right of its title, both added by `PageHeader`.
- **Glass sidebar (Norma 3.3, `norma/charte/COQUE.md` § 2 ter; owner, 15 Dec 2026)**: > 1024 px the sidebar is a floating glass panel, a
  rail of icons by default, expanded over the page when the mouse stops on it, folded when it leaves; a direct click on an icon
  opens the page; the person's choice (pin button) is in the suite's cookie `atrium-nav`, read by `src/app/(app)/layout.tsx`
  (`navPrefFromCookies`, passed to `AppShell`). The subsidiary and CAPEX switchers shrink to their icon in the rail
  (`sidebar.module.css`); the French of the shell is Norma's `COQUE_FR` (`src/i18n/fr/index.ts`).
- **Common shell (Norma 2.0, `norma/charte/COQUE.md`)**: `AppShell` + `ArcheTopBar` (menu button ≤ 1024 px) in `src/app/(app)/layout.tsx`,
  the sidebar rendered with the charter's `Sidebar` / `PageSearch` / `NavSection` (`src/components/app/shell/sidebar.tsx`),
  `PageHeader` wraps the charter's (crumbs without « Arche », `<h1>`, actions, then `ArchePrefs` = `PrefsStack`: FR | EN over
  dark | light, cookie `atrium-theme` (Norma 3.0; the former name still read as a fallback by `themeFromCookies`), the last element of every page header and of the top bar, nowhere else). The base components
  and Inter come from the charter too (`@norma/charte/ds`, `@norma/charte/fonts/inter`): there is no local copy.
- **The suite is Atrium (owner, 27 Nov 2026; Norma 3.0 / 3.1.0)**: no former suite or company name in Arche's files (the
  engineering company is « l'ingénierie du groupe » / "group engineering", its projects are Keystone projects, the lot flag is
  `capexLots.fromKeystone`). The stored identifiers were renamed too (migration `0037_atrium_stored_names`): columns
  `capex_lots.from_keystone` and `capex_snapshots.keystone_pack_pct`, role key `engineering_pmo` (shared with Clavis; the
  former key `epc2i_pmo` is still read from Clavis and tokens through `LEGACY_ROLE_KEYS` of `src/config/roles.ts` during the
  transition, never written), gate criterion `g2_keystone_offers`; the API keeps its published names in `/api/v1/` (field
  `epc2i`, error `epc2i_lot`, deprecated) and `/api/v2/` names them `fromKeystone` / `keystone_lot` (`docs/API.md` § 8).
  The shared server keeps `epc2i` / `epc2i-postgres` until Matrix renames it: `deploy/compose*.yaml`
  read `ATRIUM_PG_DATABASE` and `ATRIUM_PG_HOST` (defaults: today's names; `docs/EXPLOITATION.md` § 4.6).
- **Logo, Norma 2.3.0** (owner, 25 Nov 2026; `norma/charte/COQUE.md` § 8 bis): the brand of the sidebar and of the top bar is the
  charter's `ToolLogo code="arche"` (`@norma/charte/ds/ToolLogo`, 26 px, 20 px in the top bar), also on the pages outside the shell
  (sign-in…); the favicon is `src/app/icon.svg`, a copy of `norma/charte/logos/arche.svg` (checked by `src/app/icon.test.ts`).
- **Beta on fictitious data (owner, 30 Nov 2026, D-1 to D-8; `docs/DECISIONS.md` §6, `docs/PILOTE.md` §6)**: « La beta ne doit
  avoir que des données fictives » — the demo data set is the fictitious group Orvane Industries (subsidiaries APM, SAI, SMC in
  three countries, sites with their Matrix code `sites.matrix_code`, the whole cycle down to the closed CPX-SMC-2024-01 with its
  post-audits, the group's delegation matrix, the survey of the existing process `kpi_baselines`); `db:demo-topup` adds it to an
  existing demo server. Never a real person, company or project name in it.
- **Tasks published to the suite (contract taches-v1, Norma 2.4; `docs/CONTRATS.md` § 3)**: projection `published_tasks`
  rewritten from `approvalsOf` and the open actions by `src/server/tasks/projection.ts` (in `onCapex`, absences and account
  rights transactions; job `tasks-projection` every 15 min); reference query `pub_taches` in `src/server/publications/definitions.ts`
  (Matrix applies the view: draft M-21 in `docs/DEMANDES-MATRIX.md`).
- **Common block of the menus (Norma 2.4, `norma/charte/COQUE.md` § 2 bis, AR-N05)**: the charter's `BaseNav` right under the
  ⌘K search — Home, My tasks `/my/tasks`, My approvals `/my/approvals`, My CAPEX `/my/capex`, Portfolio `/portfolio` (steering
  profiles; no longer in the Group portfolio section) — with badges `baseCounts`; model `buildNav` / `baseNavOptions` of
  `src/components/app/shell/nav-model.ts`. Rows: `allTasksOf` (`src/server/dal/tasks.ts`) = matrix.pub_taches read for the
  person's Clavis id (`src/server/integrations/matrix/tasks.ts`, `ARCHE_SUITE_TASKS` off | simulation | views; default
  simulation with the demo data set, off otherwise; never throws, banner « source unavailable ») + Arche's own rows (computed
  now for the active role, plus the projection for the other roles), Arche's rows of Matrix dropped (`dedupe`). Pages with the
  charter's `MyTasks` / `MyApprovals` (`src/features/tasks/`); Home keeps its typed content with a « To handle » box (the former
  « My actions » are My tasks' view « This tool »).
- **Owner's answers**: questionnaire "Décisions Arche", https://claude.ai/artifact/B2xm3cfZvTvXfRE6TinNNe — read its database
  (ArtifactData, collection `answers`, one document per question id: `choice` = default | altN | other | discuss, `note`)
  before each delivery and apply the answers to `docs/DECISIONS.md`; rebuild it with `npm run questionnaire:page`
  (Norma's standard builder `norma/outils/questionnaire/build.mjs`, settings in `scripts/questionnaire/config.json`,
  questions in `scripts/questionnaire/questions.json`, page `.artifacts/decisions-arche.html`).
- Sources of the framing (Keystone repository, branch `main-2a2fep`): `docs/dig-prodi/CDC-DIG-PRODI-v4.0-draft.md`,
  `ANALYSE-DIG-PRODI.md`, `ARCHITECTURE-CAPEX-KEYSTONE.md` (the reference), `PROMPT-APP-CAPEX.md` (kick-off prompt).
- **Remaining work**: Arche keeps no list of its own (Norma 1.2.0, `norma/REGLES.md` §3). The suite's single list is in
  the Norma repository, `reste-a-faire/arche.json` (schema `reste-a-faire/SCHEMA.md`); after every development, update that
  file in Norma (item states, a `history` line, `updated`), run `npm run reste-a-faire` there, open Norma's PR, and
  republish `.artifacts/reste-a-faire.html` to the global page https://claude.ai/artifact/Rs7kooJdowShdYUqNS8jQf.

## Rules from the product owner

- Reply in **French**. Code, identifiers and commit messages in English. UI strings are English source strings translated
  through `src/i18n`; French is the default language.
- **Never modify the Keystone repository** (nor Matrix, Codex, Vigie, Cursus). A change needed there is written as a request
  in `docs/DEMANDES-KEYSTONE.md` or `docs/DEMANDES-MATRIX.md`.
- Nothing outside the CDC without the owner's approval (additions are listed in `DECISIONS.md` §5).
- Arche writes only in its schema (`arche`, role `arche_app`) and reads other tools only through their `pub_` views.
  Its own `pub_` views are contracts: never drop or rename a column; new columns go at the end.
- **Exchanges between tools (Matrix's decisions M-17 and M-18, applied 1 Nov 2026; `REQUESTS.md`)**:
  - read another tool only through its `pub_` views, never its tables; write to another tool only through its API or a
    `pub_` function it provides, never by `INSERT` / `UPDATE` / `DELETE` in its schema;
  - **no migration creates, changes or drops a `pub_` view any more**: Matrix defines and applies the publications
    (`pub_capex`, `pub_besoins_machines`, `pub_journal`, `pub_rampup`, `pub_rex`, `pub_rex_v2` are Matrix's since M-18); a
    new publication or a new column is asked of Matrix (entry in its `REQUESTS.md`); the migrations already applied stay;
  - before changing or dropping a column a `pub_` view reads, tell Matrix first (the migration would fail); an
    incompatible change is a `…_v2` view;
  - a write another tool must make in Arche goes through Arche's API (`/api/v2/`, `docs/API.md`) or a function
    `arche.pub_<verb>_<object>` created by migration (`SECURITY DEFINER`, `SET search_path = arche, pg_temp`, caller
    `session_user`, Arche's rules and audit, `REVOKE EXECUTE … FROM PUBLIC`); one exists: `arche.pub_editer` (M-19, migration
    `0034_pub_editer`, `docs/PROPOSITION-M19.md`), the IT administrator's corrections from Matrix's viewer — the tables and
    columns it opens are listed in the function (an Arche group admin, a reason, `audit_entries` area Matrix); keep it in step
    when a table it opens changes;
  - a need to read or execute in another tool is declared to Matrix as a link (screen « Liens entre outils », or a short
    entry in its `REQUESTS.md`: reader, object `schema.pub_…`, nature `lecture` | `execution`, reason), never as a copy.
  - Inventory (1 Nov 2026): reads `codex.pub_documents`, `keystone.pub_*` (mode `views`), `matrix.pub_sites`,
    `vigie.pub_etudes_securite` (mode `views`); writes to Codex through `POST /api/documents`; write received: `arche.pub_editer` (`matrix_app`, M-19).
- Copy only the **platform** from Keystone (`docs/SOCLE.md`, record the origin commit), never business modules.
- Typed text is displayed as typed (never through `t()`); the audit trail is append-only; every Server Function validates
  input and rights server-side; migrations are generated, never edited.
- Every verified lot goes to `main` through a PR merged once CI is green.
- Ports on the owner's Mac: **3400** (Arche) and **3410** (Arche tests). Never use or kill 3000, 3100, 3110, 3200, 3210,
  3217, 3310, 5173.
- **PostgreSQL only** (owner, 22 Oct 2026): no PGlite, anywhere. Tables are declared in the schema (`arche.table(…)`,
  `src/server/db/schema/_schema.ts`, never exported). Tests get a fresh database per file (`src/test/db.ts`,
  `ARCHE_TEST_ADMIN_URL`); a developer runs `npm run db:local` then `npm run db:migrate`.
- **Codex hosts every document** (owner, 22 Oct 2026): Arche stores no file, only Codex references
  (`docs/DEMANDES-CODEX.md`).
- Isolation by subsidiary is enforced in the data layer: every CAPEX read goes through `visibilityCondition`
  (`src/server/dal/capex.ts`); a CAPEX outside the viewer's scope is a 404.
- Stack: Next.js 16 (read `node_modules/next/dist/docs/` before writing code), Drizzle, PostgreSQL, Vitest.

## Setup and checks

```bash
npm ci && npm run db:local && npm run db:migrate   # .env.local: see .env.example
npm run db:reset-demo                              # local only: drop schema arche, reseed the current demo data set
npm run db:demo-topup                              # an existing demo database (a server): add what later lots added, change nothing
npx next typegen && npm run typecheck && npm run lint && npm test
npm run dev                                         # http://localhost:3400
```
