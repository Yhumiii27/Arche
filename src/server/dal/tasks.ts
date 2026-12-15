import 'server-only';
// « My tasks » and « My approvals » (Norma 2.4, norma/charte/COQUE.md § 2 bis): the person's rows of the whole suite
// (matrix.pub_taches, src/server/integrations/matrix/tasks.ts) and Arche's own — computed now for the active role (approvals of
// « My approvals », open actions of the CAPEX action plans, as the projection computes them) and read in the projection
// `published_tasks` for the person's other roles and the tasks closed lately. Arche's own rows are always shown, even when
// Matrix cannot be read; each task is counted once (`dedupe`, Arche's rows replace those Matrix republishes). Memoised per
// request.
import { dedupe, type TaskRow } from '@norma/charte/ds/task-rules';
import { eq } from 'drizzle-orm';
import { cache } from 'react';
import { canSee, screenHref } from '@/config/screens';
import { actionTask, approvalTask, clavisOid, TASK_TYPE_LABEL, type TaskDraft } from '@/domain/published-tasks';
import { dataText } from '@/i18n/data-text';
import { makeT } from '@/i18n/translate';
import { getConfig } from '@/server/config';
import { getDb } from '@/server/db/client';
import { publishedTasks, users } from '@/server/db/schema';
import type { DB } from '@/server/db/types';
import { readSuiteTasks, type SuiteTasks } from '@/server/integrations/matrix/tasks';
import { publicOrigin } from '@/server/tasks/projection';
import type { Viewer } from '@/server/viewer';
import { myActions } from './actions';
import { approvalsOf } from './approvals';
import { visibleCapex } from './capex';

/** The viewer's Clavis id (users.entra_object_id when it is a uuid); null for a demonstration persona or before a first sign-in. */
export const clavisIdOf = cache(async (v: Viewer): Promise<string | null> => {
  if (v.demo) return null;
  const [u] = await (await getDb()).select({ oid: users.entraObjectId }).from(users).where(eq(users.id, v.userId)).limit(1);
  return clavisOid(u?.oid);
});

/** A projection row (or a draft computed now) shaped like a row of matrix.pub_taches. */
export function ownRow(
  r: Pick<TaskDraft, 'taskId' | 'nature' | 'type' | 'objectRef' | 'title' | 'state' | 'result' | 'dueOn' | 'version'> & { link: string; onBehalfOid?: string | null; createdAt: string; updatedAt: string },
  personId: string,
): TaskRow {
  const label = TASK_TYPE_LABEL[r.type];
  return {
    outil: 'arche', tache_id: r.taskId, nature: r.nature, type: r.type, type_libelle: label.fr, type_libelle_en: label.en, objet_ref: r.objectRef, titre: r.title,
    personne_id: personId, pour_le_compte_de: r.onBehalfOid ?? null, etat: r.state, resultat: r.result, echeance: r.dueOn, priorite: 'normale', actions: ['ouvrir'],
    decision_a_distance: false, sensible: false, projet: null, site: null, filiale: null, lien: r.link, version: r.version, cree_le: r.createdAt, maj_le: r.updatedAt,
  };
}

/** Arche's own tasks and approvals of the viewer: computed now for the active role, plus the projection's other rows. */
export async function ownTasks(db: DB, v: Viewer, personId: string, now = new Date()): Promise<TaskRow[]> {
  const fr = makeT('fr');
  const origin = publicOrigin();
  const at = now.toISOString();
  const seen = await visibleCapex(v, db);
  const idOf = new Map(seen.map((c) => [c.code, c.id]));
  const drafts: TaskDraft[] = [];
  if (canSee(v.role, 'approvals'))
    for (const item of await approvalsOf(v, { q: db })) {
      const d = approvalTask({ ...item, subject: dataText(item.subject, 'fr') }, v.userId, idOf.get(item.capexCode) ?? '', fr);
      if (d) drafts.push(d);
    }
  if (canSee(v.role, 'capex-actions'))
    for (const a of await myActions(v)) drafts.push(actionTask({ ...a, title: dataText(a.title, 'fr'), ownerUserId: v.userId }, a.capex.code, screenHref('capex-actions', { code: a.capex.code })));
  const live = drafts.map((d) => ownRow({ ...d, link: `${origin}${d.path}`, onBehalfOid: d.onBehalfOfUserId, createdAt: at, updatedAt: at }, personId));
  const liveIds = new Set(live.map((r) => r.tache_id));
  const stored = await db.select().from(publishedTasks).where(eq(publishedTasks.userId, v.userId));
  const kept = stored
    // The person's other roles and the tasks closed lately (the projection follows every write, and the job every 15 min).
    .filter((r) => !liveIds.has(r.taskId))
    .map((r) => ownRow({ ...r, onBehalfOid: r.onBehalfOid ?? r.onBehalfOfUserId, createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString() }, personId));
  return dedupe([...live, ...kept]);
}

/** Every task of the viewer: Arche's own rows and those of the whole suite, each counted once. */
export const allTasksOf = cache(async (v: Viewer, today: string): Promise<SuiteTasks> => {
  const db = await getDb();
  const oid = await clavisIdOf(v);
  const [suite, own] = await Promise.all([
    readSuiteTasks(db, { mode: getConfig().suiteTasks.mode, personId: oid, today }),
    ownTasks(db, v, oid ?? v.userId),
  ]);
  // Arche's rows that Matrix republishes are Arche's own: taken from Arche, never twice.
  return { ...suite, rows: dedupe([...suite.rows.filter((r) => r.outil !== 'arche'), ...own]) };
});
