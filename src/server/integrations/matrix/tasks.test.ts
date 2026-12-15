// Tasks of the whole suite (Norma 2.4, contract taches-v1 § 4): the simulation follows the contract; the views read the person's
// rows only (and the absences they cover); a missing view is the banner « matrix », never an error; an unreadable source of
// matrix.pub_taches_sources is named in the banner; Arche's own tasks are shown even when Matrix cannot be read, never twice.
import { baseCounts, rowProblems } from '@norma/charte/ds/task-rules';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO_TODAY_ISO } from '@/domain/clock';
import { DEMO_PEOPLE } from '@/server/db/seed/demo';
import { accountByEmail, viewerOfAccount } from '@/server/dal/users';
import { ownTasks } from '@/server/dal/tasks';
import { testDatabase, type TestDatabase } from '@/test/db';
import { readSuiteTasks, simulatedSuiteTasks, taskRowOf } from './tasks';

const ME = '0b7c1e52-3d0a-4c1b-9a0e-6f2d4c8a1b01';
const OTHER = '0b7c1e52-3d0a-4c1b-9a0e-6f2d4c8a1b02';
const TODAY = '2026-11-24';

let t: TestDatabase;
beforeAll(async () => {
  t = await testDatabase();
});
afterAll(() => t.close());

async function asAdmin(sql: string) {
  const c = new pg.Client({ connectionString: t.url });
  await c.connect();
  try {
    await c.query(sql);
  } finally {
    await c.end();
  }
}

const row = (o: { outil: string; id: string; person: string; onBehalf?: string | null; nature?: string; etat?: string }) =>
  `('${o.outil}', '${o.id}', '${o.nature ?? 'tache'}', 'activity', 'Activité', 'Activity', 'HLT-026', 'Titre ${o.id}', '${o.person}'::uuid, ${o.onBehalf ? `'${o.onBehalf}'::uuid` : 'null::uuid'}, '${o.etat ?? 'a_faire'}', null::text, '2026-11-30'::date, 'normale', array['ouvrir']::text[], false, false, null::text, null::text, null::text, 'https://keystone.example/x', '1', now(), now())`;

describe('suite tasks (matrix.pub_taches)', () => {
  it('the simulated rows follow the contract, belong to the person and come from other tools', () => {
    const rows = simulatedSuiteTasks(TODAY, ME);
    for (const r of rows) expect(rowProblems(r), r.tache_id).toEqual([]);
    expect(rows.every((r) => r.personne_id === ME && r.outil !== 'arche')).toBe(true);
    expect(rows.some((r) => r.echeance! < TODAY && r.etat !== 'faite')).toBe(true);
  });

  it('a row breaking the contract is left out', () => {
    expect(taskRowOf({ outil: 'x' })).toBeNull();
  });

  it('off: nothing; views without the view: the banner « matrix », no error; no Clavis id: nothing', async () => {
    expect(await readSuiteTasks(t.db, { mode: 'off', personId: ME, today: TODAY })).toEqual({ rows: [], unavailable: [], simulated: false });
    expect(await readSuiteTasks(t.db, { mode: 'views', personId: ME, today: TODAY })).toEqual({ rows: [], unavailable: ['matrix'], simulated: false });
    expect(await readSuiteTasks(t.db, { mode: 'views', personId: null, today: TODAY })).toEqual({ rows: [], unavailable: [], simulated: false });
    expect((await readSuiteTasks(t.db, { mode: 'simulation', personId: null, today: TODAY })).simulated).toBe(true);
  });

  it('views: an empty union is an empty list (Matrix rebuilding it)', async () => {
    await asAdmin(`create schema matrix;
      create view matrix.pub_taches as select * from (values ${row({ outil: 'keystone', id: 'a:0', person: OTHER })}) v(outil, tache_id, nature, type, type_libelle, type_libelle_en, objet_ref, titre, personne_id, pour_le_compte_de, etat, resultat, echeance, priorite, actions, decision_a_distance, sensible, projet, site, filiale, lien, version, cree_le, maj_le) where false;
      grant usage on schema matrix to ${t.role}; grant select on matrix.pub_taches to ${t.role};`);
    expect(await readSuiteTasks(t.db, { mode: 'views', personId: ME, today: TODAY })).toEqual({ rows: [], unavailable: [], simulated: false });
  });

  it('views: only the person’s rows and those of the absences they cover; unreadable sources named', async () => {
    await asAdmin(`create or replace view matrix.pub_taches as select * from (values
        ${row({ outil: 'keystone', id: 'activity:1', person: ME })},
        ${row({ outil: 'codex', id: 'step:2', person: OTHER, onBehalf: ME, nature: 'approbation' })},
        ${row({ outil: 'vigie', id: 'action:3', person: OTHER })}
      ) v(outil, tache_id, nature, type, type_libelle, type_libelle_en, objet_ref, titre, personne_id, pour_le_compte_de, etat, resultat, echeance, priorite, actions, decision_a_distance, sensible, projet, site, filiale, lien, version, cree_le, maj_le);
      create view matrix.pub_taches_sources as select * from (values ('codex', 'illisible', now(), 'x'), ('keystone', 'ok', now(), null)) v(outil, etat, verifie_le, message);
      grant select on matrix.pub_taches, matrix.pub_taches_sources to ${t.role};`);
    const r = await readSuiteTasks(t.db, { mode: 'views', personId: ME, today: TODAY });
    expect(r.rows.map((x) => `${x.outil}:${x.tache_id}`).sort()).toEqual(['codex:step:2', 'keystone:activity:1']);
    expect(r.unavailable).toEqual(['codex']);
    expect(baseCounts(r.rows)).toEqual({ tasks: 1, approvals: 1 });
    const other = await readSuiteTasks(t.db, { mode: 'views', personId: OTHER, today: TODAY });
    expect(other.rows.map((x) => x.tache_id).sort()).toEqual(['action:3', 'step:2']);
  });

  it('Arche’s own tasks of a project lead: approvals and actions of the CAPEX, opening in Arche', async () => {
    const p = DEMO_PEOPLE.find((x) => x.key === 'project_lead')!;
    const a = (await accountByEmail(p.email, DEMO_TODAY_ISO))!;
    const rows = await ownTasks(t.db, viewerOfAccount(a, a.roles[0], true), ME);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(rowProblems(r), r.tache_id).toEqual([]);
      expect(r.outil).toBe('arche');
      expect(r.personne_id).toBe(ME);
    }
    expect(new Set(rows.map((r) => r.tache_id)).size).toBe(rows.length);
  });
});
