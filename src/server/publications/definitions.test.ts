// arche.pub_taches (contract taches-v1 of Norma 2.4) on a fresh database with the demo data set: the projection rewritten from
// "My approvals" and the action plans, the reference query with the contract's columns in order and rows that pass the common
// check (`rowProblems` of the charter), the recipient's Clavis id, a stand-in's « on behalf of », and a step decided in Arche
// kept as done.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const jar = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined), set: () => undefined }),
  headers: async () => new Headers(),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

import { and, eq, like } from 'drizzle-orm';
import { PUB_TACHES_COLUMNS, rowProblems, type TaskRow } from '@norma/charte/ds/task-rules';
import { actOnStepAction } from '@/features/gates/actions';
import { declareAbsenceAction } from '@/features/absences/actions';
import { capex, circuitSteps, gates, publishedTasks, users } from '@/server/db/schema';
import { rebuildPublishedTasks } from '@/server/tasks/projection';
import { testDatabase, type TestDatabase } from '@/test/db';
import { PUB_TACHES } from './definitions';

let t: TestDatabase;
beforeAll(async () => {
  t = await testDatabase();
});
afterAll(() => t.close());

const OID = { marc: '0b6f2c1e-5d0a-4c55-9a51-3f3f6b1c2a01', leila: '0b6f2c1e-5d0a-4c55-9a51-3f3f6b1c2a02', director: '0b6f2c1e-5d0a-4c55-9a51-3f3f6b1c2a03' };
const form = (o: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(o)) fd.set(k, v);
  return fd;
};
const userId = async (email: string) => (await t.db.select({ id: users.id }).from(users).where(like(users.email, `${email}@%`)))[0].id;
const pub = async () => (await t.handle.pool.query(PUB_TACHES)).rows as TaskRow[];
const reviewStep = async () => {
  const [c] = await t.db.select().from(capex).where(eq(capex.code, 'CPX-SAI-2026-02'));
  const [g] = await t.db.select().from(gates).where(and(eq(gates.capexId, c.id), eq(gates.status, 'in_review')));
  return (await t.db.select().from(circuitSteps).where(and(eq(circuitSteps.gateId, g.id), eq(circuitSteps.kind, 'review'))))[0];
};

describe('arche.pub_taches (contract taches-v1)', () => {
  it('reads the projection only, never a sensitive table', () => {
    const tables = [...PUB_TACHES.matchAll(/\b(?:FROM|JOIN)\s+([a-z_.]+)/gi)].map((m) => m[1]);
    expect(tables).toEqual(['arche.published_tasks']);
    expect(PUB_TACHES).not.toMatch(/entra_object_id|arche\.users/);
  });


  it('publishes the approvals and actions of the recipients known to Clavis, in the contract’s columns', async () => {
    const open = await t.db.transaction((tx) => rebuildPublishedTasks(tx));
    expect(open).toBeGreaterThan(0);
    const all = await t.db.select().from(publishedTasks);
    expect(new Set(all.map((r) => r.type))).toEqual(new Set(['step', 'budget', 'change', 'action', ...all.filter((r) => r.type === 'typology' || r.type === 'post_audit').map((r) => r.type)]));
    // Nobody has signed in through Clavis yet: nothing is published.
    expect(await pub()).toEqual([]);
    for (const [email, oid] of [['m.dufour', OID.marc], ['l.haddad', OID.leila], ['c.morel', OID.director]] as const)
      await t.db.update(users).set({ entraObjectId: oid }).where(eq(users.id, await userId(email)));
    // The view reads the projection only: a first sign-in through Clavis is published once the projection is rewritten.
    expect(await pub()).toEqual([]);
    await t.db.transaction((tx) => rebuildPublishedTasks(tx));
    const copied = await t.db.select().from(publishedTasks).where(eq(publishedTasks.userId, await userId('m.dufour')));
    expect(copied.length).toBeGreaterThan(0);
    expect(copied.every((x) => x.personOid === OID.marc && x.subsidiaryCode === x.objectRef.slice(4, 7))).toBe(true);
    const r = await t.handle.pool.query(PUB_TACHES);
    expect(r.fields.map((f) => f.name)).toEqual([...PUB_TACHES_COLUMNS]);
    const rows = r.rows.map((x) => ({ ...x, echeance: x.echeance && new Date(x.echeance).toISOString().slice(0, 10), maj_le: x.maj_le.toISOString(), cree_le: x.cree_le.toISOString() }));
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(rowProblems(row), row.tache_id).toEqual([]);
    const marc = rows.find((x) => x.personne_id === OID.marc && x.objet_ref === 'CPX-SAI-2026-02' && x.type === 'step');
    expect(marc).toMatchObject({ outil: 'arche', nature: 'approbation', etat: 'a_faire', resultat: null, decision_a_distance: false, sensible: false, filiale: 'SAI', pour_le_compte_de: null });
    expect(marc!.lien).toBe('http://localhost:3400/capex/CPX-SAI-2026-02/gates');
    expect(marc!.titre).not.toMatch(/undefined/);
  });

  it('a delegate gets the step on behalf of the absent person; the step acted on is kept as done for both', async () => {
    jar.set('arche-role', 'copil_member');
    expect(await declareAbsenceAction(null, form({ fromOn: '2026-10-22', toOn: '2026-10-30', delegateUserId: await userId('l.haddad') }))).toEqual({ ok: true });
    const step = await reviewStep();
    const key = `step:${step.id}`;
    expect((await pub()).find((x) => x.tache_id === key && x.personne_id === OID.leila)).toMatchObject({ pour_le_compte_de: OID.marc, etat: 'a_faire' });
    jar.set('arche-role', 'project_lead');
    expect(await actOnStepAction('CPX-SAI-2026-02', step.id, null, form({ outcome: 'noted', comment: 'Seen for Marc' }))).toEqual({ ok: true });
    const after = (await pub()).filter((x) => x.tache_id === key);
    expect(after.map((x) => [x.personne_id, x.etat]).sort()).toEqual([[OID.marc, 'faite'], [OID.leila, 'faite']].sort());
    // A noted review neither approves nor refuses.
    expect(after.every((x) => x.resultat === null)).toBe(true);
  });
});
