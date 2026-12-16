// File: columns.tsx
// Path: src/features/workspace/columns.tsx
//
// THE ROSTER'S COLUMNS, AS DATA (16 Dec 2026).
//
// CASPA's grid carries thirteen columns and a chooser behind a "Columns" button. Hard-coding
// thirteen <td>s is how that page ended up 24,745 lines long, so here a column is a record:
// a key, a label, which group it belongs to in the chooser, whether the server can sort it,
// and how to draw the cell. Adding a column is one entry in this list.
//
// The chosen set lives in the URL (`?cols=…`), so a view someone built is a link they can send.
// Everything here is already on the roster row — no column costs an extra request.

import Link from 'next/link';
import type { ReactNode } from 'react';
import { LeadBadge } from '@/features/spocs/LeadMark';
import { fmtNumber } from '@/lib/format';
import type { Spoc } from '@/types/crm';

/** the grid columns the server can order by — must match the API's sortBy enum */
export type SpocSort =
  | 'firstName' | 'clientName' | 'designation' | 'state'
  | 'email' | 'phone' | 'leadStage' | 'createdAt';

export interface SpocColumn {
  key: string;
  label: string;
  /** the heading it sits under in the chooser */
  group: 'SPOC' | 'Contact' | 'Client' | 'Sales' | 'Data quality';
  /** set when a header click can order the whole result set on the server */
  sort?: SpocSort;
  cell: (s: Spoc) => ReactNode;
  className?: string;
}

const dash = <span className="text-muted-foreground">—</span>;
const text = (v: string | null | undefined) => (v ? <span>{v}</span> : dash);
const muted = (v: string | null | undefined) =>
  v ? <span className="text-muted-foreground">{v}</span> : dash;
const yesNo = (v: boolean | null | undefined) =>
  v === null || v === undefined ? dash : <span>{v ? 'Yes' : 'No'}</span>;

/** ₹ the way the business says it: ₹1,308 Cr, ₹5.2 L */
export const crore = (v: string | number | null | undefined) => {
  const n = Number(v) || 0;
  if (!n) return '—';
  if (n >= 1e7) return `₹${fmtNumber(Math.round(n / 1e7))} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1)} L`;
  return `₹${fmtNumber(n)}`;
};

const fullName = (s: Spoc) => [s.firstName, s.lastName].filter(Boolean).join(' ') || '—';

export const ALL_COLUMNS: SpocColumn[] = [
  // ── who ──
  {
    key: 'name', label: 'Name', group: 'SPOC', sort: 'firstName',
    className: 'font-medium',
    cell: s => (
      <Link href={`/spocs/${s.id}`} className="hover:text-primary" data-no-row-click>
        {fullName(s)}
      </Link>
    ),
  },
  {
    key: 'designation', label: 'Designation', group: 'SPOC', sort: 'designation',
    className: 'max-w-[11rem] truncate',
    cell: s => muted(s.designation),
  },
  { key: 'department', label: 'Department', group: 'SPOC', cell: s => muted(s.department) },
  { key: 'seniority', label: 'Seniority', group: 'SPOC', cell: s => muted(s.seniority) },
  {
    key: 'roleCategory', label: 'Role category', group: 'SPOC',
    cell: s => muted(s.roleCategory?.label ?? null),
  },
  {
    key: 'decisionAuthority', label: 'Decision authority', group: 'SPOC',
    cell: s => muted(s.decisionAuthority?.label ?? null),
  },
  {
    key: 'totalExp', label: 'Total exp', group: 'SPOC',
    cell: s => (s.totalExpYears ? <span className="tabular">{s.totalExpYears}y</span> : dash),
  },

  // ── how to reach them ──
  {
    key: 'email', label: 'Email', group: 'Contact', sort: 'email',
    className: 'max-w-[13rem] truncate',
    cell: s =>
      s.email ? (
        <a href={`mailto:${s.email}`} className="hover:text-primary" data-no-row-click>
          {s.email}
        </a>
      ) : dash,
  },
  {
    key: 'phone', label: 'Mobile', group: 'Contact', sort: 'phone',
    className: 'whitespace-nowrap',
    cell: s =>
      s.phone ? (
        <a href={`tel:${s.phone}`} className="hover:text-primary" data-no-row-click>
          {s.phone}
        </a>
      ) : dash,
  },
  { key: 'phone2', label: 'Mobile 2', group: 'Contact', cell: s => muted(s.phone2) },
  {
    key: 'linkedin', label: 'LinkedIn', group: 'Contact',
    cell: s =>
      s.linkedinUrl ? (
        <a href={s.linkedinUrl} target="_blank" rel="noreferrer"
           className="text-primary hover:underline" data-no-row-click>
          Profile
        </a>
      ) : dash,
  },
  { key: 'state', label: 'State', group: 'Contact', sort: 'state', cell: s => muted(s.state) },
  { key: 'district', label: 'District', group: 'Contact', cell: s => muted(s.district) },
  { key: 'city', label: 'City', group: 'Contact', cell: s => muted(s.city) },
  {
    key: 'pincode', label: 'Pincode', group: 'Contact',
    className: 'tabular', cell: s => muted(s.pincode),
  },

  // ── the client behind them ──
  {
    key: 'client', label: 'Client', group: 'Client', sort: 'clientName',
    className: 'max-w-[15rem] truncate',
    cell: s => (
      <Link href={`/clients/${s.client.id}`} className="hover:text-primary" data-no-row-click>
        {s.client.name}
      </Link>
    ),
  },
  {
    key: 'industry', label: 'Industry', group: 'Client',
    className: 'max-w-[11rem] truncate',
    cell: s => muted(s.client.company?.industry?.label ?? null),
  },
  {
    key: 'category', label: 'Category', group: 'Client',
    className: 'max-w-[10rem] truncate',
    cell: s => muted(s.client.company?.category?.label ?? null),
  },
  {
    key: 'empSize', label: 'Emp size', group: 'Client',
    cell: s => muted(s.client.company?.employeeSize?.label ?? null),
  },
  {
    key: 'group', label: 'Group', group: 'Client',
    className: 'max-w-[10rem] truncate',
    cell: s => muted(s.client.company?.groupName ?? null),
  },
  { key: 'listed', label: 'Listed', group: 'Client', cell: s => yesNo(s.client.company?.isListed) },
  {
    key: 'yearInc', label: 'Incorporated', group: 'Client',
    className: 'tabular',
    cell: s =>
      s.client.company?.yearOfIncorporation
        ? <span>{s.client.company.yearOfIncorporation}</span>
        : dash,
  },
  {
    key: 'csrSpent', label: 'CSR spent', group: 'Client',
    className: 'tabular whitespace-nowrap',
    cell: s =>
      s.client.csr?.latestSpentRs
        ? <span title={s.client.csr.latestFy ?? ''}>{crore(s.client.csr.latestSpentRs)}</span>
        : dash,
  },
  { key: 'csrFy', label: 'CSR FY', group: 'Client', cell: s => muted(s.client.csr?.latestFy ?? null) },

  // ── where it stands commercially ──
  {
    key: 'lead', label: 'Lead', group: 'Sales', sort: 'leadStage',
    cell: s => <LeadBadge stage={s.leadStage} callPriority={s.callPriority} />,
  },
  {
    key: 'salesStatus', label: 'Sales status', group: 'Sales',
    cell: s => muted(s.salesStatus?.label ?? null),
  },
  {
    key: 'handler', label: 'SPOC by', group: 'Sales',
    cell: s => muted([s.handler?.firstName, s.handler?.lastName].filter(Boolean).join(' ') || null),
  },
  {
    key: 'businessUnit', label: 'Business unit', group: 'Sales',
    cell: s => muted(s.businessUnit?.name ?? null),
  },
  {
    key: 'serviceLine', label: 'Service line', group: 'Sales',
    cell: s => muted(s.serviceLine?.name ?? null),
  },
  {
    key: 'keyAccount', label: 'Key account', group: 'Sales',
    cell: s =>
      s.keyAccountUser
        ? muted([s.keyAccountUser.firstName, s.keyAccountUser.lastName].filter(Boolean).join(' '))
        : dash,
  },
  {
    key: 'campaigns', label: 'Messages', group: 'Sales',
    className: 'tabular',
    cell: s => {
      const n = s._count?.campaignRecipients ?? 0;
      return n ? <span>{fmtNumber(n)}</span> : dash;
    },
  },
  { key: 'erp', label: 'ERP', group: 'Sales', cell: s => muted(s.erp) },

  // ── can we trust the row ──
  {
    key: 'emailStatus', label: 'Email status', group: 'Data quality',
    cell: s => muted(s.emailStatus ?? null),
  },
  {
    key: 'validation', label: 'Validation', group: 'Data quality',
    className: 'tabular',
    cell: s => (s.validationScore === null ? dash : <span>{s.validationScore}</span>),
  },
  { key: 'source', label: 'Source', group: 'Data quality', cell: s => muted(s.source?.label ?? null) },
  {
    key: 'approval', label: 'Approval', group: 'Data quality',
    cell: s => muted(s.approvalStatus ?? null),
  },
  {
    key: 'createdAt', label: 'Added', group: 'Data quality', sort: 'createdAt',
    className: 'whitespace-nowrap',
    cell: s => muted(s.createdAt ? new Date(s.createdAt).toLocaleDateString() : null),
  },
  {
    key: 'updatedAt', label: 'Updated', group: 'Data quality',
    className: 'whitespace-nowrap',
    cell: s => muted(s.updatedAt ? new Date(s.updatedAt).toLocaleDateString() : null),
  },
];

export const COLUMN_BY_KEY = new Map(ALL_COLUMNS.map(c => [c.key, c]));

/** what the roster opens with — CASPA's default spread, in its order */
export const DEFAULT_COLUMNS = [
  'name', 'client', 'designation', 'state', 'email', 'phone', 'linkedin', 'lead',
];

export const COLUMN_GROUPS: SpocColumn['group'][] = [
  'SPOC', 'Contact', 'Client', 'Sales', 'Data quality',
];

/** keys → column defs, dropping anything unknown and never returning an empty grid */
export const resolveColumns = (keys: string[]): SpocColumn[] => {
  const picked = keys.map(k => COLUMN_BY_KEY.get(k)).filter((c): c is SpocColumn => !!c);
  return picked.length ? picked : DEFAULT_COLUMNS.map(k => COLUMN_BY_KEY.get(k)!);
};
