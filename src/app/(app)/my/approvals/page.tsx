// My approvals (docs/spec/05 §6; Norma 2.4, norma/charte/COQUE.md § 2 bis.5): the decisions expected from the person in the
// whole suite (matrix.pub_taches) with Arche's own — circuit steps, budget versions to validate, typologies to confirm, changes
// to decide, post-audits —, plus those decided in the last seven days, rendered by the charter's `MyApprovals`. A decision is
// taken in its own tool (phase 1): an Arche approval opens its page in Arche. Then the absences and the notifications.
import { Callout } from '@/components/app/Callout';
import { EmptyState } from '@/components/app/EmptyState';
import { SectionCard } from '@/components/app/SectionCard';
import { PageHeader } from '@/components/app/shell/page-header';
import { Table, Td, Th } from '@norma/charte/ds/Table';
import { Tag } from '@norma/charte/ds/Tag';
import { fmtDate } from '@/lib/format';
import { ApprovalsView } from '@/features/tasks/views';
import { businessToday } from '@/server/clock';
import { allTasksOf } from '@/server/dal/tasks';
import { desc, eq } from 'drizzle-orm';
import { absentOn, MAIL_STATUS_LABEL, NOTICE_LABEL, type NoticeKind } from '@/domain/notify';
import { AbsenceForm, EndAbsenceButton } from '@/features/absences/forms';
import { getDb } from '@/server/db/client';
import { emailOutbox } from '@/server/db/schema';
import { absencesOf } from '@/server/dal/absences';
import { activeAccounts } from '@/server/dal/users';
import { getI18n, getViewer } from '@/server/session';

export default async function ApprovalsPage() {
  const [{ t, lang }, viewer, today] = await Promise.all([getI18n(), getViewer(), businessToday()]);
  const tasks = await allTasksOf(viewer, today);
  // Absences (AR-041): the viewer's, and those they cover as delegate; a delegate is an active person of the business.
  const db = await getDb();
  const [abs, people, mail] = await Promise.all([
    absencesOf(db, viewer.userId),
    activeAccounts(db, today),
    db.select().from(emailOutbox).where(eq(emailOutbox.userId, viewer.userId)).orderBy(desc(emailOutbox.createdAt)).limit(20),
  ]);
  const delegates = people.filter((p) => p.userId !== viewer.userId && p.roles.some((r) => r !== 'admin')).map((p) => ({ value: p.userId, label: p.displayName })).sort((a, b) => a.label.localeCompare(b.label));
  const current = abs.filter((a) => !a.cancelledAt && a.toOn >= today);
  return (
    <>
      <PageHeader screen="approvals" actions={<AbsenceForm delegates={delegates} today={today} />} />
      {tasks.simulated && <Callout variant="compact">{t('Tasks of the other tools simulated (demonstration data set)')}</Callout>}
      <ApprovalsView items={tasks.rows} today={today} unavailable={tasks.unavailable} />
      <SectionCard title={t('Absences')} hint={t('Your delegate receives your notifications and may act on your circuit steps over the days')} scroll>
        {current.length ? (
          <Table>
            <thead><tr><Th>{t('Absent')}</Th><Th>{t('From')}</Th><Th>{t('To')}</Th><Th>{t('Delegate')}</Th><Th>{t('Note')}</Th><Th /></tr></thead>
            <tbody>
              {current.map((a) => (
                <tr key={a.id}>
                  <Td>{a.userName} {absentOn(a, today) && <Tag tone="accent" size="xs">{t('In progress')}</Tag>}</Td>
                  <Td nowrap>{fmtDate(a.fromOn, lang)}</Td>
                  <Td nowrap>{fmtDate(a.toOn, lang)}</Td>
                  <Td>{a.delegateName}</Td>
                  <Td tone="secondary">{a.note ?? ''}</Td>
                  <Td align="right">{a.userId === viewer.userId && <EndAbsenceButton id={a.id} />}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState>{t('No absence declared.')}</EmptyState>
        )}
      </SectionCard>
      <SectionCard title={t('My notifications')} hint={t('The e-mails of the circuits sent to you (the 20 latest)')} scroll>
        {mail.length ? (
          <Table>
            <thead><tr><Th>{t('Date')}</Th><Th>{t('Kind')}</Th><Th>{t('Subject')}</Th><Th>{t('Status')}</Th></tr></thead>
            <tbody>
              {mail.map((m) => (
                <tr key={m.id}>
                  <Td nowrap>{fmtDate(m.createdAt, lang)}</Td>
                  <Td>{t(NOTICE_LABEL[m.kind as NoticeKind] ?? m.kind)}</Td>
                  <Td>{m.subject}</Td>
                  <Td tone="secondary">{t(MAIL_STATUS_LABEL[m.status])}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState>{t('No notification yet.')}</EmptyState>
        )}
      </SectionCard>
    </>
  );
}
