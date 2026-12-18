// File: page.tsx
// Path: src/app/(app)/key-accounts/page.tsx
//
// Key accounts (10 Dec 2026) — the clients and people someone has put their name against.
// The star has been settable on a client and on a SPOC for a while (sales marks) and was
// readable only as a column and a count; there was nowhere to see the accounts themselves, or
// what they are worth, or which of them nobody has booked anything with.
//
// The money is a roll-up of each account's meetings. It only became possible on 10 Dec 2026,
// when meeting revenue stopped being free text — before that there was nothing to add up.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { formatDistanceToNowStrict } from 'date-fns';
import {
  Building2,
  CalendarClock,
  ContactRound,
  IndianRupee,
  Search,
  Star,
  TriangleAlert,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Pill } from '@/components/common/badges';
import { PageTitle } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState } from '@/components/common/states';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Combobox } from '@/components/pickers/Combobox';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { keyAccountKeys, useKeyAccountStats } from '@/features/meetings/queries';
import { useMasters } from '@/hooks/queries';
import { useDebounce } from 'use-debounce';
import { keyAccountsApi } from '@/lib/api/endpoints';
import { fmtDate, fmtInr, fullName } from '@/lib/format';
import type { KeyAccountClient, KeyAccountSpoc } from '@/types/meetings';

type Of = 'clients' | 'spocs';
type Owner = 'me' | 'team' | 'all';

const OWNERS: { value: Owner; label: string }[] = [
  { value: 'me', label: 'Mine' },
  { value: 'team', label: 'My team' },
  { value: 'all', label: 'Everyone' },
];

const soon = (iso: string | null) =>
  iso ? formatDistanceToNowStrict(new Date(iso), { addSuffix: true }) : null;

function ClientRows({ rows }: { rows: KeyAccountClient[] }) {
  return (
    <div className="crm-box overflow-x-auto">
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
  );
}

function SpocRows({ rows }: { rows: KeyAccountSpoc[] }) {
  return (
    <div className="crm-box overflow-x-auto">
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
  );
}

function KeyAccountsPage() {
  const [of, setOf] = useState<Of>('clients');
  const [owner, setOwner] = useState<Owner>('all');
  const [buId, setBuId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [search] = useDebounce(text, 250);

  const bus = useMasters('business-units').data ?? [];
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
  const stats = useKeyAccountStats(
    useMemo(() => ({ owner, businessUnitId: buId || undefined }), [owner, buId])
  );
  const s = stats.data;
  const rows = query.data ?? [];

  return (
    <div className="space-y-3">
      <div>
        <PageTitle hint="The clients and people someone has put their name against — and what they are worth.">
          Key accounts
        </PageTitle>
        <p className="mt-1 text-xs text-muted-foreground">
          Star a client or a SPOC on its own page to add it here.
        </p>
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

      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          value={of}
          onChange={setOf}
          options={[
            { value: 'clients', label: 'Clients', icon: Building2 },
            { value: 'spocs', label: 'People', icon: ContactRound },
          ]}
        />
        <Segmented value={owner} onChange={setOwner} options={OWNERS} />
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder={of === 'clients' ? 'Search client…' : 'Search person or client…'}
            className="h-9 pl-8"
          />
        </div>
        <Combobox
          value={buId}
          onChange={setBuId}
          options={bus.filter(b => b.isActive).map(b => ({ value: b.id, label: b.name }))}
          placeholder="All business units"
          clearable
          className="w-44"
        />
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
