// File: CommandView.tsx
// Path: src/features/workspace/CommandView.tsx
//
// THE ONE VIEW (15 Dec 2026) — CASPA's combined_spoc_dashboard.php as a single operating screen.
//
// The CEO's ask from the 14 Dec review: do everything on one screen. A salesperson lands here,
// sees their own slice, and works it without leaving the page:
//   • owner switch (Mine / My team / Everyone) scopes the whole screen at once
//   • action pills carry live counts (My MQL, Call priority, MQL, SQL) and filter the table in place
//   • the data-gap chips (No email / No mobile / No LinkedIn / Any gap / Has… / Duplicate email)
//     filter the table in place and carry live counts, like CASPA's chip row
//   • the grid pages and sorts on the server, so a header click orders all 47k rows, not the page
//   • a Clients ⇄ SPOCs toggle flips the records table, like CASPA's "switch to Clients"
//   • every row has the same actions on a right-click and on the "⋯" button — open, mark the lead,
//     star a key account, start a campaign, add a SPOC — so nothing needs a separate page
//
// It reuses the dashboard's coverage summary (cards + the funnel counts), the SPOC and client
// lists, and the app's RowMenu / ContextMenu. The deep analytics (category report, CSR spend,
// breakdowns) stay on /dashboard; this screen is for doing.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowUpDown,
  AtSign,
  ChevronLeft,
  ChevronRight,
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


/** ₹ the way the business says it: ₹1,308 Cr, ₹5.2 L */
const crore = (v: string | number | null) => {
  const n = Number(v) || 0;
  if (!n) return '—';
  if (n >= 1e7) return `₹${fmtNumber(Math.round(n / 1e7))} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1)} L`;
  return `₹${fmtNumber(n)}`;
};

/** the grid columns a header click can sort — must match the API's sortBy enum */
type SpocSort =
  | 'firstName' | 'clientName' | 'designation' | 'state'
  | 'email' | 'phone' | 'leadStage' | 'createdAt';
type SortDir = 'asc' | 'desc';
interface Sort {
  by: SpocSort;
  dir: SortDir;
}
const DEFAULT_SORT: Sort = { by: 'createdAt', dir: 'desc' };

const PAGE_SIZES = [25, 50, 100] as const;

/**
 * CASPA's chip row. Its rules, kept exactly:
 *   • several specific gaps AND together ("no email AND no mobile")
 *   • "any gap" is a separate mode — picking it clears the specific ones and vice versa
 *   • picking "has X" clears "no X", and picking "no X" clears "has X"
 *   • "Has email & mobile" toggles both at once (CASPA's data-have-combo)
 */
type GapKey = 'email' | 'phone' | 'linkedin';
interface Chips {
  missing: GapKey[];
  has: GapKey[];
  anyGap: boolean;
  dupEmail: boolean;
}
const NO_CHIPS: Chips = { missing: [], has: [], anyGap: false, dupEmail: false };

const chipsActive = (c: Chips) =>
  c.missing.length > 0 || c.has.length > 0 || c.anyGap || c.dupEmail;

function toggleGap(c: Chips, side: 'missing' | 'has', key: GapKey): Chips {
  const other = side === 'missing' ? 'has' : 'missing';
  const on = c[side].includes(key);
  return {
    ...c,
    // a specific gap and "any gap" are different questions — never both
    anyGap: on ? c.anyGap : false,
    [side]: on ? c[side].filter(k => k !== key) : [...c[side], key],
    [other]: c[other].filter(k => k !== key),
  } as Chips;
}

/** CASPA's "Has email & mobile" — one chip, both fields */
function toggleHasBoth(c: Chips): Chips {
  const on = c.has.includes('email') && c.has.includes('phone');
  return on
    ? { ...c, has: c.has.filter(k => k !== 'email' && k !== 'phone') }
    : {
        ...c,
        anyGap: false,
        has: Array.from(new Set([...c.has, 'email', 'phone'])) as GapKey[],
        missing: c.missing.filter(k => k !== 'email' && k !== 'phone'),
      };
}

export function CommandView() {
  const { can } = usePermissions();
  const router = useRouter();
  const qc = useQueryClient();
  const { openSpocDialog } = useUi();

  // null = the person has not chosen yet, so the probe below may widen for them
  const [ownerPick, setOwnerPick] = useState<Owner | null>(null);
  const [view, setView] = useState<ViewOf>(() => (can('spocs.read') ? 'spocs' : 'clients'));
  const [buId, setBuId] = useState<string | null>(null);
  const [slId, setSlId] = useState<string | null>(null);
  const [mark, setMark] = useState<Mark>('none');
  const [chips, setChips] = useState<Chips>(NO_CHIPS);
  const [limit, setLimit] = useState<number>(50);
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT);
  const [text, setText] = useState('');
  const [search] = useDebounce(text.trim(), 300);

  const bus = useMasters('business-units').data ?? [];
  const sls = useMasters('service-lines').data ?? [];

  const canClients = can('clients.read');
  const canSpocs = can('spocs.read');

  // A lead, an admin or a new joiner owns nothing yet, so "Mine" would open on a screen of zeros
  // and the whole CRM would read as empty. Ask once — unfiltered, always for "me" — whether this
  // person owns anything at all, and start on Everyone if they do not.
  //
  // Derived, not set from an effect: setting owner inside an effect that watches the summary it
  // feeds is a cascading render and a circular dependency. Probing "me" separately breaks the
  // cycle, and while no filters are set it shares a cache entry with the summary below, so the
  // common case costs no extra request.
  const ownProbe = useQuery({
    queryKey: ['coverage', 'summary', { owner: 'me' }],
    queryFn: () => coverageApi.summary({ owner: 'me' }),
    enabled: canClients && ownerPick === null,
  });
  const ownsNothing =
    ownProbe.isSuccess &&
    (ownProbe.data.clients.total ?? 0) === 0 &&
    (ownProbe.data.spocs.total ?? 0) === 0;

  /** a choice always wins; otherwise the probe decides where to start */
  const owner: Owner = ownerPick ?? (ownsNothing ? 'all' : 'me');
  const setOwner = setOwnerPick;

  // Page 7 of an old filter is meaningless once the filter or the sort changes, so the page
  // number is tied to the slice it was chosen under: change any of them and the grid reads
  // page 1 again. Derived rather than reset from an effect — no cascading render, nothing to sync.
  const filterKey = JSON.stringify({ owner, view, buId, slId, mark, chips, search, limit, sort });
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (p: number) => setPageState({ key: filterKey, page: Math.max(1, p) });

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

  const summary = useQuery({
    queryKey: ['coverage', 'summary', summaryParams],
    queryFn: () => coverageApi.summary(summaryParams),
    enabled: canClients,
  });
  const d = summary.data;

  // ── records: the SPOC slice (owner + BU + SL + the active pill) ──
  const spocParams = useMemo(
    () => ({
      handledBy: owner === 'all' ? undefined : owner,
      businessUnitId: buId || undefined,
      serviceLineId: slId || undefined,
      leadStage: mark === 'mql' ? 'MQL' : mark === 'sql' ? 'SQL' : undefined,
      callPriority: mark === 'call' ? 'true' : undefined,
      // chips: `any` is its own mode, so it replaces the specific gaps
      // the API takes these as CSV (validator.ts `csv()` splits on commas)
      missing: chips.anyGap ? 'any' : chips.missing.length ? chips.missing.join(',') : undefined,
      has: chips.has.length ? chips.has.join(',') : undefined,
      duplicateEmail: chips.dupEmail ? 'true' : undefined,
      search: search || undefined,
      page,
      limit,
      sortBy: sort.by,
      sortDir: sort.dir,
    }),
    [owner, buId, slId, mark, search, chips, page, limit, sort]
  );
  const spocList = spocHooks.useList(spocParams, { enabled: view === 'spocs' && canSpocs });

  // ── records: the client slice (the "switch to Clients") ──
  const clientParams = useMemo(
    () => ({
      assignedTo: owner === 'all' ? undefined : owner,
      businessUnitId: buId || undefined,
      serviceLineId: slId || undefined,
      search: search || undefined,
      page,
      limit,
    }),
    [owner, buId, slId, search, page, limit]
  );
  const clientList = clientHooks.useList(clientParams, { enabled: view === 'clients' && canClients });

  const list = view === 'spocs' ? spocList : clientList;
  const total = list.data?.meta.total ?? 0;
  const shown = list.data?.data.length ?? 0;
  const pages = Math.max(1, list.data?.meta.pages ?? 1);

  const toggle = (m: Mark) => setMark(cur => (cur === m ? 'none' : m));
  const onSort = (key: SpocSort) =>
    setSort(cur => ({ by: key, dir: cur.by === key && cur.dir === 'asc' ? 'desc' : 'asc' }));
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

      {/* ── CASPA's chip row: data gaps, with live counts ── */}
      {view === 'spocs' && (
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter by data gaps"
        >
          <span className="text-xs font-medium text-muted-foreground">Missing</span>
          <Chip label="No email"    count={d?.reach.noEmail}    loading={summary.isLoading}
                active={chips.missing.includes('email')}
                onClick={() => setChips(c => toggleGap(c, 'missing', 'email'))} tone="danger" />
          <Chip label="No mobile"   count={d?.reach.noMobile}   loading={summary.isLoading}
                active={chips.missing.includes('phone')}
                onClick={() => setChips(c => toggleGap(c, 'missing', 'phone'))} tone="danger" />
          <Chip label="No LinkedIn" count={d?.reach.noLinkedin} loading={summary.isLoading}
                active={chips.missing.includes('linkedin')}
                onClick={() => setChips(c => toggleGap(c, 'missing', 'linkedin'))} tone="danger" />
          <Chip label="Any gap"     count={d?.reach.anyGap}     loading={summary.isLoading}
                active={chips.anyGap}
                onClick={() => setChips(c => ({ ...NO_CHIPS, dupEmail: c.dupEmail, anyGap: !c.anyGap }))}
                tone="danger" />

          <span className="mx-1 h-4 w-px bg-border" aria-hidden />
          <span className="text-xs font-medium text-muted-foreground">Has</span>
          <Chip label="Email"    count={d?.reach.email}    loading={summary.isLoading}
                active={chips.has.includes('email')}
                onClick={() => setChips(c => toggleGap(c, 'has', 'email'))} tone="success" />
          <Chip label="Mobile"   count={d?.reach.mobile}   loading={summary.isLoading}
                active={chips.has.includes('phone')}
                onClick={() => setChips(c => toggleGap(c, 'has', 'phone'))} tone="success" />
          <Chip label="LinkedIn" count={d?.reach.linkedin} loading={summary.isLoading}
                active={chips.has.includes('linkedin')}
                onClick={() => setChips(c => toggleGap(c, 'has', 'linkedin'))} tone="success" />
          <Chip label="Email & mobile" count={d?.reach.emailAndMobile} loading={summary.isLoading}
                active={chips.has.includes('email') && chips.has.includes('phone')}
                onClick={() => setChips(toggleHasBoth)} tone="success" />

          <span className="mx-1 h-4 w-px bg-border" aria-hidden />
          <Chip label="Duplicate email" count={d?.spocs.duplicateEmails} loading={summary.isLoading}
                active={chips.dupEmail}
                onClick={() => setChips(c => ({ ...c, dupEmail: !c.dupEmail }))} tone="warning"
                title={`${fmtNumber(d?.spocs.duplicateRows ?? 0)} SPOC rows share ${fmtNumber(d?.spocs.duplicateEmails ?? 0)} addresses`} />

          {chipsActive(chips) && (
            <Button variant="ghost" size="sm" onClick={() => setChips(NO_CHIPS)}>
              Clear chips
            </Button>
          )}
        </div>
      )}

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
            : `${fmtNumber(total)} ${view === 'spocs' ? 'SPOCs' : 'clients'} in this slice · right-click a row for its actions`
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
                : chipsActive(chips)
                ? 'No rows match these chips. Clear them, or widen the owner to Everyone.'
                : 'Nothing for this owner, business unit or service line.'
            }
          />
        ) : view === 'spocs' ? (
          <SpocTable
            rows={spocList.data?.data ?? []}
            menu={spocMenu}
            canEdit={can('spocs.update')}
            sort={sort}
            onSort={onSort}
          />
        ) : (
          <ClientTable rows={clientList.data?.data ?? []} menu={clientMenu} />
        )}
      </Panel>

      {shown > 0 && (
        <Pager
          page={page}
          pages={pages}
          total={total}
          limit={limit}
          shown={shown}
          busy={list.isFetching}
          onPage={setPage}
          onLimit={setLimit}
        />
      )}
    </div>
  );
}

/**
 * A column header that sorts the whole result set on the server, not just this page.
 * First click sorts ascending; clicking the active column flips the direction.
 */
function SortHeader({
  col,
  label,
  sort,
  onSort,
}: {
  col: SpocSort;
  label: string;
  sort: Sort;
  onSort: (key: SpocSort) => void;
}) {
  const active = sort.by === col;
  return (
    <th scope="col" aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        onClick={() => onSort(col)}
        className="inline-flex items-center gap-1 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        title={`Sort by ${label}`}
      >
        {label}
        <ArrowUpDown
          className={cn('size-3', active ? 'text-primary' : 'text-muted-foreground/40')}
          aria-hidden
        />
        <span className="sr-only">
          {active ? `sorted ${sort.dir === 'asc' ? 'ascending' : 'descending'}` : 'not sorted'}
        </span>
      </button>
    </th>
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

const SPOC_COLUMNS: { key: SpocSort; label: string }[] = [
  { key: 'firstName', label: 'Name' },
  { key: 'clientName', label: 'Client' },
  { key: 'designation', label: 'Designation' },
  { key: 'state', label: 'State' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Mobile' },
];

function SpocTable({
  rows,
  menu,
  canEdit,
  sort,
  onSort,
}: {
  rows: Spoc[];
  menu: RowMenu<Spoc>;
  canEdit: boolean;
  sort: Sort;
  onSort: (key: SpocSort) => void;
}) {
  const router = useRouter();
  return (
    <table className="crm-sheet w-full">
      <thead className="sticky top-0 z-10 bg-background">
        <tr>
          {SPOC_COLUMNS.map(c => (
            <SortHeader key={c.key} col={c.key} label={c.label} sort={sort} onSort={onSort} />
          ))}
          <th scope="col">LinkedIn</th>
          <SortHeader col="leadStage" label="Lead" sort={sort} onSort={onSort} />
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
/** CASPA's footer: which rows these are, of how many, and how to reach the rest */
function Pager({
  page,
  pages,
  total,
  limit,
  shown,
  busy,
  onPage,
  onLimit,
}: {
  page: number;
  pages: number;
  total: number;
  limit: number;
  shown: number;
  busy: boolean;
  onPage: (p: number) => void;
  onLimit: (n: number) => void;
}) {
  const first = total === 0 ? 0 : (page - 1) * limit + 1;
  const last = (page - 1) * limit + shown;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
      <span aria-live="polite">
        {busy ? 'Loading…' : `${fmtNumber(first)}–${fmtNumber(last)} of ${fmtNumber(total)}`}
      </span>
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-1.5">
          <span>Rows</span>
          <select
            value={limit}
            onChange={e => onLimit(Number(e.target.value))}
            className="rounded-md border bg-card px-1.5 py-1 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            aria-label="Rows per page"
          >
            {PAGE_SIZES.map(n => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPage(page - 1)}
          disabled={page <= 1 || busy}
          aria-label="Previous page"
        >
          <ChevronLeft />
        </Button>
        <span className="tabular">
          {fmtNumber(page)} / {fmtNumber(pages)}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPage(page + 1)}
          disabled={page >= pages || busy}
          aria-label="Next page"
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}

/** a compact filter chip with its live count — CASPA's .quick-chip */
function Chip({
  label,
  count,
  loading,
  active,
  onClick,
  tone,
  title,
}: {
  label: string;
  count?: number;
  loading: boolean;
  active: boolean;
  onClick: () => void;
  tone: 'danger' | 'success' | 'warning';
  title?: string;
}) {
  const ring =
    tone === 'danger'
      ? 'data-[active=true]:border-danger data-[active=true]:bg-danger/10'
      : tone === 'success'
        ? 'data-[active=true]:border-success data-[active=true]:bg-success/10'
        : 'data-[active=true]:border-warning data-[active=true]:bg-warning/10';
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      data-active={active}
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-xs font-medium transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        ring
      )}
    >
      {label}
      <span className="rounded-full bg-muted px-1.5 text-[11px] tabular">
        {loading ? '…' : fmtNumber(count ?? 0)}
      </span>
    </button>
  );
}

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
