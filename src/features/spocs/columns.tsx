// File: columns.tsx
// Path: src/features/spocs/columns.tsx

'use client';

import Link from 'next/link';
import { Linkedin, Lock, Mail, Phone, Star } from 'lucide-react';
import {
  APPROVAL,
  ApprovalBadge,
  BAND,
  BandBadge,
  EMAIL_STATUS,
  EmailStatusBadge,
  LookupBadge,
} from '@/components/common/badges';
import { PersonCell, UserAvatar } from '@/components/common/UserAvatar';
import type { DataColumn, FilterDef } from '@/components/data-table';
import { fmtDate, fmtRelative, fullName, placeOf } from '@/lib/format';
import { DATA_FLAG, DataFlagPills, ProjectTags, SpocKeyStar } from '@/features/marks/SalesMarks';
import { LeadBadge, LeadMarkMenu } from '@/features/spocs/LeadMark';
import { MessageLogCell } from '@/features/campaigns/MessageLog';
import { spocsApi } from '@/lib/api/endpoints';
import type { Spoc, SpocDataFlag } from '@/types/crm';

export const spocFilters: FilterDef[] = [
  { key: 'clientId', label: 'Client', type: 'client' },
  {
    key: 'leadStage',
    label: 'Lead stage',
    type: 'select',
    multi: true,
    group: 'Sales',
    options: [
      { value: 'MQL', label: 'MQL — marketing qualified' },
      { value: 'SQL', label: 'SQL — sales qualified' },
      { value: 'NONE', label: 'Not qualified yet' },
    ],
  },
  {
    key: 'callPriority',
    label: 'Call priority',
    type: 'select',
    group: 'Sales',
    options: [{ value: 'true', label: 'Flagged to call today' }],
  },
  {
    // the SPOC Dashboard's "Has data" chips open this list through this filter
    key: 'has',
    label: 'Has',
    type: 'select',
    multi: true,
    group: 'Data quality',
    options: [
      { value: 'email', label: 'Has email' },
      { value: 'phone', label: 'Has mobile' },
      { value: 'linkedin', label: 'Has LinkedIn' },
      { value: 'designation', label: 'Has designation' },
    ],
    hint: 'Pick several to find people who have all of them.',
  },
  {
    key: 'duplicateEmail',
    label: 'Duplicate email',
    type: 'select',
    group: 'Data quality',
    options: [{ value: 'true', label: 'Shares an address with someone' }],
  },
  {
    // and the "Missing data" chips through this one
    key: 'missing',
    label: 'Missing',
    type: 'select',
    multi: true,
    group: 'Data quality',
    options: [
      { value: 'email', label: 'No email' },
      { value: 'phone', label: 'No mobile' },
      { value: 'linkedin', label: 'No LinkedIn' },
      { value: 'designation', label: 'No designation' },
      { value: 'any', label: 'Missing anything' },
    ],
    hint: 'Pick several to find people missing all of them; "Missing anything" finds any one gap.',
  },
  { key: 'handlerId', label: 'Handler', type: 'user', multi: true },
  {
    key: 'businessUnitId',
    label: 'Business unit',
    type: 'master',
    multi: true,
    kind: 'business-units',
  },
  {
    key: 'serviceLineId',
    label: 'Service line',
    type: 'master',
    multi: true,
    kind: 'service-lines',
  },
  {
    key: 'salesStatusId',
    label: 'Sales status',
    type: 'lookup',
    multi: true,
    lookupType: 'SALES_STATUS',
  },
  {
    key: 'emailStatus',
    label: 'Email status',
    type: 'select',
    multi: true,
    options: Object.entries(EMAIL_STATUS).map(([value, v]) => ({ value, label: v.label })),
  },
  {
    key: 'validationBand',
    label: 'Quality band',
    type: 'select',
    multi: true,
    options: (['READY', 'REVIEW', 'NOT_USABLE'] as const).map(value => ({
      value,
      label: BAND[value].label,
    })),
  },
  {
    key: 'approvalStatus',
    label: 'Approval',
    type: 'select',
    multi: true,
    options: (['PENDING', 'APPROVED', 'REJECTED'] as const).map(value => ({
      value,
      label: APPROVAL[value].label,
    })),
  },
  {
    key: 'isActive',
    label: 'Status',
    type: 'boolean',
    trueLabel: 'Active',
    falseLabel: 'Inactive',
  },
  // ── sales marks
  {
    key: 'keyAccount',
    label: 'Key account',
    type: 'select',
    options: [
      { value: 'me', label: 'My key accounts' },
      { value: 'any', label: 'Anyone’s key account' },
      { value: 'none', label: 'Not a key account' },
    ],
  },
  {
    key: 'dataFlag',
    label: 'Data flag',
    type: 'select',
    multi: true,
    options: [
      { value: 'NONE', label: 'Not flagged' },
      ...(Object.keys(DATA_FLAG) as SpocDataFlag[]).map(value => ({
        value,
        label: DATA_FLAG[value].label,
      })),
    ],
    hint: '“Both wrong” SPOCs are hidden unless you pick it here.',
  },
  { key: 'projectId', label: 'Project', type: 'lookup', multi: true, lookupType: 'PROJECT' },
  { key: 'erp', label: 'ERP', type: 'text', placeholder: 'SAP, Oracle…' },
  // ── where: the SPOC's own address, then the client's main office (CASPA f_state … f_c_country).
  // The lists are the values on file, with SPOC counts under the other filters picked.
  ...(
    [
      ['state', 'SPOC state', 'Where the person sits, as written on the SPOC.'],
      ['district', 'SPOC district', undefined],
      ['city', 'SPOC city', 'Many SPOCs have no city on file; state is the fuller filter.'],
      ['cCountry', 'Client country', 'The country of the client’s main office.'],
      ['cState', 'Client state', 'The state of the client’s main office.'],
      ['cDistrict', 'Client district', undefined],
    ] as const
  ).map(
    ([key, label, hint]): FilterDef => ({
      key,
      label,
      hint,
      type: 'facet',
      multi: true,
      group: 'Location',
      load: params => spocsApi.facet({ ...params, key }),
    })
  ),
  {
    key: 'pincode',
    label: 'SPOC pincode',
    type: 'text',
    group: 'Location',
    placeholder: '560100, 560001',
  },
  {
    key: 'cPincode',
    label: 'Client pincode',
    type: 'text',
    group: 'Location',
    placeholder: '560100, 560001',
  },
];

/** filters about the client's own address: meaningless on one client's page */
export const CLIENT_ADDRESS_FILTERS = ['cCountry', 'cState', 'cDistrict', 'cPincode'];

export const spocFilterKeys = spocFilters.map(f => f.key);

/** Masked contact (no spocs.view_contact) shows a lock instead of an empty cell. */
function Contact({
  value,
  icon: Icon,
  href,
}: {
  value: string | null;
  icon: typeof Mail;
  href?: string;
}) {
  if (!value)
    return (
      <span
        className="inline-flex items-center gap-1 text-muted-foreground"
        title="Hidden or not set"
      >
        <Lock className="size-3 opacity-50" />
      </span>
    );
  return (
    <a
      href={href}
      className="inline-flex max-w-56 items-center gap-1.5 truncate hover:text-primary"
    >
      <Icon className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="truncate">{value}</span>
    </a>
  );
}

export const spocColumns = ({
  showClient = true,
  actions,
  canEdit = false,
  projectLabels = ids => ids,
}: {
  showClient?: boolean;
  actions?: (s: Spoc) => React.ReactNode;
  /** spocs.update — inline star, data flag and projects */
  canEdit?: boolean;
  /** PROJECT ids → labels (exports) */
  projectLabels?: (ids: string[]) => string[];
} = {}): DataColumn<Spoc>[] => [
  {
    id: 'name',
    accessorFn: s => fullName(s),
    header: 'SPOC',
    meta: { label: 'SPOC', sortKey: 'firstName', locked: true },
    cell: ({ row }) => {
      const s = row.original;
      return (
        <div className="flex min-w-[200px] items-center gap-2">
          <UserAvatar person={s} />
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="flex shrink-0 items-center gap-1.5">
              <Link href={`/spocs/${s.id}`} className="truncate font-medium hover:text-primary">
                {fullName(s)}
              </Link>
              {s.isPrimary && (
                <Star
                  className="size-3 shrink-0 fill-warning text-warning"
                  aria-label="Primary SPOC"
                />
              )}
              {s.linkedinUrl && (
                <a
                  href={s.linkedinUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="LinkedIn"
                  className="text-muted-foreground hover:text-[#0a66c2]"
                >
                  <Linkedin className="size-3" />
                </a>
              )}
            </span>
            <span className="truncate text-xs text-muted-foreground">{s.designation ?? ''}</span>
          </div>
        </div>
      );
    },
  },
  {
    id: 'keyAccount',
    accessorFn: s => (s.keyAccountUser ? fullName(s.keyAccountUser) : ''),
    header: 'Key account',
    meta: { label: 'Key account', width: 90 },
    cell: ({ row }) => <SpocKeyStar spoc={row.original} canEdit={canEdit} />,
  },
  {
    // CASPA's MQL / SQL mark + Call Priority — click to set when you can edit
    id: 'lead',
    accessorFn: s => (s.leadStage === 'NONE' ? (s.callPriority ? 'Call' : '') : s.leadStage),
    header: 'Lead',
    meta: { label: 'Lead (MQL / SQL)', width: 110 },
    cell: ({ row }) => {
      const spoc = row.original;
      if (!canEdit)
        return spoc.leadStage === 'NONE' && !spoc.callPriority ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <LeadBadge stage={spoc.leadStage} callPriority={spoc.callPriority} />
        );
      return (
        <LeadMarkMenu spocId={spoc.id} stage={spoc.leadStage} callPriority={spoc.callPriority}>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded px-0.5 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {spoc.leadStage === 'NONE' && !spoc.callPriority ? (
              <span className="rounded-full border border-dashed border-info/50 px-2 py-0.5 text-[11px] font-medium text-info">
                + MQL
              </span>
            ) : (
              <LeadBadge stage={spoc.leadStage} callPriority={spoc.callPriority} />
            )}
          </button>
        </LeadMarkMenu>
      );
    },
  },
  {
    // CASPA's "WhatsApp Msgs" — count of campaign messages, click to see the log
    id: 'messages',
    accessorFn: s => s._count?.campaignRecipients ?? 0,
    header: 'Msgs',
    meta: { label: 'Campaign messages', width: 70, defaultHidden: true },
    cell: ({ row }) => (
      <MessageLogCell
        spocId={row.original.id}
        spocName={fullName(row.original)}
        count={row.original._count?.campaignRecipients ?? 0}
      />
    ),
  },
  ...(showClient
    ? [
        {
          id: 'client',
          accessorFn: (s: Spoc) => s.client.name,
          header: 'Client',
          meta: { label: 'Client' },
          cell: ({ row }) => (
            <Link
              href={`/clients/${row.original.client.id}`}
              className="block max-w-48 truncate hover:text-primary"
            >
              {row.original.client.name}
            </Link>
          ),
        } satisfies DataColumn<Spoc>,
      ]
    : []),
  {
    id: 'email',
    accessorKey: 'email',
    header: 'Email',
    meta: { label: 'Email' },
    cell: ({ row }) => (
      <Contact
        value={row.original.email}
        icon={Mail}
        href={row.original.email ? `mailto:${row.original.email}` : undefined}
      />
    ),
  },
  {
    id: 'phone',
    accessorKey: 'phone',
    header: 'Phone',
    meta: { label: 'Phone', defaultHidden: true },
    cell: ({ row }) => (
      <Contact
        value={row.original.phone}
        icon={Phone}
        href={row.original.phone ? `tel:${row.original.phone}` : undefined}
      />
    ),
  },
  {
    id: 'emailStatus',
    accessorKey: 'emailStatus',
    header: 'Email status',
    meta: { label: 'Email status', exportValue: s => EMAIL_STATUS[s.emailStatus].label },
    cell: ({ row }) => <EmailStatusBadge status={row.original.emailStatus} />,
  },
  {
    id: 'band',
    accessorFn: s => s.validationScore ?? '',
    header: 'Quality',
    meta: {
      label: 'Quality',
      sortKey: 'validationScore',
      exportValue: s =>
        `${BAND[s.validationBand ?? 'UNSCORED'].label}${s.validationScore !== null ? ` (${s.validationScore})` : ''}`,
    },
    cell: ({ row }) => (
      <BandBadge band={row.original.validationBand} score={row.original.validationScore} />
    ),
  },
  {
    id: 'approval',
    accessorFn: s => APPROVAL[s.approvalStatus]?.label ?? '',
    header: 'Approval',
    meta: { label: 'Approval' },
    cell: ({ row }) => (
      <span
        className="inline-flex items-center gap-1.5"
        title={row.original.reviewReason ?? undefined}
      >
        <ApprovalBadge status={row.original.approvalStatus} />
        {row.original.reviewFlag && (
          <span className="size-1.5 rounded-full bg-warning" aria-label="Flagged for review" />
        )}
      </span>
    ),
  },
  {
    id: 'salesStatus',
    accessorFn: s => s.salesStatus?.label ?? '',
    header: 'Sales status',
    meta: { label: 'Sales status' },
    cell: ({ row }) => <LookupBadge lookup={row.original.salesStatus} />,
  },
  {
    id: 'dataFlag',
    accessorFn: s => (s.dataFlag ? DATA_FLAG[s.dataFlag].label : ''),
    header: 'Data flag',
    meta: { label: 'Data flag' },
    cell: ({ row }) => <DataFlagPills spoc={row.original} canEdit={canEdit} />,
  },
  {
    id: 'projects',
    accessorFn: s => projectLabels(s.projectIds ?? []).join(', '),
    header: 'Projects',
    meta: { label: 'Projects' },
    cell: ({ row }) => (
      <ProjectTags
        ids={row.original.projectIds ?? []}
        canEdit={canEdit}
        setBy={
          row.original.projectSetBy
            ? `${fullName(row.original.projectSetBy)} · ${fmtDate(row.original.projectSetAt)}`
            : undefined
        }
        onSave={projectIds => spocsApi.update(row.original.id, { projectIds })}
      />
    ),
  },
  {
    id: 'erp',
    accessorKey: 'erp',
    header: 'ERP',
    meta: { label: 'ERP' },
    cell: ({ row }) => row.original.erp ?? <span className="text-muted-foreground/50">—</span>,
  },
  {
    id: 'handler',
    accessorFn: s => fullName(s.handler),
    header: 'Handler',
    meta: { label: 'Handler' },
    cell: ({ row }) => <PersonCell person={row.original.handler} />,
  },
  {
    id: 'bu',
    accessorFn: s => `${s.businessUnit.name} / ${s.serviceLine.name}`,
    header: 'BU · Service line',
    meta: { label: 'BU · Service line' },
    cell: ({ row }) => (
      <span className="block max-w-52 truncate">
        {row.original.businessUnit.name}
        <span className="text-muted-foreground"> · {row.original.serviceLine.name}</span>
      </span>
    ),
  },
  {
    id: 'department',
    accessorKey: 'department',
    header: 'Department',
    meta: { label: 'Department', defaultHidden: true },
  },
  {
    id: 'seniority',
    accessorKey: 'seniority',
    header: 'Seniority',
    meta: { label: 'Seniority', defaultHidden: true },
  },
  {
    id: 'location',
    accessorFn: s => placeOf(s.location),
    header: 'Location',
    meta: { label: 'Location', defaultHidden: true },
    cell: ({ row }) => placeOf(row.original.location),
  },
  {
    id: 'source',
    accessorFn: s => s.source?.label ?? '',
    header: 'Source',
    meta: { label: 'Source', defaultHidden: true },
  },
  {
    id: 'createdAt',
    accessorFn: s => fmtDate(s.createdAt),
    header: 'Added',
    meta: { label: 'Added', sortKey: 'createdAt' },
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-muted-foreground">
        {fmtDate(row.original.createdAt)}
      </span>
    ),
  },
  {
    id: 'updatedAt',
    accessorFn: s => fmtDate(s.updatedAt),
    header: 'Updated',
    meta: { label: 'Updated', sortKey: 'updatedAt', defaultHidden: true },
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-muted-foreground">
        {fmtRelative(row.original.updatedAt)}
      </span>
    ),
  },
  ...(actions
    ? [
        {
          id: '__actions',
          header: '',
          enableHiding: false,
          meta: { locked: true, label: 'Actions', width: 44 },
          cell: ({ row }) => <div data-no-row-click>{actions(row.original)}</div>,
        } satisfies DataColumn<Spoc>,
      ]
    : []),
];
