// File: clientSummaryGrid.tsx
// Path: src/features/workspace/clientSummaryGrid.tsx
//
// The dashboard's Clients view (CASPA's "Summary": one row per client of the slice, with its SPOC
// and reach counts) on the shared DataTable (24 Dec 2026) — the same column bar, templates,
// sorting, paging, full screen, menus and export as the Clients page. CASPA shows Authorised
// category, IT expenses, Skilling and Placement only when there is data behind them; here they
// start hidden in that case and can be added from Columns.

import Link from 'next/link';
import type { DataColumn, GroupTone } from '@/components/data-table';
import type { ClientSpocMode } from '@/features/clients/popups/ClientPopups';
import { fmtNumber } from '@/lib/format';
import type { ClientSummaryRow, ClientSummarySort } from '@/types/clientSummary';
import { crore } from './columns';

type Group = 'Client' | 'Reach' | 'Outreach' | 'Programmes';
const TONE: Record<Group, GroupTone> = {
  Client: 'violet',
  Reach: 'green',
  Outreach: 'amber',
  Programmes: 'blue',
};

/** CASPA "Summary" columns, in CASPA's order */
const COLS: {
  key: ClientSummarySort;
  label: string;
  group: Group;
  num?: boolean;
  title?: string;
  /** first click sorts high → low */
  descFirst?: boolean;
}[] = [
  { key: 'clientId', label: 'Client ID', group: 'Client', title: 'The CASPA client id' },
  { key: 'sales', label: 'Assigned Sales', group: 'Client' },
  { key: 'state', label: 'State', group: 'Client' },
  { key: 'baseLocation', label: 'Base Location', group: 'Client' },
  { key: 'clientName', label: 'Client Name', group: 'Client' },
  { key: 'industry', label: 'Industry', group: 'Client' },
  { key: 'category', label: 'CSR Spent Category', group: 'Client' },
  {
    key: 'authorisedCapital',
    label: 'Authorised Category',
    group: 'Client',
    num: true,
    descFirst: true,
    title: 'Authorised capital: CASPA’s figure, else the latest filed one',
  },
  { key: 'itExpenses', label: 'IT Expenses', group: 'Client' },
  {
    key: 'spocs',
    label: 'SPOC Count',
    group: 'Reach',
    num: true,
    descFirst: true,
    title: 'SPOCs of this client in the slice',
  },
  { key: 'withEmail', label: 'With Email', group: 'Reach', num: true, descFirst: true },
  { key: 'withMobile', label: 'With Mobile', group: 'Reach', num: true, descFirst: true },
  { key: 'withBoth', label: 'Email & Mobile', group: 'Reach', num: true, descFirst: true },
  {
    key: 'campaigns',
    label: 'Campaigns',
    group: 'Outreach',
    num: true,
    descFirst: true,
    title: 'Email campaigns run on this client’s SPOCs',
  },
  {
    key: 'whatsapp',
    label: 'WhatsApp',
    group: 'Outreach',
    num: true,
    descFirst: true,
    title: 'WhatsApp messages sent to this client’s SPOCs',
  },
  {
    key: 'skilling',
    label: 'Skilling',
    group: 'Programmes',
    num: true,
    descFirst: true,
    title: 'Skilling programmes on record',
  },
  {
    key: 'placement',
    label: 'Placement',
    group: 'Programmes',
    num: true,
    descFirst: true,
    title: 'Placement executions on record',
  },
];

/** which clients-list view group a summary column belongs to (see clients/businessViews.ts) */
const SUMMARY_TOPIC: Partial<Record<string, string>> = {
  industry: 'Company',
  category: 'CSR',
  authorisedCapital: 'Company financials',
  itExpenses: 'Company financials',
  skilling: 'CSR',
  placement: 'CSR',
};

export const SUMMARY_ORDER = [...COLS.map(c => c.key as string), '__actions'];

const dash = <span className="text-muted-foreground">—</span>;
const zero = <span className="text-muted-foreground">0</span>;

/** CASPA stores the authorised figure as text; shown in crore like the other amounts */
const capital = (r: ClientSummaryRow): string => {
  const n = r.authorisedCategory ? Number(r.authorisedCategory.replace(/[,\s]/g, '')) : NaN;
  if (Number.isFinite(n)) return crore(n);
  return (
    r.authorisedCategory ?? (r.authorisedCapitalRs != null ? crore(r.authorisedCapitalRs) : '')
  );
};

/** the plain value of a cell, for CSV / Excel */
const plain = (r: ClientSummaryRow, k: ClientSummarySort): string | number | null => {
  switch (k) {
    case 'clientId':
      return r.caspaId ?? null;
    case 'sales':
      return r.sales.join(', ');
    case 'state':
      return r.state;
    case 'baseLocation':
      return r.baseLocation;
    case 'clientName':
      return r.name;
    case 'industry':
      return r.industry;
    case 'category':
      return r.category;
    case 'authorisedCapital':
      return capital(r) || null;
    case 'itExpenses':
      return r.itExpenses;
    default:
      return r[k];
  }
};

/** what a count of this table opens (features/clients/popups) */
export type SummaryPopup = ClientSpocMode | 'campaigns' | 'whatsapp';

export function summaryGridColumns({
  available,
  showCapital,
  maxSpocs,
  onProgrammes,
  onOpen,
  actions,
  groups,
}: {
  available: { itExpenses?: boolean; skilling?: boolean; placement?: boolean } | undefined;
  showCapital: boolean;
  /** the biggest SPOC count on the page — the little bar beside each count */
  maxSpocs: number;
  onProgrammes: (r: ClientSummaryRow, kind: 'skilling' | 'placement') => void;
  /** a SPOC, campaign or WhatsApp count was clicked */
  onOpen: (r: ClientSummaryRow, what: SummaryPopup) => void;
  actions: (r: ClientSummaryRow) => React.ReactNode;
  /** the business unit + service line view's groups (relevance): other columns fold away */
  groups?: readonly string[];
}): DataColumn<ClientSummaryRow>[] {
  const fits = (k: string) => !groups || !SUMMARY_TOPIC[k] || groups.includes(SUMMARY_TOPIC[k]!);
  const shownByData = (k: ClientSummarySort) =>
    k === 'authorisedCapital'
      ? showCapital
      : k === 'itExpenses' || k === 'skilling' || k === 'placement'
        ? !!available?.[k]
        : true;
  const max = maxSpocs || 1;

  const count = (r: ClientSummaryRow, n: number, what: SummaryPopup, title: string) =>
    n ? (
      <button
        type="button"
        data-no-row-click
        title={`${title} - click to view`}
        className="font-medium text-primary hover:underline"
        onClick={() => onOpen(r, what)}
      >
        {fmtNumber(n)}
      </button>
    ) : (
      zero
    );
  const cell = (r: ClientSummaryRow, k: ClientSummarySort) => {
    switch (k) {
      case 'clientId':
        return <span className="tabular text-muted-foreground">{r.caspaId ?? '—'}</span>;
      case 'clientName':
        return (
          <Link
            href={`/clients/${r.id}`}
            className="font-medium hover:text-primary"
            data-no-row-click
          >
            {r.name}
          </Link>
        );
      case 'skilling':
      case 'placement':
        return r[k] ? (
          <button
            type="button"
            data-no-row-click
            className="font-medium text-primary hover:underline"
            onClick={() => onProgrammes(r, k)}
          >
            {fmtNumber(r[k])}
          </button>
        ) : (
          zero
        );
      case 'spocs':
        return (
          <span className="flex items-center justify-end gap-1.5">
            <span
              className="h-1.5 rounded bg-primary/40"
              style={{ width: `${Math.max(4, (r.spocs / max) * 48)}px` }}
              aria-hidden
            />
            {count(r, r.spocs, 'all', `View all ${r.spocs} SPOCs`)}
          </span>
        );
      case 'withBoth':
        return count(r, r.withBoth, 'both', `${r.withBoth} of ${r.spocs} SPOCs have both`);
      case 'withEmail':
        return count(r, r.withEmail, 'email', `${r.withEmail} of ${r.spocs} SPOCs have an email`);
      case 'withMobile':
        return count(
          r,
          r.withMobile,
          'mobile',
          `${r.withMobile} of ${r.spocs} SPOCs have a mobile`
        );
      case 'campaigns':
        return count(r, r.campaigns, 'campaigns', 'Campaigns run on this client');
      case 'whatsapp':
        return count(r, r.whatsapp, 'whatsapp', 'WhatsApp messages sent to this client');
      default: {
        const v = plain(r, k);
        return v == null || v === '' ? dash : <span className="text-muted-foreground">{v}</span>;
      }
    }
  };

  return [
    ...COLS.map(
      c =>
        ({
          id: c.key,
          header: c.label,
          enableHiding: c.key !== 'clientName',
          meta: {
            label: c.label,
            sortKey: c.key,
            sortDescFirst: c.descFirst,
            align: c.num ? 'right' : undefined,
            group: c.group,
            groupTone: TONE[c.group],
            defaultHidden: !shownByData(c.key) || !fits(c.key),
            otherView: !fits(c.key) || undefined,
            locked: c.key === 'clientName' || undefined,
            sticky: c.key === 'clientName' || undefined,
            exportValue: r => plain(r, c.key),
          },
          cell: ({ row }) => (
            <div
              title={c.title}
              className={
                c.num
                  ? 'text-right tabular'
                  : c.key === 'clientName'
                    ? 'max-w-[18rem] truncate'
                    : 'max-w-[14rem] truncate'
              }
            >
              {cell(row.original, c.key)}
            </div>
          ),
        }) satisfies DataColumn<ClientSummaryRow>
    ),
    {
      id: '__actions',
      header: '',
      enableHiding: false,
      meta: { locked: true, label: 'Actions', width: 44 },
      cell: ({ row }) => <div data-no-row-click>{actions(row.original)}</div>,
    } satisfies DataColumn<ClientSummaryRow>,
  ];
}
