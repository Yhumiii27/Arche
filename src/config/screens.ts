// Screen registry (docs/spec/08-ecrans.md): id, route, title (EN source string), section of the sidebar, the profiles that
// see it, and whether it is built yet (a screen not built opens the "coming soon" page). Pure: no component, no server
// import, so server code, the proxy and scripts can load it. Icons are in ./screen-icons.ts.
import type { RoleKey } from './roles';

export type ScreenId =
  | 'home' | 'tasks' | 'approvals' | 'my-capex' | 'capex-list' | 'map' | 'portfolio' | 'copil' | 'rex' | 'kpi' | 'envelopes' | 'scenarios' | 'subsidiary-portfolio' | 'ideas' | 'sage' | 'capex-open'
  | 'capex-overview' | 'capex-actions' | 'capex-gates' | 'capex-dossiers' | 'capex-budget' | 'capex-execution' | 'capex-changes' | 'capex-schedule' | 'capex-machines'
  | 'capex-pack' | 'capex-permits' | 'capex-safety' | 'capex-risks' | 'capex-governance' | 'capex-rampup' | 'capex-benefits' | 'capex-journal'
  | 'admin-org' | 'admin-users' | 'admin-model' | 'admin-delegation' | 'admin-designer' | 'admin-connectors' | 'admin-api';

/** Sidebar sections (owner, 24 Oct 2026; one-level bar of Norma 3.4, 16 Dec 2026): Group, Subsidiary (subsidiary selector
 * at the head of its flyout), CAPEX (one icon opening the current CAPEX; its pages are the tabs of the CAPEX pages, the CAPEX
 * switcher in their page header), Administration. `fixed`: the common block of the suite (Norma 2.4, COQUE.md § 2 bis: Home,
 * My tasks, My approvals, then Arche's two entries My CAPEX and Portfolio), rendered by the charter's `BaseNav`. */
export type Section = 'fixed' | 'group' | 'subsidiary' | 'capex' | 'admin';

export interface ScreenDef {
  id: ScreenId;
  /** Route pattern; `[code]` is the CAPEX code. */
  path: string;
  title: string;
  section: Section;
  /** Theme of the entry within its section (EN source string): the sidebar groups the entries by theme. */
  group?: string;
  /** Profiles that see it; the others get "outside my workspace" (read-only) or nothing (§2 of spec 08). */
  roles: readonly RoleKey[] | 'all';
  /** Delivery that builds it (docs/PLAN.md). */
  delivery: 'L1' | 'L2' | 'L3' | 'L4' | 'L5' | 'L6' | 'P' | 'L7';
}

// The administrator reads every business screen (owner, 24 Oct 2026, revising N-4); its writes stay refused by canDo.
const BUSINESS: readonly RoleKey[] = ['admin', 'ceo', 'dir_ig', 'group_cfo', 'group_hse', 'copil_member', 'zone_director', 'sponsor', 'project_lead', 'controller', 'co_dig', 'engineering_pmo', 'expert'];
const STEERING: readonly RoleKey[] = ['admin', 'ceo', 'dir_ig', 'group_cfo', 'group_hse', 'copil_member', 'zone_director', 'sponsor', 'project_lead', 'controller', 'co_dig', 'engineering_pmo'];

export const SCREENS: readonly ScreenDef[] = [
  { id: 'home', path: '/', title: 'Home', section: 'fixed', roles: 'all', delivery: 'L1' },
  { id: 'tasks', path: '/my/tasks', title: 'My tasks', section: 'fixed', roles: 'all', delivery: 'P' },
  { id: 'approvals', path: '/my/approvals', title: 'My approvals', section: 'fixed', roles: BUSINESS, delivery: 'L3' },
  { id: 'my-capex', path: '/my/capex', title: 'My CAPEX', section: 'fixed', roles: BUSINESS, delivery: 'P' },
  // « Portfolio » of the common block (Norma 2.4): the group portfolio, for the steering profiles only.
  { id: 'portfolio', path: '/portfolio', title: 'Group portfolio', section: 'fixed', roles: STEERING, delivery: 'L5' },
  { id: 'map', path: '/map', title: 'CAPEX map', section: 'group', roles: STEERING, delivery: 'L4' },
  { id: 'copil', path: '/copil', title: 'COPIL GPI', section: 'group', roles: ['admin', 'ceo', 'dir_ig', 'group_cfo', 'group_hse', 'copil_member', 'sponsor', 'project_lead'], delivery: 'L5' },
  { id: 'envelopes', path: '/envelopes', title: 'CAPEX envelopes', section: 'group', roles: ['admin', 'ceo', 'dir_ig', 'group_cfo', 'copil_member', 'zone_director', 'sponsor', 'controller'], delivery: 'L7' },
  { id: 'scenarios', path: '/scenarios', title: 'Portfolio scenarios', section: 'group', roles: ['admin', 'ceo', 'dir_ig', 'group_cfo', 'copil_member'], delivery: 'L7' },
  { id: 'kpi', path: '/kpi', title: 'DIG-PRODI objectives', section: 'group', roles: ['admin', 'ceo', 'dir_ig', 'group_cfo', 'copil_member'], delivery: 'P' },
  { id: 'rex', path: '/rex', title: 'Lessons learned library', section: 'group', roles: BUSINESS, delivery: 'L6' },
  { id: 'capex-list', path: '/capex', title: 'CAPEX register', section: 'subsidiary', roles: STEERING, delivery: 'L1' },
  { id: 'subsidiary-portfolio', path: '/portfolio/subsidiary', title: 'Subsidiary portfolio', section: 'subsidiary', roles: STEERING, delivery: 'P' },
  { id: 'ideas', path: '/ideas', title: 'Investment ideas', section: 'subsidiary', roles: BUSINESS, delivery: 'L7' },
  { id: 'sage', path: '/sage', title: 'Sage import', section: 'subsidiary', roles: ['admin', 'group_cfo', 'controller'], delivery: 'L7' },
  { id: 'capex-open', path: '/open', title: 'Open a CAPEX', section: 'subsidiary', roles: ['sponsor', 'project_lead'], delivery: 'P' },
  { id: 'capex-overview', path: '/capex/[code]', title: 'CAPEX overview', section: 'capex', group: 'DIG-PRODI cycle', roles: BUSINESS, delivery: 'L1' },
  { id: 'capex-actions', path: '/capex/[code]/actions', title: 'Action plan', section: 'capex', group: 'DIG-PRODI cycle', roles: BUSINESS, delivery: 'P' },
  { id: 'capex-gates', path: '/capex/[code]/gates', title: 'Gates & circuits', section: 'capex', group: 'DIG-PRODI cycle', roles: BUSINESS, delivery: 'L3' },
  { id: 'capex-dossiers', path: '/capex/[code]/dossiers', title: 'Living dossiers', section: 'capex', group: 'DIG-PRODI cycle', roles: BUSINESS, delivery: 'L3' },
  { id: 'capex-budget', path: '/capex/[code]/budget', title: 'Budget & business plan', section: 'capex', group: 'Budget and decisions', roles: BUSINESS, delivery: 'L2' },
  { id: 'capex-changes', path: '/capex/[code]/changes', title: 'Management of change', section: 'capex', group: 'Budget and decisions', roles: BUSINESS, delivery: 'L3' },
  { id: 'capex-governance', path: '/capex/[code]/governance', title: 'Governance', section: 'capex', group: 'Budget and decisions', roles: BUSINESS, delivery: 'L2' },
  { id: 'capex-schedule', path: '/capex/[code]/schedule', title: 'WBS & Gantt', section: 'capex', group: 'Delivery', roles: BUSINESS, delivery: 'P' },
  { id: 'capex-machines', path: '/capex/[code]/machines', title: 'Machine needs', section: 'capex', group: 'Delivery', roles: BUSINESS, delivery: 'L4' },
  { id: 'capex-pack', path: '/capex/[code]/pack', title: 'Engineering pack', section: 'capex', group: 'Delivery', roles: BUSINESS, delivery: 'L5' },
  { id: 'capex-permits', path: '/capex/[code]/permits', title: 'Permits', section: 'capex', group: 'Delivery', roles: BUSINESS, delivery: 'L5' },
  { id: 'capex-execution', path: '/capex/[code]/execution', title: 'Execution', section: 'capex', group: 'Delivery', roles: BUSINESS, delivery: 'L5' },
  { id: 'capex-risks', path: '/capex/[code]/risks', title: 'Risks', section: 'capex', group: 'Risks and safety', roles: BUSINESS, delivery: 'L2' },
  { id: 'capex-safety', path: '/capex/[code]/safety', title: 'Safety milestones', section: 'capex', group: 'Risks and safety', roles: BUSINESS, delivery: 'L5' },
  { id: 'capex-rampup', path: '/capex/[code]/rampup', title: 'Ramp-up', section: 'capex', group: 'Start-up and traceability', roles: BUSINESS, delivery: 'L6' },
  { id: 'capex-benefits', path: '/capex/[code]/benefits', title: 'Benefits & post-audit', section: 'capex', group: 'Start-up and traceability', roles: BUSINESS, delivery: 'L7' },
  { id: 'capex-journal', path: '/capex/[code]/journal', title: 'Journal', section: 'capex', group: 'Start-up and traceability', roles: BUSINESS, delivery: 'L2' },
  { id: 'admin-org', path: '/admin/organisation', title: 'Subsidiaries, sites, zones', section: 'admin', group: 'Reference data', roles: ['admin', 'group_cfo'], delivery: 'L1' },
  { id: 'admin-users', path: '/admin/users', title: 'Users & roles', section: 'admin', group: 'Access', roles: ['admin'], delivery: 'L1' },
  { id: 'admin-model', path: '/admin/model', title: 'DIG-PRODI model', section: 'admin', group: 'Method', roles: ['admin', 'group_hse'], delivery: 'L2' },
  { id: 'admin-delegation', path: '/admin/delegation', title: 'Delegation matrix', section: 'admin', group: 'Method', roles: ['admin'], delivery: 'L3' },
  { id: 'admin-designer', path: '/admin/designer', title: 'Dossiers and circuits designer', section: 'admin', group: 'Method', roles: ['admin', 'dir_ig'], delivery: 'L7' },
  { id: 'admin-connectors', path: '/admin/connectors', title: 'Connectors', section: 'admin', group: 'Integrations', roles: ['admin'], delivery: 'L4' },
  { id: 'admin-api', path: '/admin/api', title: 'API and webhooks', section: 'admin', group: 'Integrations', roles: ['admin'], delivery: 'L7' },
];

export const SCREEN_BY_ID = Object.fromEntries(SCREENS.map((s) => [s.id, s])) as Record<ScreenId, ScreenDef>;

/** Section titles (EN source strings). */
export const SECTION_LABEL: Record<Exclude<Section, 'fixed'>, string> = {
  group: 'Group',
  subsidiary: 'Subsidiary',
  capex: 'CAPEX',
  admin: 'Administration',
};

/** Screens built (deliveries 1 to 6 and the pilot: every screen of the registry). */
export const BUILT: ReadonlySet<ScreenId> = new Set(SCREENS.map((s) => s.id));

/** True when the profile has the screen in its workspace. */
export function canSee(role: RoleKey, id: ScreenId): boolean {
  const r = SCREEN_BY_ID[id].roles;
  return r === 'all' || r.includes(role);
}

/** The URL of a screen (`code` for the CAPEX screens). */
export function screenHref(id: ScreenId, params: { code?: string } = {}): string {
  const p = SCREEN_BY_ID[id].path;
  if (!p.includes('[code]')) return p;
  if (!params.code) throw new Error(`screenHref(${id}) needs a CAPEX code`);
  return p.replace('[code]', encodeURIComponent(params.code));
}

/** The screen a path shows (most specific pattern first), or null. */
export function matchScreen(pathname: string): ScreenDef | null {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const byLength = [...SCREENS].sort((a, b) => b.path.length - a.path.length);
  for (const s of byLength) {
    const re = new RegExp('^' + s.path.replace(/\[code\]/, '[^/]+').replace(/\//g, '\\/') + '(\\/.*)?$');
    if (s.path === '/' ? clean === '/' : re.test(clean)) return s;
  }
  return null;
}
