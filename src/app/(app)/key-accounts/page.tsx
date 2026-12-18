// File: page.tsx
// Path: src/app/(app)/key-accounts/page.tsx
//
// Key accounts (10 Dec 2026) — the clients and people someone has put their name against.
// The star has been settable on a client and on a SPOC for a while (sales marks) and was
// readable only as a column and a count; there was nowhere to see the accounts themselves, or
// what they are worth, or which of them nobody has booked anything with.
//
// Rebuilt 18 Dec 2026 to match CASPA's dashboard_key_account.php — a filter bar, a funnel
// (Clients → SPOCs → Meetings → Proposals → Closed) and five tabs, each with its own charts,
// over the clients/people tables that were already here. Backend: /key-accounts/analytics.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { formatDistanceToNowStrict } from 'date-fns';
import {
  Building2,
  CalendarClock,
  ContactRound,
  FileText,
  Handshake,
  IndianRupee,
  PanelTopClose,
  PanelTopOpen,
  Search,
  Star,
  TriangleAlert,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Pill } from '@/components/common/badges';
import { PageTitle } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState } from '@/components/common/states';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Combobox } from '@/components/pickers/Combobox';
import { DonutChart, HBarChart, TrendChart } from '@/components/charts/Charts';
import { RequirePermission } from '@/features/auth/RequirePermission';
import {
  keyAccountKeys,
  useKeyAccountAnalytics,
  useKeyAccountStats,
} from '@/features/meetings/queries';
import { useMasters } from '@/hooks/queries';
import { useDebounce } from 'use-debounce';
import { keyAccountsApi } from '@/lib/api/endpoints';
import { fmtDate, fmtInr, fmtNumber, fullName } from '@/lib/format';
import type { KaDatum, KeyAccountClient, KeyAccountSpoc } from '@/types/meetings';

type Of = 'clients' | 'spocs';
type Owner = 'me' | 'team' | 'all';
type Window = 'all' | 'month' | 'quarter' | '30d';

const OWNERS: { value: Owner; label: string }[] = [
  { value: 'me', label: 'Mine' },
  { value: 'team', label: 'My team' },
  { value: 'all', label: 'Everyone' },
];

const WINDOWS: { value: Window; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: 'month', label: 'This month' },
  { value: 'quarter', label: 'This quarter' },
  { value: '30d', label: 'Last 30 days' },
];

// CASPA's Material palette, in its order — one colour per slice.
const MAT = ['#1976D2', '#388E3C', '#F57C00', '#7B1FA2', '#D32F2F', '#009688', '#607D8B'];

const windowRange = (w: Window): { from?: string; to?: string } => {
  if (w === 'all') return {};
  const to = new Date();
  const from = new Date();
  if (w === 'month') from.setDate(1);
  else if (w === '30d') from.setDate(from.getDate() - 30);
  else if (w === 'quarter') from.setMonth(Math.floor(from.getMonth() / 3) * 3, 1);
  from.setHours(0, 0, 0, 0);
  return { from: from.toISOString(), to: to.toISOString() };
};

const soon = (iso: string | null) =>
  iso ? formatDistanceToNowStrict(new Date(iso), { addSuffix: true }) : null;

// a KaDatum list → the donut's {key,label,value,color} with Material colours
const donut = (rows: KaDatum[]) =>
  rows.map((r, i) => ({ key: r.label, label: r.label, value: r.value, color: MAT[i % MAT.length] }));
// a KaDatum list → the bar's CategoryDatum rows (single series "value")
const bars = (rows: KaDatum[]) => rows.map(r => ({ key: r.label, label: r.label, value: r.value }));

function ChartCard({
  title,
  children,
  empty,
}: {
  title: string;
  children: React.ReactNode;
  empty?: boolean;
}) {
  return (
    <div className="crm-box p-3">
      <h4 className="mb-2 text-xs font-medium text-muted-foreground">{title}</h4>
      {empty ? (
        <p className="py-10 text-center text-xs text-muted-foreground">No data in this window</p>
      ) : (
        children
      )}
    </div>
  );
}

/** CASPA's funnel strip: Clients → SPOCs → Meetings → Proposals → Closed. */
function Funnel({
  f,
  loading,
}: {
  f?: { clients: number; spocs: number; meetings: number; proposals: number; closed: number };
  loading: boolean;
}) {
  const steps: { label: string; value: number; icon: typeof Building2; color: string }[] = [
    { label: 'Clients', value: f?.clients ?? 0, icon: Building2, color: MAT[0] },
    { label: 'SPOCs', value: f?.spocs ?? 0, icon: ContactRound, color: MAT[5] },
    { label: 'Meetings', value: f?.meetings ?? 0, icon: CalendarClock, color: MAT[2] },
    { label: 'Proposals', value: f?.proposals ?? 0, icon: FileText, color: MAT[3] },
    { label: 'Closed', value: f?.closed ?? 0, icon: Handshake, color: MAT[1] },
  ];
  return (
    <div className="crm-box flex flex-wrap items-stretch gap-1.5 p-2">
      {steps.map((s, i) => (
        <div key={s.label} className="flex flex-1 items-center gap-1.5">
          <div
            className="flex flex-1 flex-col rounded-md px-3 py-2"
            style={{ background: `${s.color}14`, borderLeft: `3px solid ${s.color}` }}
          >
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <s.icon className="size-3.5" style={{ color: s.color }} />
              {s.label}
            </span>
            <span className="text-xl font-semibold tabular" style={{ color: s.color }}>
              {loading ? '—' : fmtNumber(s.value)}
            </span>
          </div>
          {i < steps.length - 1 && <span className="text-muted-foreground/50">→</span>}
        </div>
      ))}
    </div>
  );
}

function ClientRows({ rows }: { rows: KeyAccountClient[] }) {
  return (
    <div className="crm-box">
      <div className="crm-scroll">
      <table className="crm-sheet">
        <caption className="sr-only">
          Key account clients, with who holds each one and what it has produced
        </caption>
        <thead>
          <tr>
            <th scope="col">Client</th>
            <th scope="col">Held by</th>
            <th scope="col">Business unit</th>
            <th scope="col" className="text-right">
              SPOCs
            </th>
            <th scope="col" className="text-right">
              Meetings
            </th>
            <th scope="col">Next meeting</th>
            <th scope="col" className="text-right">
              Revenue
            </th>
            <th scope="col" className="text-right">
              Proposals out
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(c => (
            <tr key={c.id}>
              <td className="max-w-64">
                <Link
                  href={`/clients/${c.id}`}
                  className="font-medium text-primary hover:underline"
                >
                  {c.name}
                </Link>
                {c.heldSince && (
                  <span className="block text-xs text-muted-foreground">
                    key account since {fmtDate(c.heldSince)}
                  </span>
                )}
              </td>
              <td className="whitespace-nowrap">
                <span className="flex flex-wrap items-center gap-1.5">
                  {c.holders.map(h => (
                    <span key={h.id} className="inline-flex items-center gap-1 text-[13px]">
                      <UserAvatar person={h} size="xs" /> {fullName(h)}
                    </span>
                  ))}
                </span>
              </td>
              <td className="whitespace-nowrap">
                {c.businessUnit?.name ?? <span className="text-muted-foreground">—</span>}
                {c.serviceLines.length > 0 && (
                  <span className="block text-xs text-muted-foreground">
                    {c.serviceLines.map(s => s.name).join(', ')}
                  </span>
                )}
              </td>
              <td className="text-right tabular">{c.spocCount}</td>
              <td className="text-right tabular">
                {c.meetingsHeld}
                {c.meetingsOpen > 0 && (
                  <span className="text-muted-foreground"> +{c.meetingsOpen} open</span>
                )}
              </td>
              <td className="whitespace-nowrap">
                {c.nextMeetingAt ? (
                  soon(c.nextMeetingAt)
                ) : (
                  // the point of the page: an account with nothing booked
                  <Pill tone="warning">Nothing booked</Pill>
                )}
              </td>
              <td className="text-right tabular font-medium">
                {c.revenueRs > 0 ? (
                  fmtInr(c.revenueRs)
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </td>
              <td className="text-right tabular">
                {c.proposalRs > 0 ? (
                  fmtInr(c.proposalRs)
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

function SpocRows({ rows }: { rows: KeyAccountSpoc[] }) {
  return (
    <div className="crm-box">
      <div className="crm-scroll">
      <table className="crm-sheet">
        <caption className="sr-only">Key contacts, with who holds each one</caption>
        <thead>
          <tr>
            <th scope="col">Person</th>
            <th scope="col">Client</th>
            <th scope="col">Held by</th>
            <th scope="col">Sales status</th>
            <th scope="col">BU / service line</th>
            <th scope="col" className="text-right">
              Work
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(s => (
            <tr key={s.id}>
              <td className="max-w-64">
                <Link href={`/spocs/${s.id}`} className="font-medium text-primary hover:underline">
                  {fullName(s)}
                </Link>
                <span className="block truncate text-xs text-muted-foreground">
                  {[s.designation, s.email].filter(Boolean).join(' · ') || '—'}
                </span>
              </td>
              <td className="max-w-48">
                <Link href={`/clients/${s.client.id}`} className="hover:text-primary">
                  {s.client.name}
                </Link>
              </td>
              <td className="whitespace-nowrap">
                {s.keyAccountUser ? (
                  <span className="inline-flex items-center gap-1 text-[13px]">
                    <UserAvatar person={s.keyAccountUser} size="xs" /> {fullName(s.keyAccountUser)}
                  </span>
                ) : (
                  '—'
                )}
              </td>
              <td className="whitespace-nowrap">
                {s.salesStatus ? <Pill tone="info">{s.salesStatus.label}</Pill> : '—'}
              </td>
              <td className="whitespace-nowrap text-xs text-muted-foreground">
                {[s.businessUnit?.name, s.serviceLine?.name].filter(Boolean).join(' · ') || '—'}
              </td>
              <td className="text-right tabular">{s._count.tasks}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

function KeyAccountsPage() {
  const [of, setOf] = useState<Of>('clients');
  const [focus, setFocus] = useState(false); // hide everything above the tables
  const [owner, setOwner] = useState<Owner>('all');
  const [win, setWin] = useState<Window>('all');
  const [buId, setBuId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [search] = useDebounce(text, 250);

  const bus = useMasters('business-units').data ?? [];
  const range = useMemo(() => windowRange(win), [win]);

  const params = useMemo(
    () => ({
      owner,
      search: search || undefined,
      businessUnitId: buId || undefined,
      limit: 100,
      sortBy: of === 'clients' ? ('revenue' as const) : ('name' as const),
      sortDir: of === 'clients' ? ('desc' as const) : ('asc' as const),
    }),
    [owner, search, buId, of]
  );

  // one query for both tabs — the row type follows `of`, so it is widened on purpose
  const query = useQuery<(KeyAccountClient | KeyAccountSpoc)[]>({
    queryKey: keyAccountKeys.list(of, params),
    queryFn: () =>
      of === 'clients' ? keyAccountsApi.clients(params) : keyAccountsApi.spocs(params),
  });

  const scope = useMemo(
    () => ({ owner, businessUnitId: buId || undefined, ...range }),
    [owner, buId, range]
  );
  const stats = useKeyAccountStats(scope);
  const analytics = useKeyAccountAnalytics(scope);
  const s = stats.data;
  const a = analytics.data;
  const rows = query.data ?? [];

  return (
    <div className="space-y-3">
      {!focus && (
      <>
      <div>
        <PageTitle hint="The clients and people someone has put their name against — and what they are worth.">
          ⭐ Key account dashboard
        </PageTitle>
        <p className="mt-1 text-xs text-muted-foreground">
          Star a client or a SPOC on its own page to add it here.
        </p>
      </div>

      {/* Filter bar — one row of filters drives the cards, the funnel and every chart. */}
      <div className="flex flex-wrap items-center gap-2">
        <Segmented value={win} onChange={setWin} options={WINDOWS} />
        <Segmented value={owner} onChange={setOwner} options={OWNERS} />
        <Combobox
          value={buId}
          onChange={setBuId}
          options={bus.filter(b => b.isActive).map(b => ({ value: b.id, label: b.name }))}
          placeholder="All business units"
          clearable
          className="w-44"
        />
      </div>

      {/* The manager's five numbers (14 Dec review): "cards should show only numbers such as
          total clients, total spots, key account spots, meetings held and proposals shared."
          Every card is a link — "clicking a number means the user wanted to see the data directly". */}
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          compact
          label="Key clients"
          value={s?.clients}
          icon={Building2}
          loading={stats.isLoading}
          onClick={() => setOf('clients')}
          className="cursor-pointer"
        />
        <StatCard
          compact
          label="Total SPOCs"
          value={s?.totalSpocs}
          hint="under these clients"
          icon={ContactRound}
          loading={stats.isLoading}
          onClick={() => setOf('spocs')}
          className="cursor-pointer"
        />
        <StatCard
          compact
          label="Key SPOCs"
          value={s?.spocs}
          hint="personally starred"
          icon={Star}
          accent="info"
          loading={stats.isLoading}
          onClick={() => setOf('spocs')}
          className="cursor-pointer"
        />
        <StatCard
          compact
          label="Meetings held"
          value={s?.meetingsHeld}
          icon={CalendarClock}
          accent="success"
          loading={stats.isLoading}
          href="/meetings"
        />
        <StatCard
          compact
          label="Proposals shared"
          value={s?.proposalsShared}
          icon={IndianRupee}
          accent="violet"
          loading={stats.isLoading}
          href="/meetings"
        />
      </div>

      {/* the money and the gap — a manager glances at these, they are not the headline numbers */}
      <div className="grid gap-2 sm:grid-cols-3">
        <StatCard
          compact
          label="Revenue booked"
          value={s ? fmtInr(s.revenueRs) : undefined}
          hint="added up from meetings"
          icon={IndianRupee}
          accent="success"
          loading={stats.isLoading}
        />
        <StatCard
          compact
          label="Proposals out"
          value={s ? fmtInr(s.proposalRs) : undefined}
          hint="still on the table"
          icon={IndianRupee}
          accent="violet"
          loading={stats.isLoading}
        />
        <StatCard
          compact
          label="Nothing booked"
          value={s?.noNextMeeting}
          hint="key clients with no meeting ahead"
          icon={TriangleAlert}
          accent="warning"
          loading={stats.isLoading}
          onClick={() => setOf('clients')}
          className="cursor-pointer"
        />
      </div>

      {/* Funnel — the CASPA spine of the page */}
      <Funnel f={a?.funnel} loading={analytics.isLoading} />

      {/* Five tabs, each with its own two charts (CASPA's tab layout) */}
      <Tabs defaultValue="clients">
        <TabsList className="flex-wrap">
          <TabsTrigger value="clients">
            <Building2 /> Clients
          </TabsTrigger>
          <TabsTrigger value="spocs">
            <ContactRound /> SPOCs
          </TabsTrigger>
          <TabsTrigger value="meetings">
            <CalendarClock /> Meetings
          </TabsTrigger>
          <TabsTrigger value="proposals">
            <FileText /> Proposals
          </TabsTrigger>
          <TabsTrigger value="kaspocs">
            <Star /> Key account SPOCs
          </TabsTrigger>
        </TabsList>

        <TabsContent value="clients" className="grid gap-2 md:grid-cols-2">
          <ChartCard title="Clients by category" empty={!a?.clients.byCategory.length}>
            <HBarChart
              data={bars(a?.clients.byCategory ?? [])}
              series={[{ key: 'value', label: 'Clients', color: MAT[0] }]}
            />
          </ChartCard>
          <ChartCard title="Profile updated" empty={!a?.clients.updated.length}>
            <DonutChart data={donut(a?.clients.updated ?? [])} centerLabel="clients" />
          </ChartCard>
        </TabsContent>

        <TabsContent value="spocs" className="grid gap-2 md:grid-cols-2">
          <ChartCard title="SPOCs by category" empty={!a?.spocs.byCategory.length}>
            <HBarChart
              data={bars(a?.spocs.byCategory ?? [])}
              series={[{ key: 'value', label: 'SPOCs', color: MAT[5] }]}
            />
          </ChartCard>
          <ChartCard title="Contact coverage" empty={!a?.spocs.coverage.length}>
            <DonutChart data={donut(a?.spocs.coverage ?? [])} centerLabel="SPOCs" />
          </ChartCard>
        </TabsContent>

        <TabsContent value="meetings" className="grid gap-2 md:grid-cols-2">
          <ChartCard title="Meetings over time" empty={!a?.meetings.overTime.length}>
            <TrendChart
              data={(a?.meetings.overTime ?? []).map(r => ({ bucket: r.label, value: r.value }))}
              series={[{ key: 'value', label: 'Meetings', color: MAT[2] }]}
              variant="line"
            />
          </ChartCard>
          <ChartCard title="Meeting outcomes" empty={!a?.meetings.outcomes.length}>
            <DonutChart data={donut(a?.meetings.outcomes ?? [])} centerLabel="meetings" />
          </ChartCard>
        </TabsContent>

        <TabsContent value="proposals" className="grid gap-2 md:grid-cols-2">
          <ChartCard title="Proposals by status" empty={!a?.proposals.byStatus.length}>
            <DonutChart data={donut(a?.proposals.byStatus ?? [])} centerLabel="proposals" />
          </ChartCard>
          <ChartCard title="Proposal value (₹)" empty={!a?.proposals.value.length}>
            <HBarChart
              data={bars(a?.proposals.value ?? [])}
              series={[{ key: 'value', label: 'Value', color: MAT[3] }]}
            />
          </ChartCard>
        </TabsContent>

        <TabsContent value="kaspocs" className="grid gap-2 md:grid-cols-2">
          <ChartCard title="Sales ownership" empty={!a?.kaSpocs.ownership.length}>
            <DonutChart data={donut(a?.kaSpocs.ownership ?? [])} centerLabel="key SPOCs" />
          </ChartCard>
          <div className="crm-box flex items-center justify-center p-3 text-center text-xs text-muted-foreground">
            Key account SPOCs are the people you have personally starred. Open any SPOC to change
            who owns them in the sales team.
          </div>
        </TabsContent>
      </Tabs>
      </>
      )}

      {/* The tables, kept below — switch Clients ⇄ People, search, filtered by the same bar.
          The focus button folds everything above away so the table owns the view. */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Segmented
          value={of}
          onChange={setOf}
          options={[
            { value: 'clients', label: 'Clients', icon: Building2 },
            { value: 'spocs', label: 'People', icon: ContactRound },
          ]}
        />
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder={of === 'clients' ? 'Search client…' : 'Search person or client…'}
            className="h-9 pl-8"
          />
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setFocus(f => !f)}
          title={focus ? 'Show the cards, funnel and charts again' : 'Hide everything above — give the table the whole view'}
        >
          {focus ? <PanelTopOpen /> : <PanelTopClose />}
          {focus ? 'Show dashboard' : 'Focus table'}
        </Button>
      </div>

      {query.isLoading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Loading key accounts…</p>
      ) : !rows.length ? (
        <EmptyState
          icon={Star}
          title={owner === 'me' ? 'You hold no key accounts yet' : 'No key accounts yet'}
          description={
            of === 'clients'
              ? 'Open a client and use the star to make it a key account.'
              : 'Open a SPOC and use the star to make them a key contact.'
          }
        />
      ) : of === 'clients' ? (
        <ClientRows rows={rows as KeyAccountClient[]} />
      ) : (
        <SpocRows rows={rows as KeyAccountSpoc[]} />
      )}

      {!!rows.length && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <CalendarClock className="size-3.5" />
          Revenue and proposals are added up from each account&apos;s meetings.
        </p>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="clients.read">
      <KeyAccountsPage />
    </RequirePermission>
  );
}
