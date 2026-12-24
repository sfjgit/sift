// File: Sidebar.tsx
// Path: src/components/shell/Sidebar.tsx
//
// Permission-filtered navigation. Collapses to an icon rail on desktop
// (remembered), renders inside a Sheet on mobile.

'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ChevronRight, PanelLeftClose, PanelLeftOpen, Pin, PinOff, Search, X } from 'lucide-react';
import { Logo } from '@/components/common/Logo';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { FOOTER_NAV, NAV_SECTIONS, type NavItem, type NavSection } from '@/config/navigation';
import { usePermissions } from '@/features/auth/usePermissions';
import { tourTarget } from '@/features/tour/tour.constants';
import { useUnreadCount } from '@/hooks/queries';
import { cn } from '@/lib/utils';

export function useVisibleNav() {
  const { can, canAny, isSuperAdmin } = usePermissions();
  const visible = (i: NavItem) =>
    isSuperAdmin ||
    ((!i.perm || can(i.perm)) && (!i.anyPerm || canAny(i.anyPerm)) && !i.superAdmin);
  return {
    sections: NAV_SECTIONS.map(s => ({ ...s, items: s.items.filter(visible) })).filter(
      s => s.items.length
    ),
    footer: FOOTER_NAV.filter(visible),
  };
}

const GROUPS_KEY = 'crm:nav-open-groups';
const PINS_KEY = 'crm:nav-pins';

/** the pages people open most — they lead their group (a person's own pins go above them) */
const IMPORTANT = [
  '/dashboard',
  '/clients',
  '/spocs',
  '/leads',
  '/call-priority',
  '/campaigns',
  '/meetings',
  '/replies',
];
/** pinned for everyone until they change it */
const DEFAULT_PINS = ['/clients', '/spocs', '/leads', '/call-priority'];

/** the pages this person pinned (remembered on this computer; our defaults until they change it) */
function usePins() {
  const [pins, setPins] = useState<string[]>(() => {
    if (typeof window === 'undefined') return DEFAULT_PINS;
    try {
      const v = JSON.parse(localStorage.getItem(PINS_KEY) ?? 'null') as unknown;
      return Array.isArray(v) ? (v as string[]) : DEFAULT_PINS;
    } catch {
      return DEFAULT_PINS;
    }
  });
  const toggle = (href: string) =>
    setPins(cur => {
      const next = cur.includes(href) ? cur.filter(h => h !== href) : [...cur, href];
      try {
        localStorage.setItem(PINS_KEY, JSON.stringify(next));
      } catch {
        /* private mode — just not remembered */
      }
      return next;
    });
  return { pins, toggle };
}

/** a group's pages: pinned first, then the important ones, then the rest as configured */
const ordered = (items: NavItem[], pins: string[]) => {
  const rank = (h: string) => (pins.includes(h) ? 0 : IMPORTANT.includes(h) ? 1 : 2);
  return items
    .map((it, i) => ({ it, i }))
    .sort((a, b) => rank(a.it.href) - rank(b.it.href) || a.i - b.i)
    .map(x => x.it);
};

// each group's colour: a badge for its icon, the line its pages hang from
export const TONE: Record<
  NonNullable<NavSection['tone']>,
  { badge: string; border: string; dot: string; line: string }
> = {
  indigo: {
    badge: 'bg-gradient-to-br from-indigo-500 via-blue-600 to-sky-500 text-white',
    border: 'border-indigo-300 dark:border-indigo-800',
    dot: 'bg-indigo-600',
    line: 'bg-indigo-500',
  },
  blue: {
    badge: 'bg-gradient-to-br from-blue-500 to-blue-700 text-white',
    border: 'border-blue-300 dark:border-blue-800',
    dot: 'bg-blue-600',
    line: 'bg-blue-500',
  },
  amber: {
    badge: 'bg-gradient-to-br from-amber-400 to-orange-600 text-white',
    border: 'border-amber-300 dark:border-amber-800',
    dot: 'bg-amber-500',
    line: 'bg-amber-500',
  },
  violet: {
    badge: 'bg-gradient-to-br from-violet-500 to-fuchsia-700 text-white',
    border: 'border-violet-300 dark:border-violet-800',
    dot: 'bg-violet-600',
    line: 'bg-violet-500',
  },
  emerald: {
    badge: 'bg-gradient-to-br from-emerald-500 to-teal-700 text-white',
    border: 'border-emerald-300 dark:border-emerald-800',
    dot: 'bg-emerald-600',
    line: 'bg-emerald-500',
  },
  cyan: {
    badge: 'bg-gradient-to-br from-cyan-500 to-sky-700 text-white',
    border: 'border-cyan-300 dark:border-cyan-800',
    dot: 'bg-cyan-600',
    line: 'bg-cyan-500',
  },
  rose: {
    badge: 'bg-gradient-to-br from-rose-500 to-red-700 text-white',
    border: 'border-rose-300 dark:border-rose-800',
    dot: 'bg-rose-600',
    line: 'bg-rose-500',
  },
  slate: {
    badge: 'bg-gradient-to-br from-slate-500 to-slate-700 text-white',
    border: 'border-slate-300 dark:border-slate-700',
    dot: 'bg-slate-500',
    line: 'bg-slate-400',
  },
};

/** which folding groups the user opened / closed (remembered on this computer). A group holding the
 *  open page starts open, but its arrow still folds it. */
function useOpenGroups() {
  const read = (): { open: string[]; closed: string[] } => {
    if (typeof window === 'undefined') return { open: [], closed: [] };
    try {
      const v = JSON.parse(localStorage.getItem(GROUPS_KEY) ?? '{}') as unknown;
      // older format: just the list of open groups
      if (Array.isArray(v)) return { open: v as string[], closed: [] };
      const o = v as { open?: string[]; closed?: string[] };
      return { open: o.open ?? [], closed: o.closed ?? [] };
    } catch {
      return { open: [], closed: [] };
    }
  };
  const [groups, setGroups] = useState(read);
  const isShut = (label: string, here: boolean) =>
    groups.closed.includes(label) || (!here && !groups.open.includes(label));
  const toggleGroup = (label: string, here: boolean) =>
    setGroups(cur => {
      const shut = cur.closed.includes(label) || (!here && !cur.open.includes(label));
      const next = shut
        ? {
            open: [...cur.open.filter(l => l !== label), label],
            closed: cur.closed.filter(l => l !== label),
          }
        : {
            open: cur.open.filter(l => l !== label),
            closed: [...cur.closed.filter(l => l !== label), label],
          };
      try {
        localStorage.setItem(GROUPS_KEY, JSON.stringify(next));
      } catch {
        /* private mode — just not remembered */
      }
      return next;
    });
  return { isShut, toggleGroup };
}

const isActive = (pathname: string, href: string) =>
  href === '/dashboard' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

function NavLink({
  item,
  collapsed,
  onNavigate,
  badge,
  iconBadge,
  small,
  pin,
  hint,
}: {
  item: NavItem;
  collapsed: boolean;
  onNavigate?: () => void;
  badge?: number;
  /** the icon in a coloured badge (Dashboard, like the group headings) */
  iconBadge?: string;
  /** a smaller badge, for pages inside a group */
  small?: boolean;
  /** pin / unpin on hover */
  pin?: { pinned: boolean; onToggle: () => void };
  /** the group's name, shown in search results */
  hint?: string;
}) {
  const pathname = usePathname();
  const active = isActive(pathname, item.href);
  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      {...(item.tour ? tourTarget(item.tour) : {})}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group relative flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[14px] font-medium transition-colors',
        active
          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
          : 'text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
        collapsed && 'justify-center px-0'
      )}
    >
      {active && (
        <span className="absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full bg-sidebar-primary" />
      )}
      {iconBadge ? (
        <span
          className={cn(
            'grid shrink-0 place-items-center rounded-md shadow-sm',
            small ? 'size-5' : '-ml-1 size-6',
            iconBadge
          )}
        >
          <item.icon className={small ? 'size-3' : 'size-3.5'} />
        </span>
      ) : (
        <item.icon
          className={cn('size-4 shrink-0', active ? 'text-sidebar-primary' : 'opacity-75')}
        />
      )}
      {!collapsed && <span className="truncate">{item.label}</span>}
      {!collapsed && hint && (
        <span className="ml-auto truncate pl-2 text-[11px] font-normal text-muted-foreground">
          {hint}
        </span>
      )}
      {pin && !collapsed && <span className="w-5 shrink-0" aria-hidden />}
      {!!badge && (
        <span
          className={cn(
            'rounded-full bg-primary text-[11px] leading-4 font-semibold text-primary-foreground tabular',
            collapsed ? 'absolute top-0.5 right-1 size-2 p-0 text-[0px]' : 'ml-auto px-1.5'
          )}
        >
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </Link>
  );

  if (!collapsed && pin)
    return (
      <div className="group/pin relative">
        {link}
        <button
          type="button"
          onClick={pin.onToggle}
          aria-label={`${pin.pinned ? 'Unpin' : 'Pin'} ${item.label}`}
          title={pin.pinned ? 'Unpin from the top' : 'Pin to the top'}
          className={cn(
            'absolute top-1/2 right-1 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-opacity hover:bg-sidebar-accent hover:text-foreground focus-visible:opacity-100',
            pin.pinned
              ? 'text-amber-600 opacity-0 group-hover/pin:opacity-100'
              : 'opacity-0 group-hover/pin:opacity-100'
          )}
        >
          {pin.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
        </button>
      </div>
    );
  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{item.label}</TooltipContent>
    </Tooltip>
  );
}

/** small pin/unpin toggle used by the auto-hiding sidebar and top bar */
export function PinToggle({
  pinned,
  onToggle,
  what,
  side = 'bottom',
  className,
}: {
  pinned: boolean;
  onToggle: () => void;
  what: 'sidebar' | 'top bar';
  side?: 'top' | 'right' | 'bottom' | 'left';
  className?: string;
}) {
  const label = `${pinned ? 'Unpin' : 'Pin'} ${what}`;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={onToggle}
          aria-label={label}
          aria-pressed={pinned}
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
            pinned && 'text-primary',
            className
          )}
        >
          {pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />}
        </button>
      </TooltipTrigger>
      <TooltipContent side={side}>{label}</TooltipContent>
    </Tooltip>
  );
}

export function SidebarContent({
  collapsed = false,
  onToggle,
  onNavigate,
  pinned,
  onPinToggle,
}: {
  collapsed?: boolean;
  onToggle?: () => void;
  onNavigate?: () => void;
  /** desktop auto-hide: pass both to show the pin toggle */
  pinned?: boolean;
  onPinToggle?: () => void;
}) {
  const { sections, footer } = useVisibleNav();
  const unread = useUnreadCount().data?.meta.unread ?? 0;
  const pathname = usePathname();
  const router = useRouter();
  const { isShut, toggleGroup } = useOpenGroups();
  const { pins, toggle: togglePin } = usePins();
  const pinOf = (href: string) => ({
    pinned: pins.includes(href),
    onToggle: () => togglePin(href),
  });

  // every page once, with its group's colour — for pins and search
  const all = useMemo(
    () =>
      sections.flatMap(sec =>
        sec.items.map(item => ({ item, section: sec, tone: TONE[sec.tone ?? 'slate'] }))
      ),
    [sections]
  );
  const pinnedPages = pins
    .map(h => all.find(a => a.item.href === h))
    .filter((a): a is (typeof all)[number] => !!a);

  // search the menu: every word must match the page, its group or its keywords
  const [q, setQ] = useState('');
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hits = words.length
    ? all
        .map(a => {
          const label = a.item.label.toLowerCase();
          const hay = [label, a.section.label.toLowerCase(), ...(a.item.keywords ?? [])].join(' ');
          if (!words.every(w => hay.includes(w))) return null;
          const score = label.startsWith(words[0]!) ? 0 : label.includes(words[0]!) ? 1 : 2;
          return { ...a, score };
        })
        .filter((a): a is NonNullable<typeof a> => !!a)
        .sort((x, y) => x.score - y.score)
    : [];

  return (
    <div className="flex h-full flex-col" {...tourTarget('sidebar')}>
      <div
        className={cn('flex h-14 shrink-0 items-center px-4', collapsed && 'justify-center px-0')}
      >
        <Link href="/dashboard" onClick={onNavigate} aria-label="SFJBS CRM home">
          <Logo compact={collapsed} />
        </Link>
      </div>

      {!collapsed && (
        <div className="relative px-3 pb-1">
          <Search className="pointer-events-none absolute top-1/2 left-5.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={e => setQ(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Escape') setQ('');
              if (e.key === 'Enter' && hits[0]) {
                router.push(hits[0].item.href);
                setQ('');
                onNavigate?.();
              }
            }}
            placeholder="Search the menu…"
            aria-label="Search the menu"
            className="h-8 w-full rounded-lg border border-sidebar-border bg-background/60 pr-7 pl-7.5 text-[13.5px] outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ('')}
              aria-label="Clear the menu search"
              className="absolute top-1/2 right-4.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      )}

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {!collapsed && words.length > 0 && (
          <div className="space-y-0.5">
            {hits.map(a => (
              <NavLink
                key={a.item.href}
                item={a.item}
                collapsed={false}
                onNavigate={() => {
                  setQ('');
                  onNavigate?.();
                }}
                iconBadge={a.tone.badge}
                small
                hint={a.section.standalone ? undefined : a.section.label}
              />
            ))}
            {!hits.length && (
              <p className="px-2 py-6 text-center text-[13px] text-muted-foreground">
                Nothing in the menu matches “{q.trim()}”.
              </p>
            )}
          </div>
        )}
        {!words.length && !collapsed && pinnedPages.length > 0 && (
          <div className="pb-1">
            <p className="flex items-center gap-1.5 px-1.5 pt-1 pb-1 text-[11.5px] font-semibold text-muted-foreground">
              <Pin className="size-3" /> Pinned
            </p>
            <div className="space-y-0.5">
              {pinnedPages.map(a => (
                <NavLink
                  key={a.item.href}
                  item={a.item}
                  collapsed={false}
                  onNavigate={onNavigate}
                  iconBadge={a.tone.badge}
                  small
                  pin={pinOf(a.item.href)}
                />
              ))}
            </div>
            <div className="pt-1.5">
              <div className="h-px bg-sidebar-border" />
            </div>
          </div>
        )}
        {!words.length &&
          sections.map(section => {
            const here = section.items.some(i => isActive(pathname, i.href));
            // the icon rail shows every icon; folding is for the full sidebar
            const shut = !collapsed && !!section.collapsible && isShut(section.label, here);
            const tone = TONE[section.tone ?? 'slate'];
            if (section.standalone || collapsed)
              return (
                <div
                  key={section.label}
                  className={cn('space-y-0.5', !section.standalone && 'pt-2')}
                >
                  {collapsed && !section.standalone && (
                    <div className={cn('mx-auto mb-1.5 h-0.5 w-5 rounded-full', tone.line)} />
                  )}
                  {ordered(section.items, pins).map(item => (
                    <NavLink
                      key={item.href}
                      item={item}
                      collapsed={collapsed}
                      onNavigate={onNavigate}
                      iconBadge={section.standalone && !collapsed ? tone.badge : undefined}
                      {...(!collapsed && { pin: pinOf(item.href) })}
                    />
                  ))}
                  {section.standalone && !collapsed && (
                    <div className="pt-1.5">
                      <div className="h-px bg-sidebar-border" />
                    </div>
                  )}
                </div>
              );
            const Icon = section.icon;
            return (
              <div key={section.label}>
                <button
                  type="button"
                  onClick={() => toggleGroup(section.label, here)}
                  aria-expanded={!shut}
                  className={cn(
                    'group/g flex h-9 w-full items-center gap-2.5 rounded-lg px-1.5 text-[13.5px] font-semibold transition-colors hover:bg-sidebar-accent/60',
                    here ? 'text-foreground' : 'text-sidebar-foreground/85'
                  )}
                >
                  {Icon && (
                    <span
                      className={cn(
                        'grid size-6 shrink-0 place-items-center rounded-md shadow-sm transition-transform group-hover/g:scale-105',
                        tone.badge
                      )}
                    >
                      <Icon className="size-3.5" />
                    </span>
                  )}
                  <span className="truncate">{section.label}</span>
                  {here && <span className={cn('size-1.5 rounded-full', tone.dot)} aria-hidden />}
                  <span className="ml-auto flex items-center gap-1.5">
                    {shut && (
                      <span className="rounded-full bg-sidebar-accent px-1.5 text-[11px] font-medium text-muted-foreground tabular">
                        {section.items.length}
                      </span>
                    )}
                    <ChevronRight
                      className={cn(
                        'size-3.5 text-muted-foreground transition-transform',
                        !shut && 'rotate-90'
                      )}
                    />
                  </span>
                </button>
                {!shut && (
                  // the group's pages hang from a thin line in its colour
                  <div
                    className={cn(
                      'mt-0.5 mb-1.5 ml-[18px] space-y-0.5 border-l-2 pl-2',
                      tone.border
                    )}
                  >
                    {ordered(section.items, pins).map(item => (
                      <NavLink
                        key={item.href}
                        item={item}
                        collapsed={false}
                        onNavigate={onNavigate}
                        iconBadge={tone.badge}
                        small
                        pin={pinOf(item.href)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
      </nav>

      <div className="space-y-0.5 border-t border-sidebar-border px-3 py-3">
        {footer.map(item => (
          <NavLink
            key={item.href}
            item={item}
            collapsed={collapsed}
            onNavigate={onNavigate}
            badge={item.href === '/notifications' ? unread : undefined}
          />
        ))}
        {(onToggle || onPinToggle) && (
          <div className={cn('mt-1 flex items-center gap-1', collapsed && 'flex-col')}>
            {onToggle && (
              <button
                type="button"
                onClick={onToggle}
                className={cn(
                  'flex h-8 w-full min-w-0 items-center gap-2.5 rounded-lg px-2.5 text-[14px] text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground',
                  collapsed ? 'justify-center px-0' : 'flex-1'
                )}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {collapsed ? (
                  <PanelLeftOpen className="size-4" />
                ) : (
                  <PanelLeftClose className="size-4" />
                )}
                {!collapsed && 'Collapse'}
              </button>
            )}
            {onPinToggle && (
              <PinToggle
                pinned={!!pinned}
                onToggle={onPinToggle}
                what="sidebar"
                side="right"
                className="hover:bg-sidebar-accent/60"
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
