import 'server-only';
// Projection of Arche's tasks and approvals (contract norma/contrats/taches-v1.md § 1, Norma 2.4): rewritten from Arche's own
// routing — "My approvals" (`approvalsOf`, every active account in each role it holds, stand-ins included) and the open
// actions of a CAPEX's action plan (their owner, on the CAPEX they see, as "My actions" on Home) — in the transaction of every
// CAPEX write (`onCapex`, src/server/capex/write.ts: that CAPEX only), of the absences and of the administration of accounts
// (every CAPEX), and by the job `tasks-projection` every 15 minutes (the due dates). A task no longer open for anyone stays 30
// days as done or cancelled, then is removed; a task that moved to someone else is removed from the former recipient. A row
// keeps its creation instant; its `updated_at` moves only when its content changes. The recipient's and absent person's Clavis
// ids, the site and the subsidiary are copied into each row (`person_oid`, `on_behalf_oid`, `site_code`, `subsidiary_code`) so
// that arche.pub_taches reads this table only (users.entra_object_id is sensitive for Matrix).
import { and, eq, inArray } from 'drizzle-orm';
import { screenHref } from '@/config/screens';
import {
  TASK_TYPE_LABEL, actionTask, approvalTask, clavisOid, closedTooLong, closingOf, type Closing, type TaskDraft, type TaskType,
} from '@/domain/published-tasks';
import { makeT } from '@/i18n/translate';
import { dataText } from '@/i18n/data-text';
import { businessToday } from '@/server/clock';
import { getConfig } from '@/server/config';
import { approvalsOf } from '@/server/dal/approvals';
import { visibleCapex } from '@/server/dal/capex';
import { activeAccounts, viewerOfAccount } from '@/server/dal/users';
import { budgetVersions, capex, capexActions, changes, circuitSteps, postAudits, publishedTasks, sites, users } from '@/server/db/schema';
import type { DB, Tx } from '@/server/db/types';

type Q = DB | Tx;
type Row = typeof publishedTasks.$inferSelect;

/** Origin of the deep links: ARCHE_PUBLIC_URL, else the local server (port 3400). */
export const publicOrigin = () => (getConfig().mail.publicUrl ?? 'http://localhost:3400').replace(/\/+$/, '');

/** Every open task and approval, computed now (never stored): one draft per task and recipient. `only`: these CAPEX ids. */
export async function computeTasks(q: Q, only?: readonly string[]): Promise<TaskDraft[]> {
  const today = await businessToday(q);
  const fr = makeT('fr');
  const out: TaskDraft[] = [];
  const seen = new Set<string>();
  const push = (d: TaskDraft | null) => {
    if (!d) return;
    const k = `${d.taskId}\u0000${d.userId}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push(d);
  };
  const accounts = await activeAccounts(q, today);
  const codeToId = new Map((await q.select({ id: capex.id, code: capex.code }).from(capex).where(only ? inArray(capex.id, only.length ? [...only] : ['00000000-0000-0000-0000-000000000000']) : undefined)).map((c) => [c.code, c.id]));
  // The CAPEX each account sees, in any of its roles (the owner of an action reads it there, as on Home).
  const visibleTo = new Map<string, Set<string>>();
  for (const a of accounts) {
    const ids = new Set<string>();
    for (const role of a.roles) {
      const v = viewerOfAccount(a, role, false);
      for (const c of await visibleCapex(v, q, only)) ids.add(c.id);
      for (const item of await approvalsOf(v, { q, only })) push(approvalTask({ ...item, subject: dataText(item.subject, 'fr') }, a.userId, codeToId.get(item.capexCode)!, fr));
    }
    visibleTo.set(a.userId, ids);
  }
  const actions = await q.select({ a: capexActions, code: capex.code }).from(capexActions).innerJoin(capex, eq(capex.id, capexActions.capexId))
    .where(only ? and(eq(capexActions.status, 'open'), inArray(capexActions.capexId, only.length ? [...only] : ['00000000-0000-0000-0000-000000000000'])) : eq(capexActions.status, 'open'));
  for (const { a, code } of actions) {
    if (!a.ownerUserId || !visibleTo.get(a.ownerUserId)?.has(a.capexId)) continue;
    push(actionTask({ ...a, ownerUserId: a.ownerUserId }, code, screenHref('capex-actions', { code })));
  }
  return out;
}

/** What became of the objects of tasks no longer open for anyone. */
async function closingsOf(q: Q, rows: readonly Row[]): Promise<Map<string, Closing>> {
  const ids = (type: TaskType) => [...new Set(rows.filter((r) => r.type === type).map((r) => r.taskId.slice(type.length + 1)))];
  const out = new Map<string, Closing>();
  const steps = ids('step');
  if (steps.length) for (const s of await q.select({ id: circuitSteps.id, status: circuitSteps.status, outcome: circuitSteps.outcome }).from(circuitSteps).where(inArray(circuitSteps.id, steps))) out.set(`step:${s.id}`, closingOf('step', s));
  const budgets = ids('budget');
  if (budgets.length) for (const b of await q.select({ id: budgetVersions.id, status: budgetVersions.status }).from(budgetVersions).where(inArray(budgetVersions.id, budgets))) out.set(`budget:${b.id}`, closingOf('budget', b));
  const chs = ids('change');
  if (chs.length) for (const c of await q.select({ id: changes.id, status: changes.status }).from(changes).where(inArray(changes.id, chs))) out.set(`change:${c.id}`, closingOf('change', c));
  const acts = ids('action');
  if (acts.length) for (const a of await q.select({ id: capexActions.id, status: capexActions.status }).from(capexActions).where(inArray(capexActions.id, acts))) out.set(`action:${a.id}`, closingOf('action', a));
  const typologies = ids('typology');
  if (typologies.length) for (const c of await q.select({ code: capex.code, typologyProposed: capex.typologyProposed }).from(capex).where(inArray(capex.code, typologies))) out.set(`typology:${c.code}`, closingOf('typology', c));
  const audits = rows.filter((r) => r.type === 'post_audit');
  if (audits.length) {
    const held = await q.select({ capexId: postAudits.capexId, milestone: postAudits.milestone }).from(postAudits).where(inArray(postAudits.capexId, [...new Set(audits.map((r) => r.capexId))]));
    for (const r of audits) {
      const milestone = Number(/:M(\d+)$/.exec(r.taskId)?.[1]);
      out.set(r.taskId, closingOf('post_audit', { milestone, heldMilestones: held.filter((h) => h.capexId === r.capexId).map((h) => h.milestone) }));
    }
  }
  return out;
}

const sameContent = (a: Row, b: Omit<Row, 'createdAt' | 'updatedAt'>) =>
  a.personOid === b.personOid && a.onBehalfOid === b.onBehalfOid && a.siteCode === b.siteCode && a.subsidiaryCode === b.subsidiaryCode &&
  a.title === b.title && a.state === b.state && a.result === b.result && a.dueOn === b.dueOn && a.priority === b.priority && a.version === b.version &&
  a.link === b.link && a.onBehalfOfUserId === b.onBehalfOfUserId && a.objectRef === b.objectRef && a.actions.join() === b.actions.join() && a.nature === b.nature;

/**
 * Rewrites the projection in the caller's transaction — every CAPEX, or only `opts.capexIds` (the CAPEX a write touched).
 * Returns the number of open rows.
 */
export async function rebuildPublishedTasks(tx: Tx, opts: { capexIds?: readonly string[]; now?: Date } = {}): Promise<number> {
  const now = opts.now ?? new Date();
  const only = opts.capexIds;
  if (only && !only.length) return 0;
  const drafts = await computeTasks(tx, only);
  const origin = publicOrigin();
  const current = await tx.select().from(publishedTasks).where(only ? inArray(publishedTasks.capexId, [...only]) : undefined);
  const byKey = new Map(current.map((r) => [`${r.taskId}\u0000${r.userId}`, r]));
  // What the publication shows besides Arche's routing, copied here so that arche.pub_taches reads this table only: the Clavis
  // ids of the recipients and of the absent people (users.entra_object_id is sensitive for Matrix), the site and subsidiary.
  const userIds = [...new Set([...drafts, ...current].flatMap((r) => [r.userId, r.onBehalfOfUserId]).filter((x): x is string => !!x))];
  const oids = new Map(userIds.length ? (await tx.select({ id: users.id, oid: users.entraObjectId }).from(users).where(inArray(users.id, userIds))).map((u) => [u.id, clavisOid(u.oid)]) : []);
  const oidOf = (id: string | null) => (id ? oids.get(id) ?? null : null);
  const capexIds = [...new Set([...drafts, ...current].map((r) => r.capexId))];
  const places = new Map(capexIds.length ? (await tx.select({ id: capex.id, subsidiaryCode: capex.subsidiaryCode, siteCode: sites.matrixCode }).from(capex).leftJoin(sites, eq(sites.id, capex.siteId)).where(inArray(capex.id, capexIds))).map((c) => [c.id, c]) : []);
  const copied = (r: { userId: string; onBehalfOfUserId: string | null; capexId: string }) => ({
    personOid: oidOf(r.userId), onBehalfOid: oidOf(r.onBehalfOfUserId), siteCode: places.get(r.capexId)?.siteCode ?? null, subsidiaryCode: places.get(r.capexId)?.subsidiaryCode ?? null,
  });
  const keep = new Set<string>();
  const openIds = new Set(drafts.map((d) => d.taskId));
  for (const d of drafts) {
    const key = `${d.taskId}\u0000${d.userId}`;
    keep.add(key);
    const label = TASK_TYPE_LABEL[d.type];
    const values = {
      taskId: d.taskId, userId: d.userId, onBehalfOfUserId: d.onBehalfOfUserId, capexId: d.capexId, nature: d.nature, type: d.type, typeLabel: label.fr,
      typeLabelEn: label.en, objectRef: d.objectRef, title: d.title, state: d.state, result: d.result, dueOn: d.dueOn, priority: 'normale' as const,
      actions: ['ouvrir'], link: `${origin}${d.path}`, version: d.version, ...copied(d),
    };
    const prev = byKey.get(key);
    if (prev && sameContent(prev, values)) continue;
    if (prev) await tx.update(publishedTasks).set({ ...values, updatedAt: now }).where(and(eq(publishedTasks.taskId, d.taskId), eq(publishedTasks.userId, d.userId)));
    else await tx.insert(publishedTasks).values({ ...values, createdAt: now, updatedAt: now });
  }
  const gone = current.filter((r) => !keep.has(`${r.taskId}\u0000${r.userId}`));
  const closings = await closingsOf(tx, gone.filter((r) => !openIds.has(r.taskId) && r.state !== 'faite' && r.state !== 'annulee'));
  for (const r of gone) {
    const where = and(eq(publishedTasks.taskId, r.taskId), eq(publishedTasks.userId, r.userId));
    // Already closed: kept until its 30 days are over.
    if (r.state === 'faite' || r.state === 'annulee') {
      if (closedTooLong(r.updatedAt, now)) await tx.delete(publishedTasks).where(where);
      else {
        // Its recipient's Clavis id (a first sign-in), site or subsidiary may have changed since: the copy follows.
        const c = copied(r);
        if (c.personOid !== r.personOid || c.onBehalfOid !== r.onBehalfOid || c.siteCode !== r.siteCode || c.subsidiaryCode !== r.subsidiaryCode)
          await tx.update(publishedTasks).set({ ...c, updatedAt: now }).where(where);
      }
      continue;
    }
    // Still open for someone else (reassigned, a stand-in ended) or no longer known: removed from this recipient.
    const c = openIds.has(r.taskId) ? null : closings.get(r.taskId) ?? null;
    if (!c) {
      await tx.delete(publishedTasks).where(where);
      continue;
    }
    await tx.update(publishedTasks).set({ state: c.state, result: r.nature === 'approbation' && c.state === 'faite' ? c.result : null, actions: ['ouvrir'], ...copied(r), updatedAt: now }).where(where);
  }
  return keep.size;
}
