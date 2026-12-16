'use client';
// Sidebar, rendered with Norma's common shell (norma/charte/COQUE.md § 2: brand, ⌘K page search right under it, the common
// block of the suite — `BaseNav`, § 2 bis: Home, My tasks, My approvals, My CAPEX, Portfolio, badges counting the person's open
// tasks and approvals in the whole suite —, then the sections). Norma 3.4 (§ 2 quater, owner 16 Dec 2026): a one-level bar,
// one icon per section — Group, Subsidiary (the subsidiary selector at the head of its flyout / accordion), CAPEX (a single
// entry opening the CAPEX of the URL, else the last one used — cookie arche-capex —: its pages are the tabs of the CAPEX
// pages, the CAPEX switcher is in their page header), Administration. At the bottom the person alone: the "View as" switcher
// (demo mode) or the account menu (Entra mode). Neither the language nor the display is here: the pair is the last element
// of every page header and of the top bar.
import { Buildings, CaretDown, CaretUpDown, Check, Eye, Factory, Globe, SignOut } from '@phosphor-icons/react/dist/ssr';
import type { Icon } from '@phosphor-icons/react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { cx } from '@norma/charte/ds/cx';
import { BaseNav, BASE_ICONS } from '@norma/charte/ds/BaseNav';
import { RailSection, RailSections } from '@norma/charte/ds/RailNav';
import { NavEntry, PageSearch, Sidebar as CoqueSidebar, type PageHit } from '@norma/charte/ds/Sidebar';
import { ROLE_LABEL, type RoleKey } from '@/config/roles';
import { ADMIN_ICON, SCREEN_ICONS } from '@/config/screen-icons';
import { AUTH_PATHS } from '@/domain/auth';
import { useI18n } from '@/i18n/client';
import { setSubsidiary, setViewAs, switchRole } from '@/server/actions/preferences';
import type { CapexOption } from './capex-switcher';
import { baseNavOptions, buildNav, type NavSection as NavSectionModel } from './nav-model';
import picker from './picker.module.css';
import styles from './sidebar.module.css';
import { ToolLogo } from '@norma/charte/ds/ToolLogo';

export interface SidebarPersona {
  role: RoleKey;
  name: string;
  initials: string;
}

export interface SidebarAccount {
  name: string;
  initials: string;
  role: RoleKey;
  roles: RoleKey[];
}

export type { CapexOption } from './capex-switcher';

export interface SidebarProps {
  role: RoleKey;
  /** Demo mode: one persona per profile. */
  personas: SidebarPersona[];
  /** Entra mode: the signed-in user. */
  account: SidebarAccount | null;
  /** The CAPEX the viewer sees. */
  capex: CapexOption[];
  /** Last CAPEX used (cookie arche-capex), if still visible. */
  lastCapex: string | null;
  /** Subsidiaries of the "Subsidiary portfolio" selector and the one chosen (cookie arche-subsidiary). */
  subsidiaries: { code: string; name: string }[];
  subsidiary: string | null;
  /** Open tasks and approvals of the person in the whole suite (badges of the common block, `baseCounts`). */
  counts: { tasks?: number; approvals?: number };
}

const YEAR = 60 * 60 * 24 * 365;
const setCookie = (name: string, value: string) => {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${YEAR}; samesite=lax`;
};

/** Closes a popover on an outside click and on Escape. */
function useDismiss(open: boolean, setOpen: (v: boolean) => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen]);
  return ref;
}

/** Icon of each section in the one-level bar (Norma 3.4: an icon is required, the rail shows only icons). */
const SECTION_ICONS: Record<NavSectionModel['key'], Icon> = { group: Globe, subsidiary: Buildings, capex: Factory, admin: ADMIN_ICON };

export function Sidebar({ role, personas, account, capex, lastCapex, subsidiaries, subsidiary, counts }: SidebarProps) {
  const { t } = useI18n();
  const pathname = usePathname();
  const known = new Set(capex.map((c) => c.code));
  // Without a CAPEX in the URL: the last one used, else the viewer's first own CAPEX, else the first one they see.
  const fallback = (lastCapex && known.has(lastCapex) ? lastCapex : null) ?? capex.find((c) => c.mine)?.code ?? capex[0]?.code ?? null;
  const nav = buildNav(role, pathname, fallback, counts);

  // The CAPEX of the URL becomes the last one used.
  useEffect(() => {
    if (nav.capex && known.has(nav.capex) && nav.capex !== lastCapex) setCookie('arche-capex', nav.capex);
  });

  // Every page the viewer may open, for the ⌘K page search (labels translated; a CAPEX screen needs a chosen CAPEX): the
  // pages that left the bar (the CAPEX tabs) stay found here.
  const pages = useMemo<PageHit[]>(
    () => [
      ...nav.base.map((e) => ({ href: e.href, label: t(e.label), icon: BASE_ICONS[e.icon], badge: e.badge || undefined })),
      ...nav.sections.flatMap((s) => s.groups.flatMap((g) => g.entries.map((e) => ({ e, section: s.label }))))
        .filter(({ e }) => e.href)
        .map(({ e, section }) => ({ href: e.href!, label: t(e.label), section: t(section), icon: SCREEN_ICONS[e.id] ?? Eye })),
    ],
    [nav, t],
  );

  return (
    <CoqueSidebar name="Arche" logo={<ToolLogo code="arche" />} footer={account ? <AccountMenu account={account} /> : <ViewAs role={role} personas={personas} />}>
      <PageSearch pages={pages}>
        <BaseNav tool="arche" {...baseNavOptions(role, counts)} />
        <RailSections>
          {nav.sections.map((sec) =>
            sec.key === 'capex' ? (
              // A single page in the bar: the current CAPEX's overview; its pages are the tabs of the CAPEX pages.
              <NavEntry key={sec.key} href={nav.capexHref} label={t(sec.label)} icon={SECTION_ICONS.capex} active={sec.active} />
            ) : (
              <RailSection
                key={sec.key}
                label={t(sec.label)}
                icon={SECTION_ICONS[sec.key]}
                active={sec.active}
                before={sec.key === 'subsidiary' && subsidiaries.length > 0 ? <SubsidiarySwitcher options={subsidiaries} current={subsidiary} /> : undefined}
              >
                {sec.groups.flatMap((g) => g.entries).map((n) => (
                  <NavEntry key={n.id} href={n.href!} label={t(n.label)} icon={SCREEN_ICONS[n.id] ?? Eye} active={n.active} item />
                ))}
              </RailSection>
            ),
          )}
        </RailSections>
      </PageSearch>
    </CoqueSidebar>
  );
}

/** Subsidiary of the "Subsidiary portfolio" pages (register, subsidiary portfolio, opening a CAPEX). */
function SubsidiarySwitcher({ options, current }: { options: { code: string; name: string }[]; current: string | null }) {
  const { t } = useI18n();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const cur = options.find((o) => o.code === current) ?? options[0];
  return (
    <div className={styles.capexPick} title={`${cur.code} · ${cur.name}`}>
      <div className={styles.capexBtn}>
        <Buildings size={14} className={picker.accentIcon} />
        <span className={styles.capexWho}>
          <span className={styles.capexCode}>{cur.code}</span>
          <span className={styles.capexTitle}>{cur.name}</span>
        </span>
        <CaretDown size={12} className={picker.mutedIcon} />
      </div>
      <select
        className={styles.subSelect}
        value={cur.code}
        aria-label={t('Subsidiary')}
        onChange={(e) => {
          const code = e.target.value;
          startTransition(async () => {
            await setSubsidiary(code);
            router.refresh();
          });
        }}
      >
        {options.map((o) => (
          <option key={o.code} value={o.code}>{`${o.code} · ${o.name}`}</option>
        ))}
      </select>
    </div>
  );
}

/** "View as" profile switcher of the demo mode. */
function ViewAs({ role, personas }: { role: RoleKey; personas: SidebarPersona[] }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();
  const ref = useDismiss(open, setOpen);
  const viewer = personas.find((p) => p.role === role) ?? personas[0];
  if (!viewer) return null;
  return (
    <div ref={ref}>
      {open && (
        <div className={cx('elev-md', styles.menu)} role="menu">
          <div className={styles.menuHead}>{t('View as')}</div>
          {personas.map((p) => (
            <button
              key={p.role}
              type="button"
              role="menuitemradio"
              aria-checked={p.role === role}
              className={cx(styles.persona, p.role === role && styles.personaOn)}
              onClick={() => {
                setOpen(false);
                startTransition(async () => {
                  await setViewAs(p.role);
                });
              }}
            >
              <span className={styles.avatarSm}>{p.initials}</span>
              <span className="coque-who">
                <span className={styles.whoName}>{p.name}</span>
                <span className="coque-who-role">{t(ROLE_LABEL[p.role])}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      <button type="button" className="coque-user" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}>
        <div className="coque-avatar">{viewer.initials}</div>
        <div className="coque-who">
          <span className="coque-who-name">{viewer.name}</span>
          <span className="coque-who-role">{t(ROLE_LABEL[viewer.role])}</span>
        </div>
        <CaretUpDown className="coque-user-caret" aria-hidden />
      </button>
    </div>
  );
}

/** Account menu of the signed-in user: active role among the roles held, sign out. */
function AccountMenu({ account }: { account: SidebarAccount }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();
  const ref = useDismiss(open, setOpen);
  return (
    <div ref={ref}>
      {open && (
        <div className={cx('elev-md', styles.menu)} role="menu">
          {account.roles.length > 1 && <div className={styles.menuHead}>{t('Active role')}</div>}
          {account.roles.length > 1 &&
            account.roles.map((r) => (
              <button
                key={r}
                type="button"
                role="menuitemradio"
                aria-checked={r === account.role}
                className={cx(styles.persona, r === account.role && styles.personaOn)}
                onClick={() => {
                  setOpen(false);
                  startTransition(async () => {
                    await switchRole(r);
                  });
                }}
              >
                <span className="coque-who">
                  <span className={styles.whoName}>{t(ROLE_LABEL[r])}</span>
                </span>
                {r === account.role && <Check size={14} className={styles.roleCheck} />}
              </button>
            ))}
          {account.roles.length > 1 && <div className={styles.menuSep} />}
          <form method="post" action={AUTH_PATHS.signOut} className={styles.signOutForm}>
            <button type="submit" className={styles.persona}>
              <SignOut size={14} />
              <span className={styles.whoName}>{t('Sign out')}</span>
            </button>
          </form>
        </div>
      )}
      <button type="button" className="coque-user" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}>
        <div className="coque-avatar">{account.initials}</div>
        <div className="coque-who">
          <span className="coque-who-name">{account.name}</span>
          <span className="coque-who-role">{t(ROLE_LABEL[account.role])}</span>
        </div>
        <CaretUpDown className="coque-user-caret" aria-hidden />
      </button>
    </div>
  );
}
