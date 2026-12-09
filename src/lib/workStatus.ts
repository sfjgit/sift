// File: workStatus.ts
// Path: src/lib/workStatus.ts
//
// One set of words and colours for the state of work (28 Nov 2026) — the same on every screen:
//   works (tasks, calls, meetings): Open · In progress · Overdue · Done
//   transfers (handovers):          To transfer · Already with them · Transferred · SPOCs only

export type WorkState = 'OPEN' | 'IN_PROGRESS' | 'OVERDUE' | 'DONE';
export const WORK_STATE: Record<WorkState, { label: string; tone: string }> = {
  OPEN: {
    label: 'Open',
    tone: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-900',
  },
  IN_PROGRESS: {
    label: 'In progress',
    tone: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950 dark:text-violet-300 dark:border-violet-900',
  },
  OVERDUE: {
    label: 'Overdue',
    tone: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-900',
  },
  DONE: {
    label: 'Done',
    tone: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-900',
  },
};
/** a work's state from its status + due date (the backend's handover.service workStatus says the same) */
export const workState = (t: { status: string; dueAt: string | null }): WorkState =>
  t.status === 'DONE'
    ? 'DONE'
    : t.dueAt && new Date(t.dueAt) < new Date()
      ? 'OVERDUE'
      : t.status === 'IN_PROGRESS'
        ? 'IN_PROGRESS'
        : 'OPEN';

export type TransferState = 'PENDING' | 'ALREADY_THEIRS' | 'TRANSFERRED' | 'NOT_ASSIGNED';
export const TRANSFER_STATE: Record<TransferState, { label: string; tone: string }> = {
  PENDING: {
    label: 'To transfer',
    tone: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-900',
  },
  ALREADY_THEIRS: {
    label: 'Already with them',
    tone: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950 dark:text-sky-200 dark:border-sky-900',
  },
  TRANSFERRED: {
    label: 'Transferred',
    tone: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-900',
  },
  NOT_ASSIGNED: {
    label: 'SPOCs only',
    tone: 'bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700',
  },
};
