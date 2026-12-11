// File: page.tsx
// Path: src/app/(app)/assignments/page.tsx
//
// ASSIGNMENTS — who works which client, and who owns which SPOC. Rebuilt from CASPA's
// client_assignment_report.php, keeping its words: Assigned Clients · Assigned SPOCs ·
// Unassigned Clients · Unassigned SPOCs · History, and "Assign Sales", "Key Account",
// "Assign Client", "Transfer Client + SPOCs", "Remove Assignment", "Reassign SPOC Owner".
//
// It is NOT the handover screen and should not grow into one:
//   • here you change who is on a client TODAY — a state, edited row by row;
//   • /admin/handovers moves everything one person held because they left — an event, kept
//     as a record so it can be reversed.
// CASPA ran the two together. Keeping them apart is why one assignment screen serves every
// business unit instead of one per vertical.
//
// The per-service-line pills (KaaS / TaaS / CSR) are CASPA's: at a glance, which parts of our
// business actually have a person at this client.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRightLeft, Search, Star } from 'lucide-react';
import { useDebounce } from 'use-debounce';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Checkbox } from '@/components/ui/checkbox';
import { Pill } from '@/components/common/badges';
import { PageTitle } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Combobox } from '@/components/pickers/Combobox';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { usePermissions } from '@/features/auth/usePermissions';
import {
  AssignActionBar,
  AssignButtons,
  type AssignAction,
} from '@/features/assignments/AssignActions';
import { useMasters } from '@/hooks/queries';
import { assignmentsApi } from '@/lib/api/endpoints';
import { fmtDateTime, fullName } from '@/lib/format';
import { cn } from '@/lib/utils';
import type {
  AssignmentClientRow,
  AssignmentHistoryRow,
  AssignmentSpocRow,
  AssignmentTab,
} from '@/types/meetings';

type Owner = 'me' | 'team' | 'all';

const OWNERS: { value: Owner; label: string }[] = [
  { value: 'me', label: 'Mine' },
  { value: 'team', label: 'My team' },
  { value: 'all', label: 'Everyone' },
];

const TABS: { value: AssignmentTab; label: string }[] = [
  { value: 'clients', label: 'Assigned Clients' },
  { value: 'spocs', label: 'Assigned SPOCs' },
  { value: 'unassigned', label: 'Unassigned Clients' },
  { value: 'unassigned_spocs', label: 'Unassigned SPOCs' },
  { value: 'history', label: 'History' },
];

/** CASPA showed a coloured count per service line on every client row */
const LINE_TONE: Record<string, string> = {
  KAAS: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300',
  TAAS: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  CSR: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
};

function LineCount({ code, n }: { code: string; n: number }) {
  return (
    <span
      title={`${n} SPOC${n === 1 ? '' : 's'} on ${code}`}
      className={cn(
        'inline-block min-w-6 rounded-full px-1.5 py-px text-center text-[11.5px] font-semibold tabular',
        n ? (LINE_TONE[code] ?? 'bg-muted text-foreground') : 'bg-muted text-muted-foreground/50'
      )}
    >
      {n}
    </span>
  );
}

function People({
  people,
}: {
  people: { id: string; firstName: string; lastName: string | null }[];
}) {
  if (!people.length) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {people.map(p => (
        <span key={p.id} className="inline-flex items-center gap-1 text-[13px]">
          <UserAvatar person={p} size="xs" /> {fullName(p)}
        </span>
      ))}
    </span>
  );
}

function AssignmentsPage() {
  const { can } = usePermissions();
  const [tab, setTab] = useState<AssignmentTab>('clients');
  const [owner, setOwner] = useState<Owner>('all');
  const [buId, setBuId] = useState<string | null>(null);
  const [slId, setSlId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [search] = useDebounce(text, 300);
  const [picked, setPicked] = useState<Record<string, true>>({});
  const [action, setAction] = useState<AssignAction | null>(null);

  const busQ = useMasters('business-units');
  const slsQ = useMasters('service-lines');
  const bus = useMemo(() => busQ.data ?? [], [busQ.data]);
  const sls = useMemo(() => slsQ.data ?? [], [slsQ.data]);
  const lineCodes = useMemo(() => sls.filter(s => s.isActive).map(s => s.code ?? s.name), [sls]);

  const params = useMemo(
    () => ({
      owner,
      search: search || undefined,
      businessUnitId: buId || undefined,
      serviceLineId: slId || undefined,
      limit: 100,
    }),
    [owner, search, buId, slId]
  );

  // one query for five tabs — the row type follows `tab`, so it is widened on purpose
  const query = useQuery<(AssignmentClientRow | AssignmentSpocRow | AssignmentHistoryRow)[]>({
    queryKey: ['assignments', tab, params],
    queryFn: () =>
      tab === 'clients'
        ? assignmentsApi.clients(params)
        : tab === 'unassigned'
          ? assignmentsApi.unassignedClients(params)
          : tab === 'spocs'
            ? assignmentsApi.spocs(params)
            : tab === 'unassigned_spocs'
              ? assignmentsApi.unassignedSpocs(params)
              : assignmentsApi.history(params),
  });

  const rows = query.data ?? [];
  const ids = Object.keys(picked);
  const isClientTab = tab === 'clients' || tab === 'unassigned';
  const isSpocTab = tab === 'spocs' || tab === 'unassigned_spocs';
  const canAssign = can('clients.assign');

  const switchTab = (t: AssignmentTab) => {
    setTab(t);
    setPicked({});
  };
  const toggle = (id: string) =>
    setPicked(p => {
      const next = { ...p };
      if (next[id]) delete next[id];
      else next[id] = true;
      return next;
    });
  const allOn = rows.length > 0 && rows.every(r => picked[(r as { id: string }).id]);
  const toggleAll = () =>
    setPicked(
      allOn ? {} : Object.fromEntries(rows.map(r => [(r as { id: string }).id, true as const]))
    );

  return (
    <div className="space-y-3">
      <div>
        <PageTitle hint="Who works which client, and who owns which SPOC.">Assignments</PageTitle>
        <p className="mt-1 text-xs text-muted-foreground">
          Changing who is on a client today. Moving everything one person held because they left is{' '}
          <Link href="/admin/handovers" className="font-medium text-primary hover:underline">
            Handovers
          </Link>
          .
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Segmented value={tab} onChange={switchTab} options={TABS} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Segmented value={owner} onChange={setOwner} options={OWNERS} />
        <div className="relative min-w-44 flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder={isSpocTab ? 'Search SPOC or client…' : 'Search client…'}
            aria-label="Search"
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
        <Combobox
          value={slId}
          onChange={setSlId}
          options={sls.filter(s => s.isActive).map(s => ({ value: s.id, label: s.name }))}
          placeholder="All service lines"
          clearable
          className="w-44"
        />
      </div>

      {canAssign && tab !== 'history' && (
        <AssignButtons
          kind={isClientTab ? 'clients' : 'spocs'}
          count={ids.length}
          onPick={setAction}
        />
      )}

      {query.isLoading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
      ) : !rows.length ? (
        <EmptyState
          icon={ArrowRightLeft}
          title={
            tab === 'unassigned'
              ? 'Every client has somebody on it'
              : tab === 'unassigned_spocs'
                ? 'Every SPOC has an active owner'
                : tab === 'history'
                  ? 'Nothing has moved yet'
                  : 'Nothing here'
          }
          description={
            tab === 'unassigned_spocs'
              ? 'A SPOC lands here when the person who owned them is no longer an active user.'
              : undefined
          }
        />
      ) : (
        <div className="crm-box overflow-x-auto">
          <table className="crm-sheet">
            {/* ── the two client tabs ── */}
            {isClientTab && (
              <>
                <caption className="sr-only">{TABS.find(t => t.value === tab)?.label}</caption>
                <thead>
                  <tr>
                    {canAssign && (
                      <th scope="col" className="w-8">
                        <Checkbox
                          checked={allOn}
                          onCheckedChange={toggleAll}
                          aria-label="Select all"
                        />
                      </th>
                    )}
                    <th scope="col">Id</th>
                    <th scope="col">Client Name</th>
                    <th scope="col">State</th>
                    <th scope="col">Category</th>
                    <th scope="col">Pincode</th>
                    <th scope="col">Key Account</th>
                    {tab === 'clients' && <th scope="col">Assign Sales</th>}
                    {lineCodes.map(c => (
                      <th key={c} scope="col" className="text-center">
                        {c === 'KAAS' ? 'KaaS' : c === 'TAAS' ? 'TaaS' : c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(rows as AssignmentClientRow[]).map(c => (
                    <tr key={c.id} className={cn(picked[c.id] && 'bg-primary/[0.04]')}>
                      {canAssign && (
                        <td>
                          <Checkbox
                            checked={!!picked[c.id]}
                            onCheckedChange={() => toggle(c.id)}
                            aria-label={`Select ${c.name}`}
                          />
                        </td>
                      )}
                      <td className="tabular text-muted-foreground">{c.legacyId ?? '—'}</td>
                      <td className="max-w-64">
                        <Link
                          href={`/clients/${c.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {c.name}
                        </Link>
                        {c.businessUnit && (
                          <span className="ml-1.5 text-xs text-muted-foreground">
                            {c.businessUnit.code ?? c.businessUnit.name}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap">{c.state ?? '—'}</td>
                      <td className="whitespace-nowrap">{c.category?.label ?? '—'}</td>
                      <td className="tabular">{c.pincode ?? '—'}</td>
                      <td>
                        {c.keyAccount.length ? (
                          <span className="inline-flex items-center gap-1">
                            <Star aria-hidden className="size-3 fill-amber-400 text-amber-500" />
                            <People people={c.keyAccount} />
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      {tab === 'clients' && (
                        <td>
                          <People people={c.assignSales} />
                        </td>
                      )}
                      {lineCodes.map(code => (
                        <td key={code} className="text-center">
                          <LineCount code={code} n={c.byServiceLine[code] ?? 0} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </>
            )}

            {/* ── the two SPOC tabs ── */}
            {isSpocTab && (
              <>
                <caption className="sr-only">{TABS.find(t => t.value === tab)?.label}</caption>
                <thead>
                  <tr>
                    {canAssign && (
                      <th scope="col" className="w-8">
                        <Checkbox
                          checked={allOn}
                          onCheckedChange={toggleAll}
                          aria-label="Select all"
                        />
                      </th>
                    )}
                    <th scope="col">Client Id</th>
                    <th scope="col">Client Name</th>
                    <th scope="col">SPOC Id</th>
                    <th scope="col">SPOC Name</th>
                    <th scope="col">Designation</th>
                    <th scope="col">Email</th>
                    <th scope="col">Mobile</th>
                    <th scope="col">Category</th>
                    <th scope="col">Owner</th>
                    <th scope="col">Key Account</th>
                  </tr>
                </thead>
                <tbody>
                  {(rows as AssignmentSpocRow[]).map(s => (
                    <tr key={s.id} className={cn(picked[s.id] && 'bg-primary/[0.04]')}>
                      {canAssign && (
                        <td>
                          <Checkbox
                            checked={!!picked[s.id]}
                            onCheckedChange={() => toggle(s.id)}
                            aria-label={`Select ${fullName(s)}`}
                          />
                        </td>
                      )}
                      <td className="tabular text-muted-foreground">{s.client.legacyId ?? '—'}</td>
                      <td className="max-w-48">
                        <Link href={`/clients/${s.client.id}`} className="hover:text-primary">
                          {s.client.name}
                        </Link>
                      </td>
                      <td className="tabular text-muted-foreground">{s.legacyId ?? '—'}</td>
                      <td className="max-w-48">
                        <Link
                          href={`/spocs/${s.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {fullName(s)}
                        </Link>
                      </td>
                      <td className="max-w-40 truncate">{s.designation ?? '—'}</td>
                      <td className="max-w-52 truncate">{s.email ?? '—'}</td>
                      <td className="whitespace-nowrap tabular">{s.phone ?? '—'}</td>
                      <td className="whitespace-nowrap">{s.category?.label ?? '—'}</td>
                      <td className="whitespace-nowrap">
                        {s.owner ? (
                          <span className="inline-flex items-center gap-1 text-[13px]">
                            <UserAvatar person={s.owner} size="xs" /> {fullName(s.owner)}
                            {!s.owner.isActive && <Pill tone="danger">Left</Pill>}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="whitespace-nowrap">
                        {s.keyAccount ? fullName(s.keyAccount) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </>
            )}

            {/* ── History ── */}
            {tab === 'history' && (
              <>
                <caption className="sr-only">History</caption>
                <thead>
                  <tr>
                    <th scope="col">When</th>
                    <th scope="col">Kind</th>
                    <th scope="col">Client</th>
                    <th scope="col">SPOC</th>
                    <th scope="col">What happened</th>
                    <th scope="col">Field changed</th>
                    <th scope="col">Previous</th>
                    <th scope="col">New</th>
                    <th scope="col">Done by</th>
                    <th scope="col">Note</th>
                  </tr>
                </thead>
                <tbody>
                  {(rows as AssignmentHistoryRow[]).map((h, i) => (
                    <tr key={`${h.when}-${i}`}>
                      <td className="whitespace-nowrap tabular">{fmtDateTime(h.when)}</td>
                      <td>
                        <Pill tone={h.kind === 'Client' ? 'info' : 'violet'}>{h.kind}</Pill>
                      </td>
                      <td className="max-w-48">
                        {h.client ? (
                          <Link href={`/clients/${h.client.id}`} className="hover:text-primary">
                            {h.client.name}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="max-w-40">
                        {h.spoc ? (
                          <Link href={`/spocs/${h.spoc.id}`} className="hover:text-primary">
                            {h.spoc.name}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="whitespace-nowrap">{h.what}</td>
                      <td className="whitespace-nowrap text-muted-foreground">{h.field}</td>
                      <td className="whitespace-nowrap">{h.previous || '—'}</td>
                      <td className="whitespace-nowrap font-medium">{h.next || '—'}</td>
                      <td className="whitespace-nowrap">{h.by ? fullName(h.by) : '—'}</td>
                      <td className="max-w-56 truncate text-muted-foreground">{h.note ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </>
            )}
          </table>
        </div>
      )}

      <AssignActionBar
        action={action}
        ids={ids}
        onDone={() => {
          setPicked({});
          void query.refetch();
        }}
        onClose={() => setAction(null)}
      />
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="clients.read">
      <AssignmentsPage />
    </RequirePermission>
  );
}
