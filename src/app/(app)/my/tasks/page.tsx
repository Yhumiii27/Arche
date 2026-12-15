// My tasks (Norma 2.4, norma/charte/COQUE.md § 2 bis.4): every task and approval of the person in the whole suite — list, board,
// calendar — read in matrix.pub_taches, with Arche's own (approvals of the circuits and budgets, actions of the CAPEX action
// plans; formerly « My actions » on Home) always shown. Tabs « Whole suite » / « This tool » (TA-15). Phase 1 of the contract:
// a task opens in its own tool, where it is done.
import { FilterBar } from '@norma/charte/ds/FilterBar';
import { Segmented } from '@norma/charte/ds/Segmented';
import { TASK_VIEWS, type CalendarMode, type TaskView } from '@norma/charte/ds/task-rules';
import { Callout } from '@/components/app/Callout';
import { PageHeader } from '@/components/app/shell/page-header';
import { tasksHref, type TaskScope } from '@/features/tasks/href';
import { TasksView } from '@/features/tasks/views';
import { businessToday } from '@/server/clock';
import { allTasksOf } from '@/server/dal/tasks';
import { getI18n, getViewer } from '@/server/session';

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function MyTasksPage({ searchParams }: PageProps<'/my/tasks'>) {
  const [{ t }, viewer, today, sp] = await Promise.all([getI18n(), getViewer(), businessToday(), searchParams]);
  const tasks = await allTasksOf(viewer, today);
  const vue = one(sp.vue);
  const view: TaskView = (TASK_VIEWS as readonly string[]).includes(vue ?? '') ? (vue as TaskView) : 'liste';
  const scope: TaskScope = one(sp.portee) === 'outil' ? 'outil' : 'suite';
  const mode: CalendarMode = one(sp.mode) === 'semaine' ? 'semaine' : 'mois';
  const d = one(sp.date);
  const date = d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : today;
  const items = scope === 'outil' ? tasks.rows.filter((r) => r.outil === 'arche') : tasks.rows;
  return (
    <>
      <PageHeader
        screen="tasks"
        toolbar={
          <FilterBar>
            <Segmented
              label={t('Scope')}
              value={scope}
              options={[
                { value: 'suite', label: t('Whole suite'), href: tasksHref({ view, scope: 'suite' }) },
                { value: 'outil', label: t('This tool'), href: tasksHref({ view, scope: 'outil' }) },
              ]}
            />
          </FilterBar>
        }
      />
      {tasks.simulated && scope === 'suite' && <Callout variant="compact">{t('Tasks of the other tools simulated (demonstration data set)')}</Callout>}
      <TasksView items={items} today={today} view={view} scope={scope} mode={mode} date={date} unavailable={scope === 'suite' ? tasks.unavailable : []} />
    </>
  );
}
