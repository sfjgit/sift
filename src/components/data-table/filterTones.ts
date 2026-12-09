// File: filterTones.ts
// Path: src/components/data-table/filterTones.ts
//
// One strong colour per filter group (25 Nov 2026) — the filter sheet and panel use it so you can tell
// the groups apart at a glance: a solid header, a tinted box, cells with the group's border.
// Tailwind needs the full class names written out, so every tone is spelled here.

export interface FilterTone {
  /** solid header strip */
  head: string;
  /** the group's box */
  box: string;
  /** a cell with nothing picked */
  cell: string;
  /** a cell with something picked */
  on: string;
  /** small dot / text in the side panel */
  dot: string;
  text: string;
}

const tone = (c: string): FilterTone => TONES[c]!;

const TONES: Record<string, FilterTone> = {
  blue: {
    head: 'bg-blue-700 text-white dark:bg-blue-800',
    box: 'border-blue-300 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/40',
    cell: 'border-blue-300 bg-white hover:border-blue-600 dark:border-blue-900 dark:bg-blue-950/30',
    on: 'border-blue-700 bg-blue-100 ring-1 ring-blue-700/30 dark:bg-blue-900/60',
    dot: 'bg-blue-600',
    text: 'text-blue-800 dark:text-blue-300',
  },
  indigo: {
    head: 'bg-indigo-700 text-white dark:bg-indigo-800',
    box: 'border-indigo-300 bg-indigo-50 dark:border-indigo-900 dark:bg-indigo-950/40',
    cell: 'border-indigo-300 bg-white hover:border-indigo-600 dark:border-indigo-900 dark:bg-indigo-950/30',
    on: 'border-indigo-700 bg-indigo-100 ring-1 ring-indigo-700/30 dark:bg-indigo-900/60',
    dot: 'bg-indigo-600',
    text: 'text-indigo-800 dark:text-indigo-300',
  },
  amber: {
    head: 'bg-amber-600 text-white dark:bg-amber-700',
    box: 'border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40',
    cell: 'border-amber-300 bg-white hover:border-amber-600 dark:border-amber-900 dark:bg-amber-950/30',
    on: 'border-amber-600 bg-amber-100 ring-1 ring-amber-600/30 dark:bg-amber-900/60',
    dot: 'bg-amber-500',
    text: 'text-amber-800 dark:text-amber-300',
  },
  emerald: {
    head: 'bg-emerald-700 text-white dark:bg-emerald-800',
    box: 'border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40',
    cell: 'border-emerald-300 bg-white hover:border-emerald-600 dark:border-emerald-900 dark:bg-emerald-950/30',
    on: 'border-emerald-700 bg-emerald-100 ring-1 ring-emerald-700/30 dark:bg-emerald-900/60',
    dot: 'bg-emerald-600',
    text: 'text-emerald-800 dark:text-emerald-300',
  },
  rose: {
    head: 'bg-rose-700 text-white dark:bg-rose-800',
    box: 'border-rose-300 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40',
    cell: 'border-rose-300 bg-white hover:border-rose-600 dark:border-rose-900 dark:bg-rose-950/30',
    on: 'border-rose-700 bg-rose-100 ring-1 ring-rose-700/30 dark:bg-rose-900/60',
    dot: 'bg-rose-600',
    text: 'text-rose-800 dark:text-rose-300',
  },
  fuchsia: {
    head: 'bg-fuchsia-700 text-white dark:bg-fuchsia-800',
    box: 'border-fuchsia-300 bg-fuchsia-50 dark:border-fuchsia-900 dark:bg-fuchsia-950/40',
    cell: 'border-fuchsia-300 bg-white hover:border-fuchsia-600 dark:border-fuchsia-900 dark:bg-fuchsia-950/30',
    on: 'border-fuchsia-700 bg-fuchsia-100 ring-1 ring-fuchsia-700/30 dark:bg-fuchsia-900/60',
    dot: 'bg-fuchsia-600',
    text: 'text-fuchsia-800 dark:text-fuchsia-300',
  },
  orange: {
    head: 'bg-orange-600 text-white dark:bg-orange-700',
    box: 'border-orange-300 bg-orange-50 dark:border-orange-900 dark:bg-orange-950/40',
    cell: 'border-orange-300 bg-white hover:border-orange-600 dark:border-orange-900 dark:bg-orange-950/30',
    on: 'border-orange-600 bg-orange-100 ring-1 ring-orange-600/30 dark:bg-orange-900/60',
    dot: 'bg-orange-500',
    text: 'text-orange-800 dark:text-orange-300',
  },
  cyan: {
    head: 'bg-cyan-700 text-white dark:bg-cyan-800',
    box: 'border-cyan-300 bg-cyan-50 dark:border-cyan-900 dark:bg-cyan-950/40',
    cell: 'border-cyan-300 bg-white hover:border-cyan-600 dark:border-cyan-900 dark:bg-cyan-950/30',
    on: 'border-cyan-700 bg-cyan-100 ring-1 ring-cyan-700/30 dark:bg-cyan-900/60',
    dot: 'bg-cyan-600',
    text: 'text-cyan-800 dark:text-cyan-300',
  },
  teal: {
    head: 'bg-teal-700 text-white dark:bg-teal-800',
    box: 'border-teal-300 bg-teal-50 dark:border-teal-900 dark:bg-teal-950/40',
    cell: 'border-teal-300 bg-white hover:border-teal-600 dark:border-teal-900 dark:bg-teal-950/30',
    on: 'border-teal-700 bg-teal-100 ring-1 ring-teal-700/30 dark:bg-teal-900/60',
    dot: 'bg-teal-600',
    text: 'text-teal-800 dark:text-teal-300',
  },
  violet: {
    head: 'bg-violet-700 text-white dark:bg-violet-800',
    box: 'border-violet-300 bg-violet-50 dark:border-violet-900 dark:bg-violet-950/40',
    cell: 'border-violet-300 bg-white hover:border-violet-600 dark:border-violet-900 dark:bg-violet-950/30',
    on: 'border-violet-700 bg-violet-100 ring-1 ring-violet-700/30 dark:bg-violet-900/60',
    dot: 'bg-violet-600',
    text: 'text-violet-800 dark:text-violet-300',
  },
  yellow: {
    head: 'bg-yellow-600 text-white dark:bg-yellow-700',
    box: 'border-yellow-300 bg-yellow-50 dark:border-yellow-900 dark:bg-yellow-950/40',
    cell: 'border-yellow-300 bg-white hover:border-yellow-600 dark:border-yellow-900 dark:bg-yellow-950/30',
    on: 'border-yellow-600 bg-yellow-100 ring-1 ring-yellow-600/30 dark:bg-yellow-900/60',
    dot: 'bg-yellow-500',
    text: 'text-yellow-800 dark:text-yellow-300',
  },
  slate: {
    head: 'bg-slate-700 text-white dark:bg-slate-700',
    box: 'border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-900/50',
    cell: 'border-slate-300 bg-white hover:border-slate-600 dark:border-slate-700 dark:bg-slate-900/40',
    on: 'border-slate-700 bg-slate-200 ring-1 ring-slate-700/30 dark:bg-slate-800',
    dot: 'bg-slate-500',
    text: 'text-slate-700 dark:text-slate-300',
  },
};

/** each filter group's colour (unknown groups: slate) */
const BY_GROUP: Record<string, string> = {
  Ownership: 'blue',
  'Sales marks': 'amber',
  Company: 'indigo',
  Location: 'emerald',
  'CSR programmes': 'rose',
  'Figures (latest FY)': 'fuchsia',
  'Pipeline & data': 'orange',
  'Search by column': 'cyan',
  Government: 'yellow',
  Institution: 'teal',
  Dates: 'violet',
};

export const filterTone = (group?: string): FilterTone => tone(BY_GROUP[group ?? ''] ?? 'slate');
