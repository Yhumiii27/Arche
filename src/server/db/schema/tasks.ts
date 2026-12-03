// Projection of Arche's open tasks and approvals (contract norma/contrats/taches-v1.md § 1, `taches_publiees`): one row per
// task and recipient, rewritten from Arche's own routing (src/server/tasks/projection.ts) in the transaction of each CAPEX write
// and by the job `tasks-projection` every 15 minutes. The view arche.pub_taches (defined by Matrix from the reference query of
// src/server/publications/definitions.ts) reads it; Arche never reads it back to decide anything. The contract's French codes
// are stored as such.
import { date, index, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { arche } from './_schema';
import { TASK_NATURES, TASK_PRIORITIES, TASK_RESULTS, TASK_STATES, TASK_TYPES, filled, oneOf, rule, shaped, type OneOf } from './_checks';
import { capex } from './capex';
import { users } from './organisation';

export const publishedTasks = arche.table('published_tasks', {
  /** `step:<id>`, `budget:<id>`, `typology:<CAPEX>`, `change:<id>`, `post_audit:<CAPEX>:M<n>`, `action:<id>`. */
  taskId: text('task_id').notNull(),
  /** Recipient (Arche account). */
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  /** The absent person the recipient stands in for (AR-041). */
  onBehalfOfUserId: uuid('on_behalf_of_user_id').references(() => users.id, { onDelete: 'cascade' }),
  capexId: uuid('capex_id').notNull().references(() => capex.id, { onDelete: 'cascade' }),
  nature: text('nature').$type<OneOf<typeof TASK_NATURES>>().notNull(),
  type: text('type').$type<OneOf<typeof TASK_TYPES>>().notNull(),
  typeLabel: text('type_label').notNull(),
  typeLabelEn: text('type_label_en').notNull(),
  objectRef: text('object_ref').notNull(),
  title: text('title').notNull(),
  state: text('state').$type<OneOf<typeof TASK_STATES>>().notNull(),
  result: text('result').$type<OneOf<typeof TASK_RESULTS>>(),
  dueOn: date('due_on', { mode: 'string' }),
  priority: text('priority').$type<OneOf<typeof TASK_PRIORITIES>>().notNull().default('normale'),
  actions: text('actions').array().notNull(),
  link: text('link').notNull(),
  version: text('version').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  /**
   * The recipient's Clavis id, copied from users.entra_object_id when it is a uuid (`clavisOid`); null until their first
   * sign-in through Clavis. The publication reads this copy only: users.entra_object_id is a sensitive column for Matrix.
   */
  personOid: uuid('person_oid'),
  /** The Clavis id of the absent person (`on_behalf_of_user_id`), copied the same way. */
  onBehalfOid: uuid('on_behalf_oid'),
  /** The Matrix code of the CAPEX's site (sites.matrix_code), copied so that the publication reads this table only. */
  siteCode: text('site_code'),
  /** The CAPEX's subsidiary code, copied the same way. */
  subsidiaryCode: text('subsidiary_code'),
}, (t) => [
  primaryKey({ name: 'published_tasks_pk', columns: [t.taskId, t.userId] }),
  index('published_tasks_user_idx').on(t.userId),
  index('published_tasks_capex_idx').on(t.capexId),
  shaped('published_tasks_task_id_shape', t.taskId, '^(step|budget|typology|change|post_audit|action):[A-Za-z0-9:-]+$'),
  oneOf('published_tasks_nature_domain', t.nature, TASK_NATURES),
  oneOf('published_tasks_type_domain', t.type, TASK_TYPES),
  oneOf('published_tasks_state_domain', t.state, TASK_STATES),
  oneOf('published_tasks_result_domain', t.result, TASK_RESULTS),
  oneOf('published_tasks_priority_domain', t.priority, TASK_PRIORITIES),
  filled('published_tasks_type_label_filled', t.typeLabel),
  filled('published_tasks_type_label_en_filled', t.typeLabelEn),
  filled('published_tasks_object_ref_filled', t.objectRef),
  filled('published_tasks_title_filled', t.title),
  filled('published_tasks_version_filled', t.version),
  rule('published_tasks_title_length', sql`length(${t.title}) <= 200`),
  rule('published_tasks_result_decided', sql`${t.result} is null or (${t.nature} = 'approbation' and ${t.state} = 'faite')`),
  rule('published_tasks_actions_known', sql`${t.actions} <@ array['ouvrir', 'commenter', 'approuver', 'refuser', 'demarrer', 'suspendre', 'reprendre', 'terminer']::text[]`),
  shaped('published_tasks_link_absolute', t.link, '^https?://'),
  rule('published_tasks_dated', sql`${t.updatedAt} >= ${t.createdAt}`),
  rule('published_tasks_on_behalf_oid_with_user', sql`${t.onBehalfOid} is null or ${t.onBehalfOfUserId} is not null`),
  shaped('published_tasks_site_code_shape', t.siteCode, '^[a-z][a-z0-9_]{1,31}$'),
  shaped('published_tasks_subsidiary_code_shape', t.subsidiaryCode, '^[A-Z]{3}$'),
]);
