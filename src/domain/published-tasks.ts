// Arche's tasks and approvals published to the suite (contract norma/contrats/taches-v1.md, Norma 2.4): the items of
// "My approvals" (src/server/dal/approvals.ts `approvalsOf`, unchanged routing) and the open actions of a CAPEX's action plan
// owned by a person ("My actions" on Home), one row per recipient, written to the projection `published_tasks` by
// src/server/tasks/projection.ts and read by the view arche.pub_taches (defined by Matrix from the reference query of
// src/server/publications/definitions.ts). Pure: no new routing rule, only the shape of the rows. The contract's French codes
// are stored as such; the type labels are published data (French and English), not UI strings.
import type { ApprovalItem, ApprovalKind } from './approvals';

export const TASK_TYPES = ['step', 'budget', 'typology', 'change', 'post_audit', 'action'] as const;
export type TaskType = (typeof TASK_TYPES)[number];

/** `type_libelle` / `type_libelle_en` of the contract. */
export const TASK_TYPE_LABEL: Record<TaskType, { fr: string; en: string }> = {
  step: { fr: 'Étape de circuit de jalon', en: 'Gate circuit step' },
  budget: { fr: 'Version de budget à valider', en: 'Budget version to validate' },
  typology: { fr: 'Typologie à confirmer', en: 'Typology to confirm' },
  change: { fr: 'Modification à décider', en: 'Change to decide' },
  post_audit: { fr: 'Post-audit à tenir', en: 'Post-audit to hold' },
  action: { fr: 'Action d’un CAPEX', en: 'CAPEX action' },
};

/** Approvals wait for a decision; a post-audit to hold and an action are tasks. */
export const NATURE_OF: Record<TaskType, 'tache' | 'approbation'> = {
  step: 'approbation', budget: 'approbation', typology: 'approbation', change: 'approbation', post_audit: 'tache', action: 'tache',
};

/** States and results of the contract (§ 2). */
export const TASK_STATES = ['a_faire', 'en_cours', 'en_attente', 'faite', 'annulee'] as const;
export type TaskState = (typeof TASK_STATES)[number];
export const TASK_RESULTS = ['approuvee', 'refusee'] as const;
export type TaskResult = (typeof TASK_RESULTS)[number];
export const TASK_NATURES = ['tache', 'approbation'] as const;
export const TASK_PRIORITIES = ['normale', 'haute'] as const;
export const TASK_ACTIONS = ['ouvrir', 'commenter', 'approuver', 'refuser', 'demarrer', 'suspendre', 'reprendre', 'terminer'] as const;

/** A closed task stays published 30 days (« décidé cette semaine »), then is removed (the history stays in the audit trail). */
export const CLOSED_KEPT_DAYS = 30;

/** One row of the projection before its link is made absolute. */
export interface TaskDraft {
  taskId: string;
  userId: string;
  onBehalfOfUserId: string | null;
  nature: 'tache' | 'approbation';
  type: TaskType;
  objectRef: string;
  title: string;
  state: TaskState;
  result: TaskResult | null;
  dueOn: string | null;
  /** Path in Arche (made absolute with ARCHE_PUBLIC_URL). */
  path: string;
  version: string;
  capexId: string;
}

const MAX_TITLE = 200;
export const clip = (s: string) => (s.length > MAX_TITLE ? `${s.slice(0, MAX_TITLE - 1)}…` : s);

/**
 * The row of an open approval of "My approvals". The title is neutral (contract § 3): the step or item label in French, its
 * codes ("G2 · session 1", "V2 · E10", "MOC-03") and the CAPEX or change title as typed — no health or personal data in Arche.
 * Decisions are taken in Arche (phase 1): the published actions are `ouvrir` only.
 */
export function approvalTask(item: ApprovalItem, userId: string, capexId: string, fr: (en: string) => string): TaskDraft | null {
  if (!item.key || !item.version) return null;
  const type = item.kind as ApprovalKind as TaskType;
  return {
    taskId: item.key, userId, onBehalfOfUserId: item.onBehalfOfUserId ?? null, nature: NATURE_OF[type], type, objectRef: item.capexCode,
    title: clip(`${fr(item.title)} · ${item.detail} — ${item.subject}`), state: 'a_faire', result: null, dueOn: item.due, path: item.href,
    version: item.version, capexId,
  };
}

/** The row of an open action of a CAPEX's action plan, for its owner. */
export function actionTask(a: { id: string; number: number; title: string; dueOn: string | null; updatedAt: Date; ownerUserId: string; capexId: string }, capexCode: string, path: string): TaskDraft {
  return {
    taskId: `action:${a.id}`, userId: a.ownerUserId, onBehalfOfUserId: null, nature: 'tache', type: 'action', objectRef: capexCode,
    title: clip(`A-${String(a.number).padStart(2, '0')} · ${a.title}`), state: 'a_faire', result: null, dueOn: a.dueOn, path, version: a.updatedAt.toISOString(), capexId: a.capexId,
  };
}

/** Outcome of a circuit step as the contract's result: a favourable outcome approves, an unfavourable one refuses. */
export function resultOfOutcome(outcome: string | null): TaskResult | null {
  if (outcome === 'approved' || outcome === 'favorable' || outcome === 'go' || outcome === 'go_with_conditions') return 'approuvee';
  if (outcome === 'refused' || outcome === 'unfavorable' || outcome === 'no_go') return 'refusee';
  return null;
}

/** What became of a task no longer open for anyone: closed (with its result), or gone (removed from the projection). */
export type Closing = { state: 'faite' | 'annulee'; result: TaskResult | null } | null;

/** Closing of the object behind a published task, from its current state (`null`: still open, or unknown: remove the row). */
export function closingOf(
  type: TaskType,
  o: { status?: string | null; outcome?: string | null; typologyProposed?: string | null; heldMilestones?: readonly number[]; milestone?: number } | null,
): Closing {
  if (!o) return null;
  switch (type) {
    case 'step':
      if (o.status === 'done') return { state: 'faite', result: resultOfOutcome(o.outcome ?? null) };
      return o.status === 'cancelled' || o.status === 'waiting' ? { state: 'annulee', result: null } : null;
    case 'budget':
      if (o.status === 'validated' || o.status === 'superseded') return { state: 'faite', result: 'approuvee' };
      return o.status === 'draft' ? { state: 'annulee', result: null } : null;
    case 'change':
      if (o.status === 'approved') return { state: 'faite', result: 'approuvee' };
      return o.status === 'rejected' ? { state: 'faite', result: 'refusee' } : null;
    case 'typology':
      return o.typologyProposed ? null : { state: 'faite', result: null };
    case 'post_audit':
      return o.milestone != null && o.heldMilestones?.includes(o.milestone) ? { state: 'faite', result: null } : null;
    case 'action':
      if (o.status === 'done') return { state: 'faite', result: null };
      return o.status === 'cancelled' ? { state: 'annulee', result: null } : null;
  }
}

/** True when a closed row is past the 30 days it stays published. */
export const closedTooLong = (updatedAt: Date, now: Date) => now.getTime() - updatedAt.getTime() > CLOSED_KEPT_DAYS * 86_400_000;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The Clavis id copied into the projection (`person_oid`, `on_behalf_oid`) from an account's `users.entra_object_id` (set at
 * its first sign-in through Clavis): only a uuid, in lower case; null otherwise (never signed in, or an id of another form).
 * The publication reads this copy, never `users` (Matrix refuses a view that reads a sensitive column).
 */
export const clavisOid = (entraObjectId: string | null | undefined): string | null =>
  entraObjectId && UUID_RE.test(entraObjectId) ? entraObjectId.toLowerCase() : null;
