'use client';
// CAPEX switcher (Keystone's project switcher), in the page header of the CAPEX pages, right of the title (Norma 3.4,
// COQUE.md § 2 quater: the object's selector is in the page header, never in the bar): my CAPEX or my whole scope, search,
// the same page of the chosen CAPEX.
import { CaretDown, FolderOpen, MagnifyingGlass } from '@phosphor-icons/react/dist/ssr';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '@norma/charte/ds/cx';
import { Segmented } from '@norma/charte/ds/Segmented';
import { useI18n } from '@/i18n/client';
import { swapCapexInPath } from './nav-model';
import picker from './picker.module.css';
import styles from './sidebar.module.css';

/** A CAPEX of the switcher, labels already displayed (typed text shown as typed). */
export interface CapexOption {
  code: string;
  title: string;
  /** "APM · Kénitra plant". */
  sub: string;
  /** Translated phase or status. */
  phase: string;
  /** On the viewer's own CAPEX (named on it, sponsor or lead). */
  mine: boolean;
}

export function CapexSwitcher({ options, current }: { options: CapexOption[]; current: string | null }) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const mineCount = options.filter((o) => o.mine).length;
  const [scope, setScope] = useState<'mine' | 'all'>(mineCount ? 'mine' : 'all');
  const [q, setQ] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<CSSProperties>({});
  // The menu is wider than the sidebar: it opens in a layer of the page, next to the button.
  useEffect(() => {
    if (!open) return;
    const r = ref.current?.getBoundingClientRect();
    if (r) setPos({ position: 'fixed', top: r.bottom + 4, left: r.left, width: 440, maxHeight: `calc(100vh - ${Math.round(r.bottom) + 16}px)`, overflow: 'auto' });
    const onDown = (e: MouseEvent) => {
      const n = e.target as Node;
      if (!ref.current?.contains(n) && !menuRef.current?.contains(n)) setOpen(false);
    };
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const cur = options.find((o) => o.code === current) ?? null;
  const query = q.trim().toLowerCase();
  const shown = options.filter((o) => (query ? `${o.code} ${o.title} ${o.sub}`.toLowerCase().includes(query) : scope === 'all' || o.mine));
  const pick = (code: string) => {
    setOpen(false);
    setQ('');
    if (code !== current) router.push(swapCapexInPath(pathname, code));
  };
  return (
    <div ref={ref} className={cx(styles.capexPick, styles.headerPick)}>
      <button type="button" className={styles.capexBtn} onClick={() => setOpen((o) => !o)} aria-haspopup="true" aria-expanded={open} title={cur ? `${cur.code} · ${cur.title}` : t('Choose a CAPEX')}>
        <FolderOpen size={14} className={picker.accentIcon} />
        <span className={styles.capexWho}>
          <span className={styles.capexCode}>{cur ? cur.code : t('Choose a CAPEX')}</span>
          {cur && <span className={styles.capexTitle}>{cur.title}</span>}
        </span>
        <CaretDown size={12} className={picker.mutedIcon} />
      </button>
      {open &&
        createPortal(
        <div ref={menuRef} className={cx('elev-md', picker.pickMenu, styles.capexMenu)} style={pos}>
          <div className={picker.menuHead}>{t('Switch CAPEX')}</div>
          {mineCount > 0 && (
            <Segmented
              className={picker.pickSeg}
              fullWidth
              value={scope}
              onChange={(v) => {
                setScope(v);
                setQ('');
              }}
              options={[
                { value: 'mine' as const, label: t('My CAPEX'), count: mineCount },
                { value: 'all' as const, label: t('My whole scope'), count: options.length },
              ]}
            />
          )}
          <div className={picker.pickSearch}>
            <MagnifyingGlass size={13} className={picker.pickSearchIcon} />
            <input className={cx('input', picker.pickInput)} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Search a code or a title…')} aria-label={t('Search a code or a title…')} autoFocus />
          </div>
          {shown.map((o) => (
            <button key={o.code} type="button" aria-current={o.code === current ? 'true' : undefined} className={cx(picker.pickOpt, o.code === current && picker.pickOptOn)} onClick={() => pick(o.code)}>
              <span className={picker.stack}>
                <span className={picker.ellipsis}>{`${o.code} · ${o.title}`}</span>
                <span className={picker.optSub}>{o.sub}</span>
              </span>
              <span className={picker.optRight}>
                <span className="tag tag-neutral">{o.phase}</span>
              </span>
            </button>
          ))}
          {!shown.length && <span className={picker.menuEmpty}>{t('No CAPEX in this scope')}</span>}
        </div>,
          document.body,
        )}
    </div>
  );
}

