// A frozen dossier version never changes (delivery 3), and the database says so too (trigger, migration 0039): once a version
// has left the draft state its content, computed values, completeness, SHA-256 and freezing record are refused, as are its
// return to draft, a second Codex deposit, its deletion (also by cascade) and TRUNCATE. The cycle's own writes still pass:
// the state (approved / rejected / superseded), row_version and the first Codex deposit. A draft stays free.
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testDatabase, type TestDatabase } from '@/test/db';

let t: TestDatabase;
beforeAll(async () => {
  t = await testDatabase();
});
afterAll(() => t.close());

const refused = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return String((e as { cause?: { message?: string } }).cause?.message ?? (e as Error).message);
  }
  throw new Error('expected a refusal');
};
type Row = { id: string; dossier_id: string; state: string; content_hash: string | null; row_version: number; codex_document_id: string | null };
const rows = async (where: ReturnType<typeof sql>) => (await t.db.execute(sql`select id, dossier_id, state, content_hash, row_version, codex_document_id from arche.dossier_versions where ${where} order by number`)).rows as Row[];
const one = async (id: string) => (await rows(sql`id = ${id}`))[0];

describe('dossier_versions: a frozen version is immutable in the database', () => {
  it('refuses every change of the content and the freezing record of a frozen version', async () => {
    const [v] = await rows(sql`state = 'frozen' and codex_document_id is null`);
    expect(v).toBeDefined();
    const id = v.id;
    for (const set of [
      sql`content = '{}'::jsonb`,
      sql`computed = '{}'::jsonb`,
      sql`completeness_pct = 1`,
      sql`content_hash = ${'0'.repeat(64)}`,
      sql`frozen_at = now()`,
      sql`frozen_by_name = 'Someone else'`,
      sql`frozen_by_user_id = null`,
      sql`number = number + 100`,
      sql`created_by_name = 'Someone else'`,
      sql`template_version = 7`,
      sql`created_at = now()`,
      sql`state = 'draft'`,
    ]) {
      expect(await refused(t.db.execute(sql`update arche.dossier_versions set ${set} where id = ${id}`))).toMatch(/is frozen \(frozen\), its content is immutable/);
    }
    expect(await one(id)).toEqual(v);
  });

  it('refuses its deletion, directly or through its dossier, and TRUNCATE', async () => {
    const [v] = await rows(sql`state in ('frozen', 'approved')`);
    expect(await refused(t.db.execute(sql`delete from arche.dossier_versions where id = ${v.id}`))).toMatch(/its deletion is refused/);
    expect(await refused(t.db.execute(sql`delete from arche.dossiers where id = ${v.dossier_id}`))).toMatch(/its deletion is refused/);
    expect(await refused(t.db.execute(sql`truncate arche.dossier_versions cascade`))).toMatch(/TRUNCATE refused/);
    expect(await one(v.id)).toBeDefined();
  });

  it('lets the cycle move its state and record its first Codex deposit, once', async () => {
    const [v] = await rows(sql`state = 'frozen' and codex_document_id is null`);
    await t.db.execute(sql`update arche.dossier_versions set codex_document_id = 'NOT-DIR-0099', codex_deposited_at = now(), codex_deposited_by_name = 'Leïla Haddad', updated_at = now() where id = ${v.id}`);
    expect(await refused(t.db.execute(sql`update arche.dossier_versions set codex_document_id = 'NOT-DIR-0100' where id = ${v.id}`))).toMatch(/already deposited in Codex/);
    expect(await refused(t.db.execute(sql`update arche.dossier_versions set codex_deposited_by_name = 'Someone else' where id = ${v.id}`))).toMatch(/already deposited in Codex/);
    await t.db.execute(sql`update arche.dossier_versions set state = 'approved', updated_at = now() where id = ${v.id}`);
    await t.db.execute(sql`update arche.dossier_versions set state = 'superseded', updated_at = now() where id = ${v.id}`);
    const after = await one(v.id);
    expect(after).toMatchObject({ state: 'superseded', content_hash: v.content_hash, codex_document_id: 'NOT-DIR-0099', row_version: v.row_version + 3 });
    // Superseded is not a draft: still immutable.
    expect(await refused(t.db.execute(sql`update arche.dossier_versions set content = '{}'::jsonb where id = ${v.id}`))).toMatch(/is frozen \(superseded\)/);
  });

  it('leaves a draft free: edited, frozen, deleted', async () => {
    const [d] = await rows(sql`state = 'draft'`);
    expect(d).toBeDefined();
    await t.db.execute(sql`update arche.dossier_versions set completeness_pct = 42, content = content where id = ${d.id}`);
    await t.db.execute(sql`delete from arche.dossier_versions where id = ${d.id}`);
    expect(await one(d.id)).toBeUndefined();
  });

  it('arche.pub_editer (M-19) opens no dossier table', async () => {
    const [v] = await rows(sql`state in ('frozen', 'approved')`);
    expect(await refused(t.db.execute(sql`select arche.pub_editer('dossier_versions', 'corriger', ${JSON.stringify({ id: v.id })}::jsonb, '{"content":{}}'::jsonb, 'Arche administrator', 'Correction demandée par la filiale')`)))
      .toMatch(/n'est pas modifiable depuis Matrix/);
  });
});
