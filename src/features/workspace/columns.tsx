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
import { ActivityCell } from '@/features/spocs/SpocActivity';
import type { ReactNode } from 'react';
import { LeadBadge } from '@/features/spocs/LeadMark';
import { fmtDateTime, fmtInr, fmtNumber } from '@/lib/format';
import { MessageLogCell, CalendlyLine, ReachCell } from '@/features/campaigns/MessageLog';
import {
  ProgrammeCount,
  ClientCampaignsCount,
  MailHistoryButton,
  WaHistoryButton,
} from './CountCells';
import { Pill } from '@/components/common/badges';
import { CALL_STATUS_LABEL, callTone } from '@/types/callPriority';
import type { Spoc } from '@/types/crm';
import type { HeaderFilter } from '@/components/data-table/types';

/** the grid columns the server can order by — must match the API's sortBy enum */
export type SpocSort =
  | 'firstName' | 'clientName' | 'designation' | 'state'
  | 'email' | 'phone' | 'leadStage' | 'createdAt';

/**
 * The SPOC fields a cell may write back.
 *
 * This is CASPA's `$EDITABLE_FIELDS` — which in their file is literally `[]`,
 * with the comment "Editing is disabled on this screen - the table is
 * read-only, and the update endpoint rejects every field (empty list => 403)".
 * The UI, the handler and the whitelist are all still there; only the list was
 * emptied. So the set below is the one their own `$COLUMN_MAP` marks as
 * SPOC-owned (`s_name`, `s_designation`, `s_email`, `s_mobile1`, `linkedin`,
 * `s_state`, `s_pincode`) plus the neighbouring fields we carry and they don't.
 *
 * Client-owned columns are absent on purpose, exactly as CASPA refuses them:
 * "Field lives in the client table and can't be edited here." Industry and
 * category belong to the client, and one SPOC's grid row is the wrong place to
 * change a fact about a company with forty other SPOCs.
 */
export type EditField =
  | 'firstName' | 'lastName'
  | 'designation' | 'department' | 'seniority'
  | 'email' | 'phone' | 'phone2' | 'linkedinUrl'
  | 'state' | 'district' | 'city' | 'pincode'
  | 'erp';

export interface ColumnEdit {
  /** the fields this one cell writes, in the order the editor shows them */
  fields: EditField[];
  /** placeholder per field, same order — only needed when a cell writes two */
  hints?: string[];
  /** picks the keyboard on a phone and the browser's own validation */
  kind?: 'text' | 'email' | 'tel' | 'url';
  /** editor width, so a pincode box isn't as wide as an email box */
  width?: string;
}

export interface SpocColumn {
  key: string;
  label: string;
  /** the heading it sits under in the chooser */
  group: 'SPOC' | 'Contact' | 'Client' | 'Sales' | 'Data quality';
  /** set when a header click can order the whole result set on the server */
  sort?: SpocSort;
  cell: (s: Spoc) => ReactNode;
  className?: string;
  /** set when the cell can be typed into in place */
  edit?: ColumnEdit;
  /** CASPA's per-column filter under the heading (needs the table's headerFilters) */
  headerFilter?: HeaderFilter;
}

/** the current value of an editable field, always as a string the input can hold */
export const readEdit = (s: Spoc, f: EditField): string => {
  const v = (s as unknown as Record<string, unknown>)[f];
  return v === null || v === undefined ? '' : String(v);
};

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

/** CASPA capFmt: these two were typed as text there, some with units; a bare number reads ₹2,535.2 Cr */
const typedMoney = (raw: string | null | undefined) => {
  const t = (raw ?? '').trim();
  if (!t || ['-', 'na', 'n/a', 'null', '0'].includes(t.toLowerCase())) return dash;
  const n = Number(t.replace(/[,₹\s]/g, ''));
  if (!Number.isFinite(n) || n <= 0) return <span>{t}</span>;
  const r = (x: number) => (Math.round(x * 100) / 100).toLocaleString('en-IN');
  return (
    <span title={fmtInr(n)}>
      {n >= 1e7 ? `₹${r(n / 1e7)} Cr` : n >= 1e5 ? `₹${r(n / 1e5)} L` : fmtInr(n)}
    </span>
  );
};

const fullName = (s: Spoc) => [s.firstName, s.lastName].filter(Boolean).join(' ') || '—';

export const ALL_COLUMNS: SpocColumn[] = [
  // ── who ──
  {
    key: 'name', label: 'Name', group: 'SPOC', sort: 'firstName',
    className: 'font-medium',
    // two boxes, not one with a guessed split: "Anil Kumar Reddy" has no single
    // right answer, and a migration full of stray quotes is the wrong place to guess
    edit: { fields: ['firstName', 'lastName'], hints: ['First', 'Last'], width: 'w-[7rem]' },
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
    edit: { fields: ['designation'], width: 'w-[12rem]' },
    headerFilter: { type: 'text', key: 'designation', placeholder: 'Designation contains…' },
  },
  {
    key: 'department', label: 'Department', group: 'SPOC',
    cell: s => muted(s.department),
    edit: { fields: ['department'], width: 'w-[11rem]' },
  },
  {
    key: 'seniority', label: 'Seniority', group: 'SPOC',
    cell: s => muted(s.seniority),
    edit: { fields: ['seniority'], width: 'w-[9rem]' },
    headerFilter: { type: 'values', key: 'seniority', facet: 'seniority' },
  },
  {
    key: 'roleCategory', label: 'Role Category', group: 'SPOC',
    cell: s => muted(s.roleCategory?.label ?? null),
    headerFilter: { type: 'values', key: 'roleCategoryId', facet: 'roleCategoryId' },
  },
  {
    key: 'decisionAuthority', label: 'Decision Authority', group: 'SPOC',
    cell: s => muted(s.decisionAuthority?.label ?? null),
    headerFilter: { type: 'values', key: 'decisionAuthorityId', facet: 'decisionAuthorityId' },
  },
  {
    key: 'totalExp', label: 'Total Exp', group: 'SPOC',
    cell: s => (s.totalExpYears ? <span className="tabular">{s.totalExpYears}y</span> : dash),
  },

  // ── how to reach them ──
  {
    key: 'email', label: 'Email', group: 'Contact', sort: 'email',
    className: 'min-w-[19rem]',
    // CASPA L21587: ✓/✗ "a campaign mail was delivered" + "N campaign mails ›" — on one line beside the address
    cell: s => (
      <div className="flex min-w-0 items-center gap-2">
        {s.email ? (
          <a href={`mailto:${s.email}`} className="min-w-0 flex-1 truncate hover:text-primary" data-no-row-click title={s.email}>
            {s.email}
          </a>
        ) : (
          <span className="flex-1">{dash}</span>
        )}
        <div data-no-row-click data-own-popup className="shrink-0 whitespace-nowrap">
          <ReachCell spocId={s.id} spocName={fullName(s)} reach={s.reach} channel="EMAIL" />
        </div>
      </div>
    ),
    edit: { fields: ['email'], kind: 'email', width: 'w-[15rem]' },
  },
  {
    key: 'phone', label: 'Mobile', group: 'Contact', sort: 'phone',
    className: 'min-w-[12rem] whitespace-nowrap',
    // CASPA: ✓/✗ "WhatsApp sent" + "💬 N WhatsApp msgs ›" — on one line beside the number
    cell: s => (
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          {s.phone ? (
            <a href={`tel:${s.phone}`} className="hover:text-primary" data-no-row-click>
              {s.phone}
            </a>
          ) : (
            dash
          )}
          <div data-no-row-click data-own-popup className="shrink-0">
            <ReachCell
              spocId={s.id}
              spocName={fullName(s)}
              reach={s.reach}
              channel="WHATSAPP"
              who={{ designation: s.designation, client: s.client?.name, phone: s.phone }}
            />
          </div>
        </div>
        <div data-no-row-click data-own-popup>
          <CalendlyLine meet={s.reach?.meet} />
        </div>
      </div>
    ),
    edit: { fields: ['phone'], kind: 'tel', width: 'w-[10rem]' },
  },
  {
    key: 'phone2', label: 'Mobile 2', group: 'Contact',
    cell: s => muted(s.phone2),
    edit: { fields: ['phone2'], kind: 'tel', width: 'w-[10rem]' },
  },
  {
    key: 'linkedin', label: 'LinkedIn', group: 'Contact',
    cell: s =>
      s.linkedinUrl ? (
        <a href={s.linkedinUrl} target="_blank" rel="noreferrer"
           className="text-primary hover:underline" data-no-row-click>
          Profile
        </a>
      ) : dash,
    edit: { fields: ['linkedinUrl'], kind: 'url', width: 'w-[18rem]' },
  },
  {
    key: 'state', label: 'SPOC State', group: 'Contact', sort: 'state',
    cell: s => muted(s.state),
    edit: { fields: ['state'], width: 'w-[10rem]' },
    headerFilter: { type: 'values', key: 'state', facet: 'state' },
  },
  {
    key: 'district', label: 'District', group: 'Contact',
    cell: s => muted(s.district),
    edit: { fields: ['district'], width: 'w-[10rem]' },
    headerFilter: { type: 'values', key: 'district', facet: 'district' },
  },
  {
    key: 'city', label: 'City', group: 'Contact',
    cell: s => muted(s.city),
    edit: { fields: ['city'], width: 'w-[10rem]' },
    headerFilter: { type: 'values', key: 'city', facet: 'city' },
  },
  {
    key: 'pincode', label: 'SPOC Pincode', group: 'Contact',
    className: 'tabular', cell: s => muted(s.pincode),
    edit: { fields: ['pincode'], width: 'w-[6rem]' },
    headerFilter: { type: 'text', key: 'pincode', placeholder: 'PIN…' },
  },
  {
    // CASPA "Distance (km)" — from our nearest office
    key: 'distance', label: 'Distance (km)', group: 'Contact',
    className: 'tabular text-right', cell: s => muted(s.distanceKm != null ? String(Number(s.distanceKm)) : null),
  },

  // ── the client behind them ──
  {
    key: 'client', label: 'Client Name', group: 'Client', sort: 'clientName',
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
    headerFilter: { type: 'values', key: 'industryId', facet: 'industryId' },
  },
  {
    key: 'category', label: 'CSR Spent Category', group: 'Client',
    className: 'max-w-[10rem] truncate',
    cell: s => muted(s.client.company?.category?.label ?? null),
    headerFilter: { type: 'values', key: 'clientCategoryId', facet: 'clientCategoryId' },
  },
  {
    key: 'empSize', label: 'Emp Size', group: 'Client',
    cell: s => muted(s.client.company?.employeeSize?.label ?? null),
    headerFilter: { type: 'values', key: 'employeeSizeId', facet: 'employeeSizeId' },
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
    // SL14 — CASPA's Annual Revenue (KaaS / TaaS pages, ₹ Cr next to IT Expenses)
    key: 'revenue', label: 'Annual Revenue', group: 'Client',
    className: 'tabular whitespace-nowrap',
    cell: s => {
      const f = s.client.corporateFinancials?.[0];
      return f?.revenueRs ? <span title={`FY ${f.fy}`}>{crore(f.revenueRs)}</span> : dash;
    },
  },
  {
    key: 'csrSpent', label: 'CSR Spent', group: 'Client',
    className: 'tabular whitespace-nowrap',
    cell: s =>
      s.client.csr?.latestSpentRs
        ? <span className="font-semibold" title={s.client.csr.latestFy ? `FY ${s.client.csr.latestFy}` : undefined}>{fmtInr(s.client.csr.latestSpentRs)}</span>
        : dash,
  },
  { key: 'csrFy', label: 'CSR FY', group: 'Client', cell: s => muted(s.client.csr?.latestFy ?? null), headerFilter: { type: 'values', key: 'csrFy', facet: 'csrFy' } },
  // CASPA's other client columns (tbl_csr), as CASPA wrote them
  { key: 'csrCategory', label: 'CSR Category', group: 'Client', className: 'whitespace-nowrap', cell: s => muted(s.client.csr?.caspaCsrCategory ?? null) },
  { key: 'authorisedCategory', label: 'Authorised Category', group: 'Client', className: 'whitespace-nowrap', cell: s => typedMoney(s.client.csr?.authorisedCategory) },
  { key: 'itExpenses', label: 'IT Expenses', group: 'Client', className: 'whitespace-nowrap', cell: s => typedMoney(s.client.csr?.itExpenses) },
  { key: 'csrEligible', label: 'CSR Eligible', group: 'Client', cell: s => yesNo(s.client.csr?.csrEligible) },
  { key: 'clientState', label: 'State', group: 'Client', cell: s => muted(s.client.locations?.[0]?.state ?? null) },
  { key: 'clientPincode', label: 'Pincode', group: 'Client', className: 'tabular', cell: s => muted(s.client.locations?.[0]?.pincode ?? null) },
  {
    key: 'skilling', label: 'Skilling Programs', group: 'Client', className: 'tabular text-right',
    cell: s => <ProgrammeCount clientId={s.client.id} clientName={s.client.name} kind="skilling" count={s.programs?.skilling ?? 0} />,
  },
  {
    key: 'placement', label: 'Placement Execution', group: 'Client', className: 'tabular text-right',
    cell: s => <ProgrammeCount clientId={s.client.id} clientName={s.client.name} kind="placement" count={s.programs?.placement ?? 0} />,
  },

  // ── where it stands commercially ──
  {
    key: 'lead', label: 'Lead', group: 'Sales', sort: 'leadStage',
    className: 'whitespace-nowrap',
    cell: s => <LeadBadge stage={s.leadStage} callPriority={s.callPriority} />,
  },
  {
    key: 'salesStatus', label: 'Sales Status', group: 'Sales',
    // opens the status history (CASPA activity pop-up, Sales Status tab)
    cell: s => (s.salesStatus?.label ? <ActivityCell spocId={s.id} tab="status">{s.salesStatus.label}</ActivityCell> : dash),
    headerFilter: { type: 'values', key: 'salesStatusId', facet: 'salesStatusId' },
  },
  {
    key: 'handler', label: 'SPOC By', group: 'Sales',
    cell: s => muted([s.handler?.firstName, s.handler?.lastName].filter(Boolean).join(' ') || null),
    headerFilter: { type: 'values', key: 'handlerId', facet: 'handlerId' },
  },
  {
    key: 'businessUnit', label: 'Business Unit', group: 'Sales',
    cell: s => muted(s.businessUnit?.name ?? null),
  },
  {
    key: 'serviceLine', label: 'Service Line', group: 'Sales',
    cell: s => muted(s.serviceLine?.name ?? null),
  },
  {
    key: 'keyAccount', label: 'Key Account', group: 'Sales',
    cell: s =>
      s.keyAccountUser
        ? muted([s.keyAccountUser.firstName, s.keyAccountUser.lastName].filter(Boolean).join(' '))
        : dash,
  },
  {
    key: 'campaigns', label: 'Messages', group: 'Sales',
    className: 'tabular',
    cell: s => (
      <span data-no-row-click>
        <MessageLogCell spocId={s.id} spocName={fullName(s)} count={s._count?.campaignRecipients ?? 0} />
      </span>
    ),
  },
  {
    // CASPA "Email History": campaign mails sent, ✓ once one was delivered
    key: 'emailHistory', label: 'Email History', group: 'Sales', className: 'tabular whitespace-nowrap',
    cell: s => {
      const r = s.reach;
      if (!r?.mails) return dash;
      return (
        <MailHistoryButton spocId={s.id} spocName={fullName(s)}>
          <span title={r.mailReplied ? 'Replied' : r.mailDelivered ? 'Delivered' : 'Sent, not confirmed delivered'}>✉️ {r.mails}{r.mailReplied ? ' ↩' : r.mailDelivered ? ' ✓' : ''}</span>
        </MailHistoryButton>
      );
    },
  },
  {
    // CASPA "WhatsApp" (sent / not sent) + "WhatsApp Msgs"
    key: 'whatsapp', label: 'WhatsApp', group: 'Sales', className: 'tabular whitespace-nowrap',
    cell: s => {
      const r = s.reach;
      if (!r?.wa) return <span data-no-row-click className="text-[12px] text-muted-foreground">Not sent</span>;
      return (
        <WaHistoryButton spocId={s.id} spocName={fullName(s)} who={{ designation: s.designation, client: s.client?.name, phone: s.phone }}>
          <span title={r.waReplied ? 'Replied' : r.waSent ? 'Sent' : 'Failed'}>💬 {r.wa}{r.waReplied ? ' ↩' : r.waSent ? ' ✓' : ' ✗'}</span>
        </WaHistoryButton>
      );
    },
  },
  {
    key: 'clientCampaigns', label: 'Client Campaigns', group: 'Sales', className: 'tabular text-right',
    cell: s => <ClientCampaignsCount clientId={s.client.id} clientName={s.client.name} count={s.campaignsRun?.client ?? 0} />,
  },
  {
    key: 'spocCampaigns', label: 'SPOC Campaigns', group: 'Sales', className: 'tabular text-right',
    cell: s => <MessageLogCell spocId={s.id} spocName={fullName(s)} count={s.campaignsRun?.spoc ?? 0} />,
  },
  {
    // CASPA "Assigned Sales": who the CLIENT is assigned to now (SPOC by is the SPOC's owner)
    key: 'assignedSales', label: 'Assigned Sales', group: 'Sales',
    className: 'max-w-[12rem] truncate',
    cell: s => {
      const names = (s.assignedSales ?? []).map(a => a.name);
      return names.length ? <span title={names.join('\n')}>{names.join(', ')}</span> : dash;
    },
  },
  {
    // CASPA "Comments" (newest inline) + the activity count that opens the history
    key: 'comments', label: 'Comments', group: 'Sales',
    className: 'max-w-[16rem]',
    cell: s => {
      const c = s.comments;
      if (!c?.count) return dash;
      return (
        <ActivityCell spocId={s.id} tab="comment">
          <span className="block truncate text-[12px]" title={c.latest ? `${c.latest.by} · ${fmtDateTime(c.latest.at)}\n${c.latest.text}` : undefined}>{c.latest?.text ?? ''}</span>
          <span className="text-[11px] text-muted-foreground">{c.count} comment{c.count === 1 ? '' : 's'} ›</span>
        </ActivityCell>
      );
    },
  },
  {
    key: 'openTasks', label: 'Tasks', group: 'Sales',
    className: 'tabular text-right',
    cell: s => (s.openTasks ? <ActivityCell spocId={s.id} tab="task"><span className="text-primary hover:underline">{s.openTasks} ›</span></ActivityCell> : dash),
  },
  {
    key: 'caspaClientId', label: 'Client ID', group: 'Data quality',
    className: 'tabular',
    cell: s => muted(s.caspaId?.client != null ? String(s.caspaId.client) : null),
  },
  {
    key: 'caspaSpocId', label: 'SPOC ID', group: 'Data quality',
    className: 'tabular',
    cell: s => muted(s.caspaId?.spoc != null ? String(s.caspaId.spoc) : null),
  },
  {
    // CASPA call_status — the latest call outcome, set from Call Priority / the SPOC page
    key: 'callStatus', label: 'Call Status', group: 'Sales',
    className: 'whitespace-nowrap',
    cell: s =>
      s.callStatus ? (
        <span title={s.callStatusAt ? `${fmtDateTime(s.callStatusAt)}` : undefined}>
          <Pill tone={callTone(s.callStatus)}>{CALL_STATUS_LABEL[s.callStatus]}</Pill>
        </span>
      ) : dash,
  },
  {
    key: 'erp', label: 'ERP', group: 'Sales',
    cell: s => muted(s.erp),
    edit: { fields: ['erp'], width: 'w-[10rem]' },
    headerFilter: { type: 'text', key: 'erp', placeholder: 'ERP contains…' },
  },

  // ── can we trust the row ──
  {
    key: 'emailStatus', label: 'Email Status', group: 'Data quality',
    cell: s => muted(s.emailStatus ?? null),
  },
  {
    key: 'validation', label: 'Validation', group: 'Data quality',
    className: 'tabular',
    cell: s => (s.validationScore === null ? dash : <span>{s.validationScore}</span>),
  },
  { key: 'source', label: 'Source', group: 'Data quality', cell: s => muted(s.source?.label ?? null), headerFilter: { type: 'values', key: 'sourceId', facet: 'sourceId' } },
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
    key: 'updatedAt', label: 'Last Modified', group: 'Data quality',
    className: 'whitespace-nowrap',
    cell: s => muted(s.updatedAt ? new Date(s.updatedAt).toLocaleDateString() : null),
  },
];

export const COLUMN_BY_KEY = new Map(ALL_COLUMNS.map(c => [c.key, c]));

/**
 * Relevance (25 Dec 2026): the clients-list group a client column belongs to. A view whose
 * business unit + service line has no such group (B2I, B2G, KaaS / TaaS / OEM … — see
 * clients/businessViews.ts resolveView) folds the column under "From other views".
 */
export const COLUMN_TOPIC: Record<string, string> = {
  industry: 'Company', category: 'Company', empSize: 'Company', group: 'Company', listed: 'Company', yearInc: 'Company',
  revenue: 'Company financials', itExpenses: 'Company financials',
  csrSpent: 'CSR', csrFy: 'CSR', csrCategory: 'CSR', authorisedCategory: 'CSR', csrEligible: 'CSR',
  skilling: 'CSR', placement: 'CSR',
};
/** does this column belong to the view with these groups (none given = every view) */
export const fitsView = (key: string, groups?: readonly string[]) =>
  !groups || !COLUMN_TOPIC[key] || groups.includes(COLUMN_TOPIC[key]!);

/** what the roster opens with — CASPA's default spread, in its order (31 Dec 2026); the name leads
 *  because it stays in view while the rest scrolls, and sift's own three close the row */
export const DEFAULT_COLUMNS = [
  'name', 'client', 'assignedSales', 'category', 'authorisedCategory', 'itExpenses', 'csrSpent',
  'industry', 'serviceLine', 'clientState', 'clientPincode',
  'designation', 'email', 'phone', 'whatsapp', 'linkedin', 'state', 'pincode', 'distance',
  'caspaClientId', 'caspaSpocId', 'skilling', 'placement',
  'emailHistory', 'clientCampaigns', 'spocCampaigns', 'comments', 'callStatus', 'lead',
];

export const COLUMN_GROUPS: SpocColumn['group'][] = [
  'SPOC', 'Contact', 'Client', 'Sales', 'Data quality',
];

/** keys → column defs, dropping anything unknown and never returning an empty grid */
export const resolveColumns = (keys: string[]): SpocColumn[] => {
  const picked = keys.map(k => COLUMN_BY_KEY.get(k)).filter((c): c is SpocColumn => !!c);
  return picked.length ? picked : DEFAULT_COLUMNS.map(k => COLUMN_BY_KEY.get(k)!);
};
