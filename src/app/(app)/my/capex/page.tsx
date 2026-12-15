// My CAPEX (Norma 2.4, norma/charte/COQUE.md § 2 bis.3: Arche's first entry of the common block): the CAPEX in progress the
// viewer is named on (sponsor, project lead, team), with their DIG-PRODI phase, next gate and its target decision, budget
// (BAC) and actual cost, and their alerts. Read through the visibility filter of the data layer.
import Link from 'next/link';
import { EmptyState } from '@/components/app/EmptyState';
import { SectionCard } from '@/components/app/SectionCard';
import { PageHeader } from '@/components/app/shell/page-header';
import { Table, Td, Th } from '@norma/charte/ds/Table';
import { Tag } from '@norma/charte/ds/Tag';
import { canSee, screenHref } from '@/config/screens';
import { PHASE_LABEL, STATUS_LABEL, labelOf } from '@/domain/capex-labels';
import { GATE_LABEL } from '@/domain/lifecycle';
import { dataText } from '@/i18n/data-text';
import { fmtDate, fmtKeur } from '@/lib/format';
import { isMine } from '@/server/dal/capex';
import { alertsForViewer } from '@/server/dal/governance';
import { getI18n, getViewer } from '@/server/session';

export default async function MyCapexPage() {
  const [{ t, lang }, viewer] = await Promise.all([getI18n(), getViewer()]);
  const { rows } = await alertsForViewer(viewer, (c) => isMine(viewer, c));
  const open = canSee(viewer.role, 'capex-overview');
  return (
    <>
      <PageHeader screen="my-capex" />
      <SectionCard title={t('CAPEX I am named on')} hint={t('Sponsor, project lead or team member; CAPEX in progress')} scroll>
        {rows.length ? (
          <Table>
            <thead>
              <tr>
                <Th>{t('CAPEX')}</Th>
                <Th>{t('Phase')}</Th>
                <Th>{t('Next gate')}</Th>
                <Th>{t('Target decision')}</Th>
                <Th align="right">{t('Budget')}</Th>
                <Th align="right">{t('Actual cost')}</Th>
                <Th>{t('Alerts')}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const alerts = r.dash.alerts.filter((a) => a.level === 'alert').length;
                return (
                  <tr key={r.id}>
                    <Td>
                      {open ? <Link href={screenHref('capex-overview', { code: r.code })}>{r.code}</Link> : r.code}{' '}
                      <span className="text-muted">{dataText(r.title, lang)}</span>
                    </Td>
                    <Td nowrap>{r.status === 'active' ? t(labelOf(PHASE_LABEL, r.phase)) : t(labelOf(STATUS_LABEL, r.status))}</Td>
                    <Td nowrap>{r.dash.nextGate ? `${r.dash.nextGate} · ${t(GATE_LABEL[r.dash.nextGate])}` : '—'}</Td>
                    <Td nowrap>
                      {r.dash.running?.targetOn ? fmtDate(r.dash.running.targetOn, lang) : '—'}
                      {r.dash.running?.late && <> <Tag tone="accent" size="xs">{t('Late')}</Tag></>}
                    </Td>
                    <Td align="right" nowrap>{r.dash.indicators.bacKeur ? fmtKeur(r.dash.indicators.bacKeur, lang) : '—'}</Td>
                    <Td align="right" nowrap>{r.dash.indicators.acKeur ? fmtKeur(r.dash.indicators.acKeur, lang) : '—'}</Td>
                    <Td nowrap>{alerts ? <Tag tone="accent" size="xs">{`${alerts} ${t('alerts')}`}</Tag> : r.dash.alerts.length ? <Tag tone="outline" size="xs">{`${r.dash.alerts.length} ${t('to watch')}`}</Tag> : '—'}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : (
          <EmptyState>{t('You are named on no CAPEX in progress.')}</EmptyState>
        )}
      </SectionCard>
    </>
  );
}
