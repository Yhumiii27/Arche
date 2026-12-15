import 'server-only';
// Tasks and approvals of the whole suite (Norma 2.4, contract norma/contrats/taches-v1.md § 4): read in matrix.pub_taches for the
// signed-in person (`personne_id` = their Clavis `oid`, and `pour_le_compte_de` for the absences they cover), with
// matrix.pub_taches_sources for the « source unavailable » banner (ARCHE_SUITE_TASKS=views, link `lecture matrix.pub_taches`
// granted by Matrix). Mode `simulation`: fictitious rows of other tools dated from the business day, for the demonstration.
// Never throws: a view that cannot be read gives the banner « Matrix: source unavailable », and Arche's own tasks (its
// projection, src/server/dal/tasks.ts) are shown all the same. While Matrix rebuilds the union, the view may be empty: an empty
// list, no error.
import { sql } from 'drizzle-orm';
import { addDays, dedupe, PUB_TACHES_COLUMNS, rowProblems, type TaskRow } from '@norma/charte/ds/task-rules';
import type { DB } from '@/server/db/types';
import { log } from '@/server/log';

export type SuiteTasksMode = 'off' | 'simulation' | 'views';

export const SUITE_TASKS_VIEWS = { tasks: 'matrix.pub_taches', sources: 'matrix.pub_taches_sources' } as const;

export interface SuiteTasks {
  rows: TaskRow[];
  /** Tools whose publication could not be read (banner). */
  unavailable: string[];
  /** The rows are the demonstration's simulation. */
  simulated: boolean;
}

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : typeof v === 'string' ? v : null);
const day = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === 'string' ? v.slice(0, 10) : null);

/** A row of matrix.pub_taches as the charter's components read it; null when it breaks the contract. */
export function taskRowOf(r: Record<string, unknown>): TaskRow | null {
  const row = {
    ...r,
    echeance: day(r.echeance),
    cree_le: iso(r.cree_le) ?? undefined,
    maj_le: iso(r.maj_le) ?? '',
    personne_id: r.personne_id == null ? '' : String(r.personne_id),
    pour_le_compte_de: r.pour_le_compte_de == null ? null : String(r.pour_le_compte_de),
    actions: Array.isArray(r.actions) ? r.actions : [],
    version: r.version == null ? '' : String(r.version),
  } as unknown as TaskRow;
  return rowProblems(row).length ? null : row;
}

const DEMO_PERSON = '00000000-0000-4000-8000-000000000001';

/**
 * Fictitious rows of the other tools (simulation), dated from the business day `today`, for the person `personId`: never a real
 * person, company or project (Keystone's and Codex's demonstration codes). Arche's own rows come from its projection.
 */
export function simulatedSuiteTasks(today: string, personId: string | null = null, now = new Date()): TaskRow[] {
  const at = now.toISOString();
  const base = { personne_id: personId ?? DEMO_PERSON, pour_le_compte_de: null, resultat: null, sensible: false, decision_a_distance: false, site: null, filiale: null, cree_le: at, maj_le: at } as const;
  return [
    { ...base, outil: 'keystone', tache_id: 'activity:HLT-026-PRC-07', nature: 'tache', type: 'activity', type_libelle: 'Activité du planning', type_libelle_en: 'Planning activity', objet_ref: 'HLT-026', titre: 'Revue de l’offre machine avec la filiale', etat: 'en_cours', echeance: addDays(today, 4), priorite: 'normale', actions: ['ouvrir', 'commenter'], projet: 'HLT-026', lien: 'https://keystone.example/projects/HLT-026/schedule', version: '3' },
    { ...base, outil: 'codex', tache_id: 'step:NOT-CPX-0012-A-1', nature: 'approbation', type: 'circuit_step', type_libelle: 'Étape de circuit', type_libelle_en: 'Approval step', objet_ref: 'NOT-CPX-0012', titre: 'Note d’opportunité, révision A — vérification', etat: 'a_faire', echeance: addDays(today, -1), priorite: 'haute', actions: ['ouvrir', 'approuver', 'refuser'], projet: null, lien: 'https://codex.example/documents/NOT-CPX-0012', version: '5' },
    { ...base, outil: 'codex', tache_id: 'review:PRO-QUA-0004', nature: 'tache', type: 'review', type_libelle: 'Revue de document', type_libelle_en: 'Document review', objet_ref: 'PRO-QUA-0004', titre: 'Revue périodique de la procédure d’investissement', etat: 'en_attente', echeance: addDays(today, 15), priorite: 'normale', actions: ['ouvrir'], projet: null, lien: 'https://codex.example/documents/PRO-QUA-0004', version: '2' },
    { ...base, outil: 'vigie', tache_id: 'etude-securite:ES-004', nature: 'tache', type: 'safety_study', type_libelle: 'Étude de sécurité des procédés', type_libelle_en: 'Process safety study', objet_ref: 'ES-004', titre: 'HAZOP de la nouvelle ligne de conditionnement', etat: 'a_faire', echeance: addDays(today, 8), priorite: 'normale', actions: ['ouvrir'], projet: null, lien: 'https://vigie.example/risques?vue=etudes&etude=ES-004', version: '1' },
    { ...base, outil: 'vigie', tache_id: 'action:AC-260211', nature: 'tache', type: 'action', type_libelle: 'Action QSE', type_libelle_en: 'QHSE action', objet_ref: 'AC-260211', titre: 'Compléter l’analyse des risques du chantier d’extension', etat: 'faite', echeance: addDays(today, -5), priorite: 'normale', actions: ['ouvrir'], projet: null, lien: 'https://vigie.example/actions?sel=AC-260211', version: '4' },
    { ...base, outil: 'ingenium', tache_id: 'release:HLT-026-MEC-03', nature: 'approbation', type: 'release', type_libelle: 'Diffusion d’un livrable', type_libelle_en: 'Deliverable release', objet_ref: 'HLT-026', titre: 'Plan d’implantation — proposition de diffusion', etat: 'a_faire', echeance: addDays(today, 2), priorite: 'normale', actions: ['ouvrir', 'approuver', 'refuser'], projet: 'HLT-026', lien: 'https://ingenium.example/projects/HLT-026/register', version: '2' },
  ];
}

/**
 * The person's tasks and approvals of the whole suite (deduplicated). `personId` is the person's Clavis `oid`; without one
 * (demonstration persona, a person never signed in through Clavis) the views give nothing — never another person's rows.
 */
export async function readSuiteTasks(db: DB, opts: { mode: SuiteTasksMode; personId: string | null; today: string }): Promise<SuiteTasks> {
  if (opts.mode === 'off') return { rows: [], unavailable: [], simulated: false };
  if (opts.mode === 'simulation') return { rows: dedupe(simulatedSuiteTasks(opts.today, opts.personId)), unavailable: [], simulated: true };
  if (!opts.personId) return { rows: [], unavailable: [], simulated: false };
  try {
    const r = await db.execute(sql`select ${sql.raw(PUB_TACHES_COLUMNS.join(', '))} from ${sql.raw(SUITE_TASKS_VIEWS.tasks)}
      where personne_id::text = ${opts.personId} or pour_le_compte_de::text = ${opts.personId}`);
    const rows = dedupe((r.rows as Record<string, unknown>[]).map(taskRowOf).filter((x): x is TaskRow => !!x));
    let unavailable: string[] = [];
    try {
      const s = await db.execute(sql`select outil from ${sql.raw(SUITE_TASKS_VIEWS.sources)} where etat <> 'ok' order by outil`);
      unavailable = (s.rows as { outil: string }[]).map((x) => x.outil);
    } catch {
      unavailable = [];
    }
    return { rows, unavailable, simulated: false };
  } catch (e) {
    log.warn('matrix.pub_taches not read', { component: 'matrix', error: e instanceof Error ? e.message : String(e) });
    return { rows: [], unavailable: ['matrix'], simulated: false };
  }
}
