// The CAPEX a viewer sees, as options of the CAPEX switcher (page header of the CAPEX pages) and of the sidebar's fallback:
// labels already displayed (typed text shown as typed, phase or status translated). Read through the visibility filter.
import 'server-only';
import { cache } from 'react';
import { PHASE_LABEL, STATUS_LABEL, labelOf } from '@/domain/capex-labels';
import { dataText } from '@/i18n/data-text';
import { isMine, visibleCapex } from '@/server/dal/capex';
import { getI18n, getViewer } from '@/server/session';
import type { CapexOption } from './capex-switcher';

export const capexOptions = cache(async (): Promise<CapexOption[]> => {
  const [viewer, { t, lang }] = await Promise.all([getViewer(), getI18n()]);
  return (await visibleCapex(viewer)).map((c) => ({
    code: c.code,
    title: dataText(c.title, lang),
    sub: [c.subsidiaryCode, dataText(c.siteName, lang)].filter(Boolean).join(' · '),
    phase: c.status === 'active' ? t(labelOf(PHASE_LABEL, c.phase)) : t(labelOf(STATUS_LABEL, c.status)),
    mine: isMine(viewer, c),
  }));
});
