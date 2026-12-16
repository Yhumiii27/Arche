import { describe, expect, it } from 'vitest';
import { baseNavProblems } from '@norma/charte/ds/base-nav';
import { railProblem, railRows } from '@norma/charte/ds/coque-rules';
import { ROLE_KEYS } from '@/config/roles';
import { buildNav, capexCodeOf, capexTabs, railShape, swapCapexInPath } from './nav-model';

const ids = (s: { groups: { entries: { id: string }[] }[] }) => s.groups.flatMap((g) => g.entries.map((e) => e.id));

describe('sidebar model', () => {
  it('a subsidiary project lead: group portfolio, subsidiary portfolio and steering of the CAPEX, no administration', () => {
    const home = buildNav('project_lead', '/');
    expect(home.base.map((e) => e.id)).toEqual(['home', 'tasks', 'approvals', 'mycapex', 'portfolio']);
    expect(baseNavProblems(home.base)).toEqual([]);
    expect(home.sections.map((s) => s.key)).toEqual(['group', 'subsidiary', 'capex']);
    // The group portfolio is the common block's « Portfolio »: not listed twice.
    expect(ids(home.sections[0])).toEqual(['map', 'copil', 'rex']);
    expect(ids(home.sections[1])).toEqual(['capex-list', 'subsidiary-portfolio', 'ideas', 'capex-open']);
    expect(home.sections[2].groups.map((g) => g.label)).toEqual(['DIG-PRODI cycle', 'Budget and decisions', 'Delivery', 'Risks and safety', 'Start-up and traceability']);
    // No CAPEX chosen yet: the CAPEX entries wait for one.
    expect(home.capex).toBeNull();
    expect(home.sections[2].groups[0].entries[0].href).toBeNull();
  });

  it('the CAPEX section follows the CAPEX of the URL, else the last one used', () => {
    const inCapex = buildNav('project_lead', '/capex/CPX-APM-2026-01/budget', 'CPX-SAI-2026-01');
    expect(inCapex.capex).toBe('CPX-APM-2026-01');
    const capex = inCapex.sections[2];
    expect(capex.active).toBe(true);
    expect(ids(capex)).toContain('capex-machines');
    expect(capex.groups.flatMap((g) => g.entries).find((e) => e.active)?.id).toBe('capex-budget');
    expect(capex.groups[0].entries[0].href).toBe('/capex/CPX-APM-2026-01');
    const elsewhere = buildNav('project_lead', '/map', 'CPX-SAI-2026-01');
    expect(elsewhere.sections[0].groups[0].entries.find((e) => e.active)?.id).toBe('map');
    expect(elsewhere.sections[2].groups[1].entries[0].href).toBe('/capex/CPX-SAI-2026-01/budget');
  });

  it('the administrator: every business section to read, and the administration by theme', () => {
    const nav = buildNav('admin', '/admin/users', null, { tasks: 3, approvals: 0 });
    expect(nav.base.map((e) => [e.id, e.href, e.badge ?? null])).toEqual([
      ['home', '/', null], ['tasks', '/my/tasks', 3], ['approvals', '/my/approvals', null], ['mycapex', '/my/capex', null], ['portfolio', '/portfolio', null],
    ]);
    expect(nav.sections.map((s) => s.key)).toEqual(['group', 'subsidiary', 'capex', 'admin']);
    const admin = nav.sections.find((s) => s.key === 'admin')!;
    expect(admin.groups.map((g) => g.label)).toEqual(['Reference data', 'Access', 'Method', 'Integrations']);
    expect(admin.groups.flatMap((g) => g.entries).find((e) => e.active)?.id).toBe('admin-users');
  });

  it('an expert: the three common entries and My CAPEX, without the steering Portfolio', () => {
    const nav = buildNav('expert', '/');
    expect(nav.base.map((e) => e.id)).toEqual(['home', 'tasks', 'approvals', 'mycapex']);
    expect(baseNavProblems(nav.base)).toEqual([]);
  });

  it('one-level bar (Norma 3.4): every profile fits the 1366 × 768 rail, the administrator on 10 rows', () => {
    for (const role of ROLE_KEYS) expect(railProblem(railShape(role)), role).toBeNull();
    expect(railRows(railShape('admin'))).toBe(10);
    expect(buildNav('admin', '/').sections.map((s) => s.label)).toEqual(['Group', 'Subsidiary', 'CAPEX', 'Administration']);
  });

  it('the CAPEX icon opens the current CAPEX, else My CAPEX; its pages are object tabs by theme', () => {
    expect(buildNav('project_lead', '/capex/CPX-APM-2026-01/risks').capexHref).toBe('/capex/CPX-APM-2026-01');
    expect(buildNav('project_lead', '/map').capexHref).toBe('/my/capex');
    const tabs = capexTabs('project_lead', 'CPX-APM-2026-01');
    expect(tabs.map((g) => [g.label, g.pages.length])).toEqual([
      ['DIG-PRODI cycle', 4], ['Budget and decisions', 3], ['Delivery', 5], ['Risks and safety', 2], ['Start-up and traceability', 3],
    ]);
    expect(tabs[0].pages[0].href).toBe('/capex/CPX-APM-2026-01');
    expect(tabs[1].pages[0]).toEqual({ href: '/capex/CPX-APM-2026-01/budget', label: 'Budget & business plan' });
  });

  it('reads and swaps the CAPEX code of a path', () => {
    expect(capexCodeOf('/capex/CPX-SAI-2026-01')).toBe('CPX-SAI-2026-01');
    expect(capexCodeOf('/capex')).toBeNull();
    expect(swapCapexInPath('/capex/CPX-APM-2026-01/budget', 'CPX-SAI-2026-01')).toBe('/capex/CPX-SAI-2026-01/budget');
    expect(swapCapexInPath('/map', 'CPX-SAI-2026-01')).toBe('/capex/CPX-SAI-2026-01');
  });
});
