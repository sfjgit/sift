// File: DashboardTabs.tsx
// Path: src/features/dashboard/DashboardTabs.tsx
//
// The dashboard as a workspace (25 Nov 2026): Today (my work) · Overview (figures, growth, quality) ·
// Pipeline (sales status, handlers, size) · Activity. One tab at a time, each one screen — switching
// beats scrolling. The tab is in the link (?tab=) and remembered on this computer. Phone: the bar sticks
// under the top bar and swipes sideways.

'use client';

import { useCallback, useState } from 'react';
import { Activity, BarChart3, Gauge, LayoutGrid, Sun, Target, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type DashboardTab = 'command' | 'workspace' | 'today' | 'overview' | 'pipeline' | 'activity';

const TABS: { key: DashboardTab; label: string; icon: LucideIcon; hint: string }[] = [
  {
    key: 'command',
    label: 'Command',
    icon: Target,
    hint: 'One view: your clients and SPOCs, the funnel counts, and mark leads right on the row',
  },
  {
    key: 'workspace',
    label: 'Workspace',
    icon: LayoutGrid,
    hint: 'Your boards: clients, SPOCs, details, compare, activity — drag, drop, resize',
  },
  {
    key: 'today',
    label: 'Today',
    icon: Sun,
    hint: 'My tasks, calls and meetings — overdue, today, this week',
  },
  { key: 'overview', label: 'Overview', icon: Gauge, hint: 'Key figures, growth and data quality' },
  {
    key: 'pipeline',
    label: 'Pipeline',
    icon: BarChart3,
    hint: 'Sales status, handlers, company size',
  },
  {
    key: 'activity',
    label: 'Activity',
    icon: Activity,
    hint: 'What happened lately across your clients',
  },
];
const KEY = 'crm:dashboard-tab';
const isTab = (v: string | null): v is DashboardTab => TABS.some(t => t.key === v);

/** the open tab: the link's ?tab= → the last one used here → Today */
export function useDashboardTab(): [DashboardTab, (t: DashboardTab) => void] {
  const [tab, setTabState] = useState<DashboardTab>(() => {
    if (typeof window === 'undefined') return 'command';
    const fromUrl = new URLSearchParams(window.location.search).get('tab');
    if (isTab(fromUrl)) return fromUrl;
    try {
      const v = localStorage.getItem(KEY);
      return isTab(v) ? v : 'command';
    } catch {
      return 'command';
    }
  });
  const setTab = useCallback((t: DashboardTab) => {
    setTabState(t);
    try {
      localStorage.setItem(KEY, t);
    } catch {
      /* private mode — just not remembered */
    }
    // the link says which tab (shareable), without a navigation
    const url = new URL(window.location.href);
    url.searchParams.set('tab', t);
    window.history.replaceState(window.history.state, '', url);
  }, []);
  return [tab, setTab];
}

export function DashboardTabs({
  tab,
  onTab,
  counts,
  show,
}: {
  tab: DashboardTab;
  onTab: (t: DashboardTab) => void;
  /** a red count on a tab (Today: overdue + due today) */
  counts?: Partial<Record<DashboardTab, number>>;
  /** tabs the user's permissions leave out (Today is always there) */
  show: Partial<Record<DashboardTab, boolean>>;
}) {
  const tabs = TABS.filter(
    t => t.key === 'today' || t.key === 'workspace' || show[t.key] !== false
  );
  return (
    <div
      role="tablist"
      aria-label="Dashboard"
      className="sticky top-[var(--topbar-h,3.5rem)] z-20 -mx-3 flex shrink-0 gap-1.5 overflow-x-auto bg-background/90 px-3 py-1.5 backdrop-blur-md md:static md:mx-0 md:bg-transparent md:px-0 md:py-0 md:backdrop-blur-none"
    >
      {tabs.map(t => {
        const on = t.key === tab;
        const n = counts?.[t.key];
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onTab(t.key)}
            title={t.hint}
            className={cn(
              'relative inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-4 text-[14px] font-semibold transition-all',
              on
                ? 'border-transparent bg-[linear-gradient(135deg,#1d4ed8,#0ea5e9)] text-white shadow-[0_4px_14px_-4px_rgba(29,78,216,0.55)]'
                : 'border-border bg-card text-foreground/75 hover:border-primary/40 hover:text-foreground'
            )}
          >
            <t.icon className="size-4" />
            {t.label}
            {!!n && (
              <span
                className={cn(
                  'rounded-full px-1.5 text-[11.5px] leading-5 font-bold tabular',
                  on ? 'bg-white/25 text-white' : 'bg-rose-600 text-white'
                )}
              >
                {n > 99 ? '99+' : n}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
