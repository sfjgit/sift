// File: businessViews.ts
// Path: src/features/clients/businessViews.ts
//
// The clients list arranged per line of business (25 Nov 2026). Each view has:
//   • its own word for a client (heading of the first column, its band, the page title, the search box)
//     — an institution is not "a client", a ministry is not "a company";
//   • the column GROUPS that belong to it — the others are not on the table nor in the column bar
//     (B2I has no CSR or company-money columns, B2G no institution columns …);
//   • its STANDARD columns (ours — "Standard" in the column bar); each user may save their own
//     "My default" per view on top.
// The view itself is just the list filter (business unit / CSR service line), so it stays in the link
// and in saved templates.

import type { ClientListItem } from '@/types/crm';

export type BusinessViewCode = 'ALL' | 'CSR' | 'B2B' | 'B2G' | 'B2I';

export interface BusinessViewDef {
  code: BusinessViewCode;
  /** the switch's label */
  label: string;
  hint: string;
  /** one record — the first column's heading */
  noun: string;
  /** page title */
  title: string;
  search: string;
  /** column groups that belong to this view (see columns.tsx GROUPS) */
  groups: readonly string[];
  /** attachment columns (DOCUMENT_TYPE codes) that belong; undefined = all */
  documents?: readonly string[];
  /** the standard columns, in order */
  columns: readonly string[];
}

const COMMON_GROUPS = [
  'Client',
  'Demographics',
  'Attachments',
  'Pipeline & engagement',
  'Technology',
  'Record',
];
const CSR_DOCS = [
  'BRSR',
  'CSR_REPORT',
  'IMPACT_REPORT',
  'IMPACT_ASSESSMENT',
  'ANNUAL_REPORT',
  'CSR_ACTION_PLAN',
  'ACTION_PLAN',
  'CSR_POLICY',
  'PROGRAMS_EXCEL',
  'OTHER',
];
const B2I_DOCS = [
  'NIRF_REPORT',
  'IQAC_REPORT',
  'ANNUAL_REPORT',
  'PLACEMENT_REPORT',
  'PUBLIC_DISCLOSURE',
  'MANDATORY_DISCLOSURE',
  'OTHER',
];

export const BUSINESS_VIEWS: Record<BusinessViewCode, BusinessViewDef> = {
  ALL: {
    code: 'ALL',
    label: 'All clients',
    hint: 'Every line of business',
    noun: 'Client',
    title: 'Clients',
    search: 'Search name or CIN…',
    groups: [...COMMON_GROUPS, 'Company', 'CSR', 'Company financials', 'Government', 'Institution'],
    columns: [
      'name',
      'keyAccount',
      'entityType',
      'businessUnit',
      'serviceLines',
      'category',
      'industry',
      'website',
      'linkedin',
      'city',
      'state',
      'spocs',
      'assignees',
    ],
  },
  CSR: {
    code: 'CSR',
    label: 'CSR',
    hint: 'Clients with CSR SPOCs · CSR figures & reports',
    noun: 'Company',
    title: 'CSR clients',
    search: 'Search company or CIN…',
    groups: [...COMMON_GROUPS, 'Company', 'CSR', 'Company financials'],
    documents: CSR_DOCS,
    columns: [
      'name',
      'keyAccount',
      'category',
      'csrFy',
      'csrSpent',
      'projects',
      'industry',
      'website',
      'linkedin',
      'pincode',
      'address',
      'branches',
      'doc_BRSR',
      'doc_CSR_REPORT',
      'doc_IMPACT_REPORT',
      'doc_ANNUAL_REPORT',
      'doc_CSR_ACTION_PLAN',
      'programs',
      'paidUpCapital',
      'authorisedCapital',
    ],
  },
  B2B: {
    code: 'B2B',
    label: 'B2B',
    hint: 'Business to business · companies',
    noun: 'Company',
    title: 'Companies',
    search: 'Search company or CIN…',
    groups: [...COMMON_GROUPS, 'Company', 'Company financials'],
    documents: CSR_DOCS,
    columns: [
      'name',
      'keyAccount',
      'groupName',
      'category',
      'industry',
      'cin',
      'ownership',
      'serviceLines',
      'employeeSize',
      'city',
      'state',
      'website',
      'linkedin',
      'spocs',
      'assignees',
      'revenue',
      'paidUpCapital',
    ],
  },
  B2G: {
    code: 'B2G',
    label: 'B2G',
    hint: 'Business to government · ministries, PSUs, missions',
    noun: 'Government body',
    title: 'Government bodies',
    search: 'Search body or ministry…',
    groups: [...COMMON_GROUPS, 'Government'],
    documents: ['ANNUAL_REPORT', 'OTHER'],
    columns: [
      'name',
      'keyAccount',
      'govt_level',
      'govt_type',
      'govt_ministry',
      'govt_department',
      'govt_skillBody',
      'govt_sector',
      'govt_tenderPortal',
      'govt_priority',
      'officeEmail',
      'officePhone',
      'state',
      'city',
      'serviceLines',
      'spocs',
      'assignees',
      'website',
    ],
  },
  B2I: {
    code: 'B2I',
    label: 'B2I',
    hint: 'Business to institutions · universities, colleges',
    noun: 'Institution',
    title: 'Universities & colleges',
    search: 'Search university or college…',
    groups: [...COMMON_GROUPS, 'Institution'],
    documents: B2I_DOCS,
    columns: [
      'name',
      'keyAccount',
      'inst_type',
      'inst_naac',
      'inst_ugc',
      'inst_accreditations',
      'inst_university',
      'inst_year',
      'officeEmail',
      'officePhone',
      'city',
      'state',
      'website',
      'linkedin',
      'spocs',
      'assignees',
      'doc_NIRF_REPORT',
      'doc_IQAC_REPORT',
      'doc_ANNUAL_REPORT',
      'doc_PLACEMENT_REPORT',
    ],
  },
};

export const BUSINESS_VIEW_ORDER: BusinessViewCode[] = ['ALL', 'CSR', 'B2B', 'B2G', 'B2I'];

/** the view the list filters describe: business unit → B2B / B2G / B2I, CSR service line → CSR, else All */
export function currentBusinessView(
  filters: Record<string, string | undefined>,
  ids: { csrLineId?: string; buIds: Partial<Record<'B2B' | 'B2G' | 'B2I', string>> }
): BusinessViewCode {
  if (filters.businessUnitId && !filters.serviceLineId) {
    const hit = (['B2B', 'B2G', 'B2I'] as const).find(c => ids.buIds[c] === filters.businessUnitId);
    if (hit) return hit;
  }
  if (ids.csrLineId && filters.serviceLineId === ids.csrLineId && !filters.businessUnitId)
    return 'CSR';
  return 'ALL';
}

/** what one record is, from the add-on flags — for the "All clients" view's tag */
export function clientKind(
  c: Pick<
    ClientListItem,
    'isInstitution' | 'isGovt' | 'hasCompany' | 'entityType' | 'institution' | 'govt'
  >
): string {
  if (c.isInstitution || c.entityType === 'INSTITUTION') {
    const t = c.institution?.instituteType?.label;
    return t === 'College' ? 'College' : t?.startsWith('Institute') ? 'Institute' : 'University';
  }
  if (c.isGovt || c.entityType === 'GOVERNMENT') return c.govt?.orgType?.label ?? 'Government body';
  return 'Company';
}

// ── filters: the same topics as the column groups ────────────────────────────
const FILTER_TOPIC: [string, (key: string) => boolean][] = [
  ['Institution', k => ['instituteTypeId', 'naacGrade'].includes(k)],
  ['Government', k => k.startsWith('govt')],
  [
    'CSR',
    k =>
      k.startsWith('csr') ||
      k.startsWith('program') ||
      [
        'csrEligible',
        'csrRoleId',
        'csrFy',
        'csrObligationMinCr',
        'csrObligationMaxCr',
        'csrFundMinCr',
        'csrFundMaxCr',
        'csrUnspentMinCr',
        'csrUnspentMaxCr',
      ].includes(k),
  ],
  [
    'Company financials',
    k => /^(revenue|netProfit|netWorth|paidUpCapital|authorisedCapital)M(in|ax)Cr$/.test(k),
  ],
  [
    'Company',
    k =>
      [
        'industryId',
        'categoryId',
        'employeeSizeId',
        'groupName',
        'ownership',
        'cin',
        'employeeMin',
        'employeeMax',
      ].includes(k),
  ],
];

/** the topic a list filter belongs to — 'Client' = every view has it */
export const filterTopicOf = (key: string) =>
  FILTER_TOPIC.find(([, test]) => test(key))?.[0] ?? 'Client';
