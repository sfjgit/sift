// File: CommandView.tsx
// Path: src/features/workspace/CommandView.tsx
//
// THE ONE VIEW (15 Dec 2026) — CASPA's combined_spoc_dashboard.php as a single operating screen.
//
// The CEO's ask from the 14 Dec review: do everything on one screen. A salesperson lands here,
// sees their own slice, and works it without leaving the page:
//   • owner switch (Mine / My team / Everyone) scopes the whole screen at once
//   • action pills carry live counts (My MQL, Call priority, MQL, SQL) and filter the table in place
//   • a Clients ⇄ SPOCs toggle flips the records table, like CASPA's "switch to Clients"
//   • every row has the same actions on a right-click and on the "⋯" button — open, mark the lead,
//     star a key account, start a campaign, add a SPOC — so nothing needs a separate page
//
// It reuses the dashboard's coverage summary (cards + the funnel counts), the SPOC and client
// lists, and the app's RowMenu / ContextMenu. The deep analytics (category report, CSR spend,
// breakdowns) stay on /dashboard; this screen is for doing.

'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AtSign,
  Building2,
  CheckCheck,
  ContactRound,
  Eye,
  ExternalLink,
  History,
  Megaphone,
  Pencil,
  Phone,
  Search,
  Star,
  Target,
  TrendingUp,
  UserPlus,
  UserX,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Combobox } from '@/components/pickers/Combobox';
import { StatCard } from '@/components/common/StatCard';
import { Panel } from '@/components/common/Panel';
import { EmptyState } from '@/components/common/states';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import {
  RowActionsButton,
  menuItems,
  type RowMenu,
  type RowMenuItem,
} from '@/components/data-table/RowMenu';
import { LeadBadge } from '@/features/spocs/LeadMark';
import { usePermissions } from '@/features/auth/usePermissions';
import { useMasters, spocHooks, clientHooks } from '@/hooks/queries';
import { useDebounce } from 'use-debounce';
import { coverageApi, spocsApi } from '@/lib/api/endpoints';
import { useUi } from '@/stores/ui';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Spoc, ClientListItem, LeadStage } from '@/types/crm';

type Owner = 'me' | 'team' | 'all';
type ViewOf = 'spocs' | 'clients';
/** which action pill is active — it filters the SPOC table in place */
type Mark = 'none' | 'mql' | 'sql' | 'call';

const OWNERS: { value: Owner; label: string }[] = [
  { value: 'me', label: 'Mine' },
  { value: 'team', label: 'My team' },
  { value: 'all', label: 'Everyone' },
];

const ROWS = 50;

/** ₹ the way the business says it: ₹1,308 Cr, ₹5.2 L */
const crore = (v: string | number | null) => {
  const n = Number(v) || 0;
  if (!n) return '—';
  if (n >= 1e7) return `₹${fmtNumber(Math.round(n / 1e7))} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1)} L`;
  return `₹${fmtNumber(n)}`;
};

export function CommandView() {
  const { can } = usePermissions();
  const router = useRouter();
  const qc = useQueryClient();
  const { openSpocDialog } = useUi();

  const [owner, setOwner] = useState<Owner>('me');
  const [view, setView] = useState<ViewOf>(() => (can('spocs.read') ? 'spocs' : 'clients'));
  const [buId, setBuId] = useState<string | null>(null);
  const [slId, setSlId] = useState<string | null>(null);
  const [mark, setMark] = useState<Mark>('none');
  const [text, setText] = useState('');
  const [search] = useDebounce(text.trim(), 300);

  const bus = useMasters('business-units').data ?? [];
  const sls = useMasters('service-lines').data ?? [];

  // cards + the funnel counts behind the pills — same owner / BU / SL slice
  const summaryParams = useMemo(
    () => ({
      owner,
      businessUnitId: buId || undefined,
      serviceLineId: slId || undefined,
      search: search || undefined,
    }),
    [owner, buId, slId, search]
  );
  const canClients = can('clients.read');
  const canSpocs = can('spocs.read');
  const summary = useQuery({
    queryKey: ['coverage', 'summary', summaryParams],
    queryFn: () => coverageApi.summary(summaryParams),
    enabled: canClients,
  });
  const d = summary.data;

  // A lead, an admin or a new joiner owns nothing yet, so "Mine" opens on a screen of zeros and
  // the whole CRM reads as empty. Widen to everyone once, the first time an own slice with no
  // filters on it comes back with nothing — after that the switch is the person's to make.
  const widened = useRef(false);
  useEffect(() => {
    if (widened.current || owner !== 'me' || !summary.isSuccess) return;
    if (buId || slId || search) return;
    if ((d?.clients.total ?? 0) === 0 && (d?.spocs.total ?? 0) === 0) {
      widened.current = true;
      setOwner('all');
    }
  }, [owner, summary.isSuccess, d, buId, slId, search]);

  // ── records: the SPOC slice (owner + BU + SL + the active pill) ──
  const spocParams = useMemo(
    () => ({
      handledBy: owner === 'all' ? undefined : owner,
      businessUnitId: buId || undefined,
      serviceLineId: slId || undefined,
      leadStage: mark === 'mql' ? 'MQL' : mark === 'sql' ? 'SQL' : undefined,
      callPriority: mark === 'call' ? 'true' : undefined,
      search: search || undefined,
      limit: ROWS,
    }),
    [owner, buId, slId, mark, search]
  );
  const spocList = spocHooks.useList(spocParams, { enabled: view === 'spocs' && canSpocs });

  // ── records: the client slice (the "switch to Clients") ──
  const clientParams = useMemo(
    () => ({
      assignedTo: owner === 'all' ? undefined : owner,
      businessUnitId: buId || undefined,
      serviceLineId: slId || undefined,
      search: search || undefined,
      limit: ROWS,
    }),
    [owner, buId, slId, search]
  );
  const clientList = clientHooks.useList(clientParams, { enabled: view === 'clients' && canClients });

  const list = view === 'spocs' ? spocList : clientList;
  const total = list.data?.meta.total ?? 0;
  const shown = list.data?.data.length ?? 0;

  const toggle = (m: Mark) => setMark(cur => (cur === m ? 'none' : m));
  const slice = [buId && `businessUnitId=${buId}`, slId && `serviceLineId=${slId}`]
    .filter(Boolean)
    .join('&');

  // mutate a lead / key-account from a row, then refresh the counts and both lists
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['coverage'] });
    void qc.invalidateQueries({ queryKey: spocHooks.keys.all });
  };
  const setLead = async (id: string, body: { stage?: LeadStage; callPriority?: boolean }, msg: string) => {
    try {
      await spocsApi.setLead(id, body);
      refresh();
      toast.success(msg);
    } catch {
      toast.error('Could not update the lead');
    }
  };
  const star = async (s: Spoc) => {
    try {
      await spocsApi.toggleKeyAccount(s.id);
      refresh();
      toast.success(s.keyAccountUser ? 'Removed from key accounts' : 'Marked key account');
    } catch {
      toast.error('Could not update');
    }
  };

  // ── the row actions, defined once — shown on the "⋯" button AND the right-click ──
  const spocMenu: RowMenu<Spoc> = s => [
    { label: 'Open SPOC', icon: Eye, onSelect: () => router.push(`/spocs/${s.id}`) },
    { label: 'Open client', icon: Building2, onSelect: () => router.push(`/clients/${s.client.id}`) },
    can('spocs.update') && {
      label: 'Mark MQL',
      icon: Target,
      separatorBefore: true,
      onSelect: () => void setLead(s.id, { stage: 'MQL' }, 'Marked MQL'),
    },
    can('spocs.update') && {
      label: 'Mark SQL',
      icon: TrendingUp,
      onSelect: () => void setLead(s.id, { stage: 'SQL' }, 'Marked SQL'),
    },
    can('spocs.update') && {
      label: s.callPriority ? 'Clear call-today' : 'Flag to call today',
      icon: Phone,
      onSelect: () => void setLead(s.id, { callPriority: !s.callPriority }, 'Call flag updated'),
    },
    can('spocs.update') &&
      s.leadStage !== 'NONE' && {
        label: 'Clear lead stage',
        onSelect: () => void setLead(s.id, { stage: 'NONE' }, 'Lead stage cleared'),
      },
    can('spocs.update') && {
      label: s.keyAccountUser ? 'Unstar key account' : 'Star key account',
      icon: Star,
      separatorBefore: true,
      onSelect: () => void star(s),
    },
    {
      label: 'Campaign messages',
      icon: History,
      onSelect: () => router.push(`/spocs/${s.id}#messages`),
    },
    can('outreach.manage') && {
      label: 'New campaign for client',
      icon: Megaphone,
      onSelect: () => router.push(`/campaigns/new?clientId=${s.client.id}`),
    },
    can('spocs.create') && {
      label: 'Add another SPOC here',
      icon: UserPlus,
      onSelect: () => openSpocDialog({ clientId: s.client.id }),
    },
  ];

  const clientMenu: RowMenu<ClientListItem> = c => [
    { label: 'Open client', icon: Eye, onSelect: () => router.push(`/clients/${c.id}`) },
    can('spocs.create') && {
      label: 'Add SPOC',
      icon: UserPlus,
      onSelect: () => openSpocDialog({ clientId: c.id }),
    },
    can('outreach.manage') && {
      label: 'New campaign',
      icon: Megaphone,
      onSelect: () => router.push(`/campaigns/new?clientId=${c.id}`),
    },
    can('clients.update') && {
      label: 'Edit',
      icon: Pencil,
      separatorBefore: true,
      onSelect: () => router.push(`/clients/${c.id}?edit=1`),
    },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {/* ── toolbar: records view · who · unit · line · search ── */}
      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          value={view}
          onChange={v => {
            setView(v);
            if (v === 'clients') setMark('none');
          }}
          options={[
            { value: 'spocs', label: 'SPOCs' },
            { value: 'clients', label: 'Clients' },
          ]}
        />
        <Segmented value={owner} onChange={setOwner} options={OWNERS} />
        <Combobox
          value={buId}
          onChange={setBuId}
          options={bus.filter(b => b.isActive).map(b => ({ value: b.id, label: b.name }))}
          placeholder="All business units"
          clearable
          className="w-40"
        />
        <Combobox
          value={slId}
          onChange={setSlId}
          options={sls.filter(s => s.isActive).map(s => ({ value: s.id, label: s.name }))}
          placeholder="All service lines"
          clearable
          className="w-40"
        />
        <div className="relative min-w-40 flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder={view === 'spocs' ? 'Search name, client…' : 'Search client…'}
            aria-label="Search"
            className="h-9 pl-8"
          />
        </div>
      </div>

      {/* ── action pills: funnel filters (live counts) + the CASPA surfaces ── */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Work this slice">
        <Pill
          label={owner === 'me' ? 'My call priority' : 'Call priority'}
          icon={Phone}
          count={d?.funnel.callPriority}
          loading={summary.isLoading}
          active={mark === 'call'}
          disabled={view === 'clients'}
          onClick={() => toggle('call')}
          tone="warning"
        />
        <Pill
          label={owner === 'me' ? 'My MQL' : 'MQL'}
          icon={Target}
          count={d?.funnel.mql}
          loading={summary.isLoading}
          active={mark === 'mql'}
          disabled={view === 'clients'}
          onClick={() => toggle('mql')}
          tone="info"
        />
        <Pill
          label={owner === 'me' ? 'My SQL' : 'SQL'}
          icon={TrendingUp}
          count={d?.funnel.sql}
          loading={summary.isLoading}
          active={mark === 'sql'}
          disabled={view === 'clients'}
          onClick={() => toggle('sql')}
          tone="success"
        />
        {mark !== 'none' && (
          <Button variant="ghost" size="sm" onClick={() => setMark('none')}>
            Clear filter
          </Button>
        )}

        <span className="mx-1 h-5 w-px bg-border" aria-hidden />

        {/* the rest of CASPA's toolbar — real surfaces we already have */}
        <Button asChild variant="outline" size="sm" title="Approvals queue">
          <Link href="/spoc-releases">
            <CheckCheck /> Approvals
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm" title="Email & WhatsApp campaigns">
          <Link href="/campaigns">
            <Megaphone /> Campaigns
          </Link>
        </Button>
        <Button
          asChild
          variant="outline"
          size="sm"
          title="The full SPOC Dashboard: gaps, CSR spend, category report"
        >
          <Link href="/dashboard">
            <ExternalLink /> Full dashboard
          </Link>
        </Button>

        <span className="ml-auto" />
        {can('outreach.manage') && (
          <Button size="sm" asChild>
            <Link href={`/campaigns/new${slice ? `?${slice}` : ''}`}>
              <Megaphone /> New campaign for these
            </Link>
          </Button>
        )}
      </div>

      {/* ── headline cards ── */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
        <StatCard compact label="Total clients" value={d?.clients.total} icon={Building2} href="/clients" loading={summary.isLoading} />
        <StatCard compact label="Clients (with SPOC)" value={d?.clients.withSpoc} icon={ContactRound} accent="success" loading={summary.isLoading} />
        <StatCard compact label="Clients without SPOC" value={d?.clients.withoutSpoc} icon={UserX} accent="danger" href="/clients?missing=spocs" loading={summary.isLoading} />
        <StatCard compact label="SPOCs" value={d?.spocs.total} icon={ContactRound} href="/spocs" loading={summary.isLoading} />
        <StatCard compact label="Unique emails" value={d?.spocs.uniqueEmails} icon={AtSign} accent="info" loading={summary.isLoading} />
      </div>

      {/* ── the records, right here ── */}
      <Panel
        title={view === 'spocs' ? 'SPOCs' : 'Clients'}
        description={
          list.isLoading
            ? 'Loading…'
            : `${fmtNumber(shown)} shown${total > shown ? ` of ${fmtNumber(total)} — refine to see the rest` : ''} · right-click a row for its actions`
        }
        className="flex min-h-0 flex-1 flex-col"
        bodyClassName="min-h-0 flex-1 overflow-auto p-0"
      >
        {list.isLoading ? (
          <div className="space-y-2 p-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-full" />
            ))}
          </div>
        ) : !shown ? (
          <EmptyState
            compact
            title="Nothing in this slice"
            description={
              mark !== 'none'
                ? 'No rows match this mark here. Clear the filter, or widen the owner to Everyone.'
                : 'Nothing for this owner, business unit or service line.'
            }
          />
        ) : view === 'spocs' ? (
          <SpocTable rows={spocList.data?.data ?? []} menu={spocMenu} canEdit={can('spocs.update')} />
        ) : (
          <ClientTable rows={clientList.data?.data ?? []} menu={clientMenu} />
        )}
      </Panel>
    </div>
  );
}

/** wrap a row so a right-click anywhere on it opens the same actions as the "⋯" button */
function RowContext({ items, children }: { items: RowMenuItem[]; children: React.ReactNode }) {
  if (!items.length) return <>{children}</>;
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-52">
        {items.map(it => (
          <div key={it.label}>
            {it.separatorBefore && <ContextMenuSeparator />}
            <ContextMenuItem
              variant={it.destructive ? 'destructive' : 'default'}
              onSelect={() => it.onSelect()}
            >
              {it.icon && <it.icon className={it.iconClass} />} {it.label}
            </ContextMenuItem>
          </div>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  );
}

function SpocTable({
  rows,
  menu,
  canEdit,
}: {
  rows: Spoc[];
  menu: RowMenu<Spoc>;
  canEdit: boolean;
}) {
  const router = useRouter();
  return (
    <table className="crm-sheet w-full">
      <thead className="sticky top-0 z-10 bg-background">
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Client</th>
          <th scope="col">Designation</th>
          <th scope="col">State</th>
          <th scope="col">Email</th>
          <th scope="col">Mobile</th>
          <th scope="col">LinkedIn</th>
          <th scope="col">Lead</th>
          <th scope="col" className="w-10" aria-label="Actions" />
        </tr>
      </thead>
      <tbody>
        {rows.map(s => {
          const items = menuItems(menu, s);
          const name = [s.firstName, s.lastName].filter(Boolean).join(' ') || '—';
          return (
            <RowContext key={s.id} items={items}>
              <tr
                className="cursor-default hover:bg-muted/50"
                onDoubleClick={() => router.push(`/spocs/${s.id}`)}
              >
                <td className="font-medium">
                  <Link href={`/spocs/${s.id}`} className="hover:text-primary" data-no-row-click>
                    {name}
                  </Link>
                </td>
                <td className="max-w-[15rem] truncate">
                  <Link href={`/clients/${s.client.id}`} className="hover:text-primary" data-no-row-click>
                    {s.client.name}
                  </Link>
                </td>
                <td className="max-w-[11rem] truncate text-muted-foreground">{s.designation ?? '—'}</td>
                <td className="text-muted-foreground">{s.state ?? '—'}</td>
                <td className="max-w-[13rem] truncate">
                  {s.email ? (
                    <a href={`mailto:${s.email}`} className="hover:text-primary" data-no-row-click>
                      {s.email}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td className="whitespace-nowrap">
                  {s.phone ? (
                    <a href={`tel:${s.phone}`} className="hover:text-primary" data-no-row-click>
                      {s.phone}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td>
                  {s.linkedinUrl ? (
                    <a href={s.linkedinUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline" data-no-row-click>
                      Profile
                    </a>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td>
                  <LeadBadge stage={s.leadStage} callPriority={s.callPriority} />
                  {s.leadStage === 'NONE' && !s.callPriority && (
                    <span className="text-xs text-muted-foreground">{canEdit ? 'right-click →' : '—'}</span>
                  )}
                </td>
                <td className="text-right">
                  <RowActionsButton items={items} label={name} />
                </td>
              </tr>
            </RowContext>
          );
        })}
      </tbody>
    </table>
  );
}

function ClientTable({ rows, menu }: { rows: ClientListItem[]; menu: RowMenu<ClientListItem> }) {
  const router = useRouter();
  return (
    <table className="crm-sheet w-full">
      <thead className="sticky top-0 z-10 bg-background">
        <tr>
          <th scope="col">Client</th>
          <th scope="col">Industry</th>
          <th scope="col">Category</th>
          <th scope="col">State</th>
          <th scope="col" className="text-right">CSR spent</th>
          <th scope="col" className="text-right">SPOCs</th>
          <th scope="col">Status</th>
          <th scope="col" className="w-10" aria-label="Actions" />
        </tr>
      </thead>
      <tbody>
        {rows.map(c => {
          const items = menuItems(menu, c);
          const state = c.locations?.[0]?.state ?? null;
          return (
            <RowContext key={c.id} items={items}>
              <tr
                className="cursor-default hover:bg-muted/50"
                onDoubleClick={() => router.push(`/clients/${c.id}`)}
              >
                <td className="max-w-[18rem] truncate font-medium">
                  <Link href={`/clients/${c.id}`} className="hover:text-primary" data-no-row-click>
                    {c.name}
                  </Link>
                </td>
                <td className="max-w-[11rem] truncate text-muted-foreground">{c.industry?.label ?? '—'}</td>
                <td className="text-muted-foreground">{c.category?.label ?? '—'}</td>
                <td className="text-muted-foreground">{state ?? '—'}</td>
                <td className="text-right tabular text-success">{crore(c.csrSpentRs)}</td>
                <td className="text-right tabular">{fmtNumber(c._count?.spocs ?? 0)}</td>
                <td className="text-muted-foreground">{c.status}</td>
                <td className="text-right">
                  <RowActionsButton items={items} label={c.name} />
                </td>
              </tr>
            </RowContext>
          );
        })}
      </tbody>
    </table>
  );
}

/** an action pill: its live count, and it toggles the table filter */
function Pill({
  label,
  icon: Icon,
  count,
  loading,
  active,
  disabled,
  onClick,
  tone,
}: {
  label: string;
  icon: typeof Phone;
  count?: number;
  loading: boolean;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  tone: 'warning' | 'info' | 'success';
}) {
  const toneRing =
    tone === 'warning'
      ? 'data-[active=true]:border-warning data-[active=true]:bg-warning/10'
      : tone === 'info'
        ? 'data-[active=true]:border-info data-[active=true]:bg-info/10'
        : 'data-[active=true]:border-success data-[active=true]:bg-success/10';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-active={active}
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-2 rounded-lg border bg-card px-3 py-1.5 text-[13px] font-medium transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40',
        toneRing
      )}
    >
      <Icon className="size-4 text-muted-foreground" aria-hidden />
      {label}
      <span className="rounded-full bg-muted px-1.5 py-0.5 text-xs tabular">
        {loading ? '…' : fmtNumber(count ?? 0)}
      </span>
    </button>
  );
}
