// File: widgets.tsx
// Path: src/features/workspace/widgets.tsx
//
// The workspace's panes. They share one selection (model.ts useSelection): pick a client in Clients and
// Client details, SPOCs and Activity follow it; pick a SPOC and SPOC details follows; "Compare" collects up
// to 4 SPOCs side by side. A click never leaves the board — right-click a row for "Open page".

'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity as ActivityIcon,
  AppWindow,
  Briefcase,
  Building2,
  Columns3,
  ContactRound,
  ExternalLink,
  GitCompareArrows,
  Loader2,
  Mail,
  NotebookPen,
  Phone,
  Search,
  Send,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { ActivityTimeline } from '@/features/activity/ActivityTimeline';
import { clientKind } from '@/features/clients/businessViews';
import { useMyWork } from '@/features/dashboard/TodayBoard';
import { clientHooks, spocHooks } from '@/hooks/queries';
import { clientsApi, guideApi, reportsApi, type GuideAnswer } from '@/lib/api/endpoints';
import type { ApiError } from '@/lib/api/client';
import { fullName } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { ClientListItem, Spoc } from '@/types/crm';
import { useSelection, type WidgetKind } from './model';

export const WIDGETS: Record<WidgetKind, { label: string; icon: typeof Building2; hint: string }> =
  {
    clients: { label: 'Clients', icon: Building2, hint: 'Search and pick a client' },
    spocs: { label: 'SPOCs', icon: ContactRound, hint: 'People — of the picked client or all' },
    activity: {
      label: 'Activity',
      icon: ActivityIcon,
      hint: 'What happened — picked client or everywhere',
    },
    client: { label: 'Client details', icon: Briefcase, hint: 'The picked client, at a glance' },
    spoc: {
      label: 'SPOC details',
      icon: UserRound,
      hint: 'The picked SPOC and every number / email',
    },
    compare: { label: 'Compare SPOCs', icon: GitCompareArrows, hint: 'Up to 4 SPOCs side by side' },
    tasks: { label: 'My tasks', icon: Columns3, hint: 'Overdue, today and this week' },
    notes: {
      label: 'Notes',
      icon: NotebookPen,
      hint: 'Your scratch pad, or a note on the picked client',
    },
    ai: { label: 'AI helper', icon: Sparkles, hint: 'Stuck? Ask how to do it' },
    page: { label: 'Page', icon: AppWindow, hint: 'Any screen of the app, with all its features' },
  };

// ── bits ────────────────────────────────────────────────────────────────────

function Empty({ children }: { children: ReactNode }) {
  return <p className="px-3 py-8 text-center text-[13px] text-muted-foreground">{children}</p>;
}
function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <input
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-8 w-full rounded-md border bg-card pr-2 pl-7 text-[13px] outline-none focus:border-primary"
      />
    </div>
  );
}
/** right-click menu on a row: the only way off the board */
function RowMenu({
  children,
  items,
}: {
  children: ReactNode;
  items: { label: string; onSelect: () => void; icon?: typeof X }[];
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-52">
        {items.map((it, i) => (
          <ContextMenuItem key={it.label} onSelect={it.onSelect}>
            {it.icon && <it.icon className="size-4" />} {it.label}
            {i === 0 && <ContextMenuSeparator className="hidden" />}
          </ContextMenuItem>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  );
}
const useDebounced = (v: string, ms = 300) => {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
};

// ── Clients ─────────────────────────────────────────────────────────────────

function ClientsWidget() {
  const router = useRouter();
  const { clientId, pickClient } = useSelection();
  const [q, setQ] = useState('');
  const search = useDebounced(q);
  const list = clientHooks.useList({
    page: 1,
    limit: 50,
    search: search || undefined,
    sortBy: 'updatedAt',
    sortDir: 'desc',
  });
  const rows = (list.data?.data ?? []) as ClientListItem[];
  return (
    <div className="flex h-full flex-col gap-2 p-2">
      <SearchBox value={q} onChange={setQ} placeholder="Search clients…" />
      <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
        {list.isLoading && <Empty>Loading…</Empty>}
        {!list.isLoading && !rows.length && <Empty>No client matches.</Empty>}
        {rows.map(c => (
          <RowMenu
            key={c.id}
            items={[
              {
                label: 'Open client page',
                icon: ExternalLink,
                onSelect: () => router.push(`/clients/${c.id}`),
              },
              {
                label: 'Open in a new tab',
                icon: ExternalLink,
                onSelect: () => window.open(`/clients/${c.id}`, '_blank'),
              },
            ]}
          >
            <li>
              <button
                type="button"
                onClick={() => pickClient(c.id, c.name)}
                className={cn(
                  'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] transition-colors',
                  clientId === c.id ? 'bg-primary/10 ring-1 ring-primary/40' : 'hover:bg-accent'
                )}
              >
                <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                <span className="shrink-0 rounded bg-muted px-1.5 text-[11px] text-muted-foreground">
                  {clientKind(c)}
                </span>
                <span className="shrink-0 text-[11.5px] text-muted-foreground tabular">
                  {c._count?.spocs ?? 0} SPOCs
                </span>
              </button>
            </li>
          </RowMenu>
        ))}
      </ul>
    </div>
  );
}

// ── SPOCs ───────────────────────────────────────────────────────────────────

function SpocsWidget() {
  const router = useRouter();
  const { clientId, clientName, spocId, pickSpoc, compare, toggleCompare } = useSelection();
  const [q, setQ] = useState('');
  const [onlyPicked, setOnlyPicked] = useState(true);
  const search = useDebounced(q);
  const scoped = onlyPicked && !!clientId;
  const list = spocHooks.useList({
    page: 1,
    limit: 60,
    search: search || undefined,
    ...(scoped && { clientId: clientId! }),
  });
  const rows = (list.data?.data ?? []) as Spoc[];
  return (
    <div className="flex h-full flex-col gap-2 p-2">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <SearchBox value={q} onChange={setQ} placeholder="Search SPOCs…" />
        </div>
        {clientId && (
          <button
            type="button"
            onClick={() => setOnlyPicked(v => !v)}
            className={cn(
              'h-8 max-w-40 truncate rounded-md border px-2 text-[12px] font-medium',
              scoped ? 'border-primary bg-primary/10 text-primary' : 'bg-card text-muted-foreground'
            )}
            title="Only the picked client's SPOCs"
          >
            {scoped ? `Only ${clientName ?? 'picked'}` : 'All clients'}
          </button>
        )}
      </div>
      <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
        {list.isLoading && <Empty>Loading…</Empty>}
        {!list.isLoading && !rows.length && (
          <Empty>{scoped ? 'This client has no SPOCs yet.' : 'No SPOC matches.'}</Empty>
        )}
        {rows.map(s => (
          <RowMenu
            key={s.id}
            items={[
              {
                label: compare.includes(s.id) ? 'Remove from compare' : 'Add to compare',
                icon: GitCompareArrows,
                onSelect: () => toggleCompare(s.id),
              },
              {
                label: 'Open SPOC page',
                icon: ExternalLink,
                onSelect: () => router.push(`/spocs/${s.id}`),
              },
              {
                label: 'Open client page',
                icon: ExternalLink,
                onSelect: () => router.push(`/clients/${s.client.id}`),
              },
            ]}
          >
            <li>
              <div
                className={cn(
                  'flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] transition-colors',
                  spocId === s.id ? 'bg-primary/10 ring-1 ring-primary/40' : 'hover:bg-accent'
                )}
              >
                <button
                  type="button"
                  onClick={() => pickSpoc(s.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block truncate font-medium">{fullName(s)}</span>
                  <span className="block truncate text-[11.5px] text-muted-foreground">
                    {[s.designation, scoped ? null : s.client?.name].filter(Boolean).join(' · ') ||
                      '—'}
                  </span>
                </button>
                {s.salesStatus && (
                  <span className="shrink-0 rounded bg-muted px-1.5 text-[11px] text-muted-foreground">
                    {s.salesStatus.label}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => toggleCompare(s.id)}
                  className={cn(
                    'shrink-0 rounded p-1',
                    compare.includes(s.id)
                      ? 'bg-violet-100 text-violet-700 dark:bg-violet-950'
                      : 'text-muted-foreground hover:bg-accent'
                  )}
                  title={compare.includes(s.id) ? 'In compare — click to remove' : 'Add to compare'}
                >
                  <GitCompareArrows className="size-3.5" />
                </button>
              </div>
            </li>
          </RowMenu>
        ))}
      </ul>
    </div>
  );
}

// ── Activity ────────────────────────────────────────────────────────────────

function ActivityWidget() {
  const { clientId, clientName } = useSelection();
  const q = useQuery({
    queryKey: ['workspace', 'activity', clientId],
    queryFn: () =>
      clientId
        ? clientsApi.activities(clientId, { limit: 30 })
        : reportsApi.activities({ limit: 30 }),
  });
  return (
    <div className="h-full overflow-y-auto p-2">
      <p className="mb-1 px-1 text-[12px] text-muted-foreground">
        {clientId ? `At ${clientName ?? 'the picked client'}` : 'Across your clients'}
      </p>
      <ActivityTimeline items={q.data?.data} loading={q.isLoading} showClient={!clientId} compact />
    </div>
  );
}

// ── Client details ──────────────────────────────────────────────────────────

function ClientWidget() {
  const router = useRouter();
  const { clientId } = useSelection();
  const d = clientHooks.useDetail(clientId);
  if (!clientId) return <Empty>Pick a client in a Clients pane.</Empty>;
  if (d.isLoading || !d.data) return <Empty>Loading…</Empty>;
  const c = d.data;
  const hq = c.locations?.find(l => l.isPrimary) ?? c.locations?.[0];
  const facts: [string, ReactNode][] = [
    ['Type', clientKind(c)],
    ['Business unit', c.businessUnit?.name],
    ['Where', [hq?.city ?? hq?.district, hq?.state].filter(Boolean).join(', ')],
    ['Office email', c.email],
    ['Office phone', c.phone],
    [
      'Website',
      c.website && (
        <a
          href={c.website}
          target="_blank"
          rel="noreferrer"
          className="text-primary hover:underline"
        >
          {c.website.replace(/^https?:\/\//, '')}
        </a>
      ),
    ],
    ['Handled by', c.assignments?.map(a => fullName(a.user)).join(', ')],
    ...(c.institution
      ? ([
          ['Institution', c.institution.instituteType?.label],
          ['NAAC', c.institution.naacGrade],
          ['Affiliated to', c.institution.affiliatingUniversity],
        ] as [string, ReactNode][])
      : []),
    ...(c.company
      ? ([
          ['Industry', c.industry?.label],
          ['CIN', c.cin],
        ] as [string, ReactNode][])
      : []),
    ...(c.govt
      ? ([
          ['Body type', c.govt.orgType?.label],
          ['Ministry', c.govt.ministryName],
        ] as [string, ReactNode][])
      : []),
  ];
  return (
    <div className="h-full overflow-y-auto p-3">
      <RowMenu
        items={[
          {
            label: 'Open client page',
            icon: ExternalLink,
            onSelect: () => router.push(`/clients/${c.id}`),
          },
        ]}
      >
        <h3 className="cursor-context-menu text-[15px] leading-snug font-bold">{c.name}</h3>
      </RowMenu>
      <p className="mb-2 text-[12px] text-muted-foreground">
        {c._count?.spocs ?? 0} SPOCs · {c.status.toLowerCase()} · right-click the name to open its
        page
      </p>
      <dl className="grid grid-cols-[7rem_1fr] gap-x-2 gap-y-1 text-[13px]">
        {facts
          .filter(([, v]) => v !== null && v !== undefined && v !== '')
          .map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="min-w-0 truncate">{v}</dd>
            </div>
          ))}
      </dl>
      {!!c.notes?.length && (
        <div className="mt-3">
          <p className="mb-1 text-[12px] font-semibold text-muted-foreground uppercase">
            Latest notes
          </p>
          <ul className="space-y-1">
            {c.notes.slice(0, 3).map(n => (
              <li key={n.id} className="rounded-md bg-muted/60 px-2 py-1 text-[12.5px]">
                {n.content.slice(0, 160)}
                <span className="block text-[11px] text-muted-foreground">
                  {fullName(n.author)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ── SPOC details ────────────────────────────────────────────────────────────

type Contact = {
  id: string;
  kind: 'EMAIL' | 'PHONE' | 'LINKEDIN';
  value: string;
  status: string;
  isMain: boolean;
  foundAt: { name: string } | null;
};

function SpocWidget() {
  const router = useRouter();
  const { spocId } = useSelection();
  const d = spocHooks.useDetail(spocId);
  if (!spocId) return <Empty>Pick a SPOC in a SPOCs pane.</Empty>;
  if (d.isLoading || !d.data) return <Empty>Loading…</Empty>;
  const s = d.data;
  const contacts = ((s as unknown as { contacts?: Contact[] }).contacts ?? []) as Contact[];
  return (
    <div className="h-full overflow-y-auto p-3">
      <RowMenu
        items={[
          {
            label: 'Open SPOC page',
            icon: ExternalLink,
            onSelect: () => router.push(`/spocs/${s.id}`),
          },
          {
            label: 'Open client page',
            icon: ExternalLink,
            onSelect: () => router.push(`/clients/${s.client.id}`),
          },
        ]}
      >
        <h3 className="cursor-context-menu text-[15px] font-bold">{fullName(s)}</h3>
      </RowMenu>
      <p className="mb-2 text-[12.5px] text-muted-foreground">
        {[s.designation, s.client?.name].filter(Boolean).join(' · ')}
        {s.salesStatus && (
          <span className="ml-1 rounded bg-muted px-1.5">{s.salesStatus.label}</span>
        )}
      </p>
      <p className="mb-1 text-[12px] font-semibold text-muted-foreground uppercase">Contact list</p>
      <ul className="space-y-1">
        {(contacts.length
          ? contacts
          : ([
              s.email && {
                id: 'e',
                kind: 'EMAIL',
                value: s.email,
                status: 'UNVERIFIED',
                isMain: true,
                foundAt: null,
              },
              s.phone && {
                id: 'p',
                kind: 'PHONE',
                value: s.phone,
                status: 'UNVERIFIED',
                isMain: true,
                foundAt: null,
              },
            ].filter(Boolean) as Contact[])
        ).map(c => (
          <li
            key={c.id}
            className={cn(
              'flex items-center gap-2 rounded-md px-2 py-1 text-[13px]',
              c.status === 'WRONG'
                ? 'bg-rose-50 text-rose-700 line-through dark:bg-rose-950/40'
                : 'bg-muted/50'
            )}
          >
            {c.kind === 'EMAIL' ? (
              <Mail className="size-3.5 shrink-0" />
            ) : c.kind === 'PHONE' ? (
              <Phone className="size-3.5 shrink-0" />
            ) : (
              <ExternalLink className="size-3.5 shrink-0" />
            )}
            {c.kind === 'PHONE' ? (
              <a href={`tel:${c.value}`} className="min-w-0 flex-1 truncate hover:text-primary">
                {c.value}
              </a>
            ) : c.kind === 'EMAIL' ? (
              <a href={`mailto:${c.value}`} className="min-w-0 flex-1 truncate hover:text-primary">
                {c.value}
              </a>
            ) : (
              <a
                href={c.value}
                target="_blank"
                rel="noreferrer"
                className="min-w-0 flex-1 truncate hover:text-primary"
              >
                LinkedIn
              </a>
            )}
            {c.isMain && (
              <span className="rounded bg-primary/10 px-1 text-[10.5px] font-semibold text-primary">
                MAIN
              </span>
            )}
            {c.status !== 'UNVERIFIED' && (
              <span className="text-[10.5px] text-muted-foreground">{c.status.toLowerCase()}</span>
            )}
          </li>
        ))}
        {!contacts.length && !s.email && !s.phone && (
          <li className="text-[13px] text-muted-foreground">No email or phone yet.</li>
        )}
      </ul>
    </div>
  );
}

// ── Compare ─────────────────────────────────────────────────────────────────

function CompareCol({ id }: { id: string }) {
  const d = spocHooks.useDetail(id);
  const { toggleCompare } = useSelection();
  const s = d.data;
  return (
    <div className="min-w-44 flex-1 rounded-lg border bg-card p-2.5 text-[13px]">
      {!s ? (
        <Loader2 className="size-4 animate-spin text-muted-foreground" />
      ) : (
        <>
          <div className="mb-1.5 flex items-start gap-1">
            <p className="min-w-0 flex-1 font-semibold">{fullName(s)}</p>
            <button
              type="button"
              onClick={() => toggleCompare(id)}
              className="rounded p-0.5 text-muted-foreground hover:bg-accent"
              aria-label="Remove from compare"
            >
              <X className="size-3.5" />
            </button>
          </div>
          {(
            [
              ['Client', s.client?.name],
              ['Designation', s.designation],
              ['Sales status', s.salesStatus?.label],
              ['Email', s.email],
              ['Phone', [s.phone, s.phone2, s.phone3].filter(Boolean).join(', ')],
              ['Handler', s.handler && fullName(s.handler)],
              ['Email check', s.emailStatus?.toLowerCase()],
            ] as [string, string | null | undefined][]
          ).map(([k, v]) => (
            <div key={k} className="border-t py-1">
              <p className="text-[11px] text-muted-foreground">{k}</p>
              <p className="truncate">{v || '—'}</p>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
function CompareWidget() {
  const { compare, clearCompare } = useSelection();
  if (!compare.length)
    return (
      <Empty>Click ⇄ on SPOCs (or right-click → Add to compare) — up to 4 side by side.</Empty>
    );
  return (
    <div className="flex h-full flex-col gap-2 p-2">
      <div className="flex items-center text-[12px] text-muted-foreground">
        {compare.length} of 4
        <button
          type="button"
          onClick={clearCompare}
          className="ml-auto text-primary hover:underline"
        >
          Clear
        </button>
      </div>
      <div className="flex min-h-0 flex-1 gap-2 overflow-auto">
        {compare.map(id => (
          <CompareCol key={id} id={id} />
        ))}
      </div>
    </div>
  );
}

// ── My tasks ────────────────────────────────────────────────────────────────

function TasksWidget() {
  const { lanes, loading } = useMyWork();
  const { pickClient } = useSelection();
  const items = [
    ...lanes.overdue.map(t => ({ t, tone: 'text-rose-600', tag: 'Overdue' })),
    ...lanes.today.map(t => ({ t, tone: 'text-amber-600', tag: 'Today' })),
    ...lanes.next.map(t => ({ t, tone: 'text-blue-600', tag: 'Soon' })),
  ];
  if (loading) return <Empty>Loading…</Empty>;
  if (!items.length) return <Empty>Nothing due — add follow-ups on your clients.</Empty>;
  return (
    <ul className="h-full space-y-1 overflow-y-auto p-2">
      {items.map(({ t, tone, tag }) => (
        <li key={t.id}>
          <button
            type="button"
            onClick={() => pickClient(t.client.id, t.client.name)}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-accent"
          >
            <span className={cn('w-14 shrink-0 text-[11px] font-bold', tone)}>{tag}</span>
            <span className="min-w-0 flex-1 truncate">{t.title}</span>
            <span className="max-w-28 shrink-0 truncate text-[11.5px] text-muted-foreground">
              {t.client.name}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

// ── Notes ───────────────────────────────────────────────────────────────────

const PAD_KEY = 'crm:workspace:pad';
function NotesWidget() {
  const qc = useQueryClient();
  const { clientId, clientName } = useSelection();
  const [pad, setPad] = useState(() => {
    try {
      return localStorage.getItem(PAD_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!clientId || !note.trim()) return;
    setBusy(true);
    try {
      await clientsApi.addNote(clientId, note.trim());
      setNote('');
      toast.success(`Note added to ${clientName ?? 'the client'}`);
      void qc.invalidateQueries({ queryKey: clientHooks.keys.all });
    } catch (e) {
      toast.error((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex h-full flex-col gap-2 p-2">
      <textarea
        value={pad}
        onChange={e => {
          setPad(e.target.value);
          try {
            localStorage.setItem(PAD_KEY, e.target.value);
          } catch {
            /* private mode */
          }
        }}
        placeholder="Your scratch pad — only you see it, kept on this computer"
        className="min-h-0 flex-1 resize-none rounded-md border bg-amber-50/60 p-2 text-[13px] outline-none focus:border-amber-400 dark:bg-amber-950/20"
      />
      {clientId && (
        <div className="flex gap-1.5">
          <input
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder={`Note on ${clientName ?? 'the picked client'}…`}
            className="h-8 min-w-0 flex-1 rounded-md border bg-card px-2 text-[13px] outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={() => void save()}
            disabled={!note.trim() || busy}
            className="h-8 rounded-md bg-primary px-2.5 text-[12.5px] font-semibold text-primary-foreground disabled:opacity-50"
          >
            Add
          </button>
        </div>
      )}
    </div>
  );
}

// ── AI helper ───────────────────────────────────────────────────────────────

function AiWidget() {
  const { clientName } = useSelection();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [a, setA] = useState<
    (GuideAnswer & { quota?: { max: number | null; used: number } }) | null
  >(null);
  const ask = async () => {
    if (!q.trim()) return;
    setBusy(true);
    try {
      setA(await guideApi.ask(q.trim(), '/workspace?tab=workspace'));
      setQ('');
    } catch (e) {
      toast.error((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex h-full flex-col gap-2 p-2">
      <div className="min-h-0 flex-1 overflow-y-auto text-[13px]">
        {!a && !busy && (
          <p className="text-muted-foreground">
            Stuck? Ask how to do something
            {clientName ? ` — e.g. “how do I log a meeting for ${clientName}?”` : '.'} Answers count
            against your Disha limit.
          </p>
        )}
        {busy && (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Thinking…
          </p>
        )}
        {a && (
          <div className="space-y-1.5">
            <p>{a.say}</p>
            {a.steps.length > 0 && (
              <ol className="list-decimal pl-5">
                {a.steps.map(s => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            )}
            {a.links.map(l => (
              <Link key={l.href} href={l.href} className="mr-2 text-primary hover:underline">
                {l.label} →
              </Link>
            ))}
            {a.quota?.max != null && (
              <p className="text-[11px] text-muted-foreground">
                {a.quota.max - a.quota.used} questions left
              </p>
            )}
          </div>
        )}
      </div>
      <form
        className="flex gap-1.5"
        onSubmit={e => {
          e.preventDefault();
          void ask();
        }}
      >
        <input
          value={q}
          onChange={e => setQ(e.target.value)}
          maxLength={500}
          placeholder="Ask the AI helper…"
          className="h-8 min-w-0 flex-1 rounded-md border bg-card px-2 text-[13px] outline-none focus:border-primary"
        />
        <button
          type="submit"
          disabled={!q.trim() || busy}
          className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground disabled:opacity-50"
          aria-label="Ask"
        >
          <Send className="size-3.5" />
        </button>
      </form>
    </div>
  );
}

// ── Page: any screen, the real one ──────────────────────────────────────────

/** the screens a Page pane can show; "@client" / "@spoc" follow what is picked in the other panes */
export const PAGE_ROUTES: { value: string; label: string }[] = [
  { value: '/clients', label: 'Clients (full table)' },
  { value: '/spocs', label: 'SPOCs (full table)' },
  { value: '@client', label: 'Picked client’s page' },
  { value: '@spoc', label: 'Picked SPOC’s page' },
  { value: '/approvals', label: 'Approvals' },
  { value: '/outreach', label: 'Outreach' },
  { value: '/pipeline-runs', label: 'Pipeline runs' },
  { value: '/reports', label: 'Reports' },
  { value: '/ai-canvas', label: 'AI Canvas' },
  { value: '/map', label: 'Office map' },
  { value: '/org', label: 'Org chart' },
  { value: '/notifications', label: 'Notifications' },
];

function PageWidget({ route = '/clients' }: { route?: string }) {
  const { clientId, spocId } = useSelection();
  const src =
    route === '@client'
      ? clientId
        ? `/clients/${clientId}`
        : null
      : route === '@spoc'
        ? spocId
          ? `/spocs/${spocId}`
          : null
        : route;
  if (!src)
    return (
      <Empty>
        {route === '@client' ? 'Pick a client in a Clients pane.' : 'Pick a SPOC in a SPOCs pane.'}
      </Empty>
    );
  // the real page in a frame: every feature it has; the app hides its own sidebar / top bar inside
  return (
    <iframe key={src} src={src} title="Page" className="h-full w-full border-0 bg-background" />
  );
}

export const WIDGET_BODY: Record<WidgetKind, (pane: { route?: string }) => ReactNode> = {
  page: p => <PageWidget route={p.route} />,
  clients: () => <ClientsWidget />,
  spocs: () => <SpocsWidget />,
  activity: () => <ActivityWidget />,
  client: () => <ClientWidget />,
  spoc: () => <SpocWidget />,
  compare: () => <CompareWidget />,
  tasks: () => <TasksWidget />,
  notes: () => <NotesWidget />,
  ai: () => <AiWidget />,
};
