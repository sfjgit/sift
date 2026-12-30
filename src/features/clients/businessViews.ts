// File: businessViews.ts
// Path: src/features/clients/businessViews.ts
//
// The clients list arranged for a line of business (rewritten 10 Dec 2026).
//
// There are TWO axes, because the data has two (Client.businessUnitId → BusinessUnit, and
// ClientServiceLine → ServiceLine). The old version flattened them into one list of five
// (ALL · CSR · B2B · B2G · B2I), which put a service line (CSR) and three business units in
// the same menu as if they were the same kind of thing. They are not: a CSR client can sit
// under B2B, B2G or B2I, so "CSR" was never a sixth business unit.
//
//   • BUSINESS UNIT decides what a record IS — a company, a ministry, an institution. It picks
//     the word for one record, the page title, the search box, and which column GROUPS exist
//     (B2I has no CSR or company-money columns, B2G no institution columns …).
//   • SERVICE LINE decides what we SELL them. Most service lines (KaaS, TaaS) only narrow the
//     list. CSR also brings its own columns and reports along, so it is an OVERLAY on top of
//     whatever business unit you are in: B2I + CSR = colleges we do CSR work with, with the
//     CSR columns on.
//
// Both axes are ordinary list filters (businessUnitId / serviceLineId), so they stay in the
// link, show as chips and save with templates. Each combination has its own column layout key
// ("B2I", "B2I:CSR", "ALL"), so "My default" columns are remembered per combination.

import type { ClientListItem } from '@/types/crm';

/** the business units we arrange the list for; ALL = every one of them */
export type BusinessUnitCode = 'ALL' | 'B2B' | 'B2G' | 'B2I';

export interface BusinessViewDef {
  /** layout key — "B2B", "B2B:CSR", "ALL" (used for "My default" columns) */
  key: string;
  bu: BusinessUnitCode;
  /** service-line code when one is picked, else null */
  sl: string | null;
  /** the switch's label, e.g. "B2I · CSR" */
  label: string;
  /** one record — the first column's heading */
  noun: string;
  /** page title */
  title: string;
  search: string;
  /** column groups that belong to this view (see columns.tsx GROUPS) */
  groups: readonly string[];
  /** attachment columns (DOCUMENT_TYPE codes) that belong; undefined = all */
  documents?: readonly string[];
  /** with `documents` undefined: the ones that still don't belong */
  hiddenDocuments?: readonly string[];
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
/** the CSR attachments nobody else files (annual report and "other" belong to everyone) */
const CSR_ONLY_DOCS: readonly string[] = CSR_DOCS.filter(
  d => d !== 'ANNUAL_REPORT' && d !== 'OTHER'
);
const B2I_DOCS = [
  'NIRF_REPORT',
  'IQAC_REPORT',
  'ANNUAL_REPORT',
  'PLACEMENT_REPORT',
  'PUBLIC_DISCLOSURE',
  'MANDATORY_DISCLOSURE',
  'OTHER',
];

// ── axis 1: business unit — what a record is ─────────────────────────────────

interface BusinessUnitDef {
  code: BusinessUnitCode;
  label: string;
  hint: string;
  noun: string;
  title: string;
  search: string;
  groups: readonly string[];
  documents?: readonly string[];
  columns: readonly string[];
}

export const BUSINESS_UNITS: Record<BusinessUnitCode, BusinessUnitDef> = {
  ALL: {
    code: 'ALL',
    label: 'All business units',
    hint: 'Companies, government bodies and institutions together',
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
  B2B: {
    code: 'B2B',
    label: 'B2B',
    hint: 'Business to business · companies',
    noun: 'Company',
    title: 'Companies',
    search: 'Search company or CIN…',
    groups: [...COMMON_GROUPS, 'Company', 'CSR', 'Company financials'],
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

export const BUSINESS_UNIT_ORDER: BusinessUnitCode[] = ['ALL', 'B2B', 'B2G', 'B2I'];

// ── axis 2: service line — what we sell them ─────────────────────────────────
//
// A service line with no entry here narrows the list and puts CSR away (KaaS, TaaS, OEM and
// anything an admin adds later: they appear in the switch straight from the masters, no code
// change) — CSR spend is nothing to a KaaS conversation (user, 25 Dec 2026). CSR brings its
// figures, programmes and reports along, so it adds groups, documents and columns — but only
// where those figures exist: companies. Government bodies and institutions carry the CSR
// service line as a line of work, never CSR spend (0 of 38,893 have any), so there it narrows.

interface ServiceLineOverlay {
  /** extra column groups this service line puts on the table */
  groups?: readonly string[];
  /** extra attachment columns (DOCUMENT_TYPE codes) */
  documents?: readonly string[];
  /** columns added to the standard set, straight after `after` */
  columns?: readonly string[];
  after?: string;
  /** column groups this service line takes away (folded under "From other views") */
  drop?: readonly string[];
  /** the business units it adds anything to; elsewhere it only narrows */
  addsIn?: readonly BusinessUnitCode[];
}

/** every service line without an entry of its own: KaaS, TaaS, OEM … */
const OTHER_LINE: ServiceLineOverlay = { drop: ['CSR'] };

export const SERVICE_LINE_OVERLAYS: Record<string, ServiceLineOverlay> = {
  CSR: {
    addsIn: ['ALL', 'B2B'],
    groups: ['CSR', 'Company financials'],
    documents: CSR_DOCS,
    after: 'keyAccount',
    columns: [
      'csrFy',
      'csrSpent',
      'csrObligation',
      'csrBudget',
      'csrUnspent',
      'programs',
      'projects',
      'doc_BRSR',
      'doc_CSR_REPORT',
      'doc_IMPACT_REPORT',
      'doc_ANNUAL_REPORT',
      'doc_CSR_ACTION_PLAN',
      'paidUpCapital',
      'authorisedCapital',
    ],
  },
};

/** insert `extra` straight after `after`, keeping every column unique and in order */
function merge(base: readonly string[], extra: readonly string[], after?: string): string[] {
  const fresh = extra.filter(c => !base.includes(c));
  if (!fresh.length) return [...base];
  const at = after ? base.indexOf(after) : -1;
  if (at < 0) return [...base, ...fresh];
  return [...base.slice(0, at + 1), ...fresh, ...base.slice(at + 1)];
}

const uniq = (xs: readonly string[]) => Array.from(new Set(xs));

/**
 * The view for one business unit + service line. `slLabel` is the service line's own name from
 * the masters, so a line an admin adds tomorrow reads properly without a code change.
 */
export function resolveView(
  bu: BusinessUnitCode,
  sl: { code: string; name: string } | null
): BusinessViewDef {
  const base = BUSINESS_UNITS[bu];
  const own = sl ? (SERVICE_LINE_OVERLAYS[sl.code] ?? OTHER_LINE) : undefined;
  // what it removes always applies; what it adds only where that data exists
  const overlay = own && (!own.addsIn || own.addsIn.includes(bu)) ? own : undefined;
  const drop = new Set(own?.drop ?? []);
  const noCsrDocs = (ds: readonly string[]) =>
    drop.has('CSR') ? ds.filter(d => !CSR_ONLY_DOCS.includes(d)) : [...ds];
  const slName = sl ? (sl.code === 'CSR' ? 'CSR' : sl.name) : null;
  return {
    key: sl ? `${bu}:${sl.code}` : bu,
    bu,
    sl: sl?.code ?? null,
    label: slName ? `${base.label} · ${slName}` : base.label,
    noun: base.noun,
    title: slName ? `${base.title} · ${slName}` : base.title,
    search: base.search,
    groups: (overlay?.groups ? uniq([...base.groups, ...overlay.groups]) : base.groups).filter(
      g => !drop.has(g)
    ),
    // a business unit with no list of its own already shows every document type, so there is
    // nothing for a service line to add to it
    documents: !base.documents
      ? undefined
      : noCsrDocs(
          overlay?.documents ? uniq([...base.documents, ...overlay.documents]) : base.documents
        ),
    // "All business units" lists every document type; a non-CSR line still puts CSR's away
    ...(!base.documents && drop.has('CSR') && { hiddenDocuments: CSR_ONLY_DOCS }),
    columns: overlay?.columns ? merge(base.columns, overlay.columns, overlay.after) : base.columns,
  };
}

/** which business unit + service line the list filters describe */
export function currentBusinessView(
  filters: Record<string, string | undefined>,
  masters: {
    bus: { id: string; code: string | null }[];
    sls: { id: string; code: string | null }[];
  }
): { bu: BusinessUnitCode; slId: string | null } {
  const buCode = masters.bus.find(b => b.id === filters.businessUnitId)?.code;
  const bu =
    buCode && (BUSINESS_UNIT_ORDER as string[]).includes(buCode)
      ? (buCode as BusinessUnitCode)
      : 'ALL';
  const slId = masters.sls.find(s => s.id === filters.serviceLineId)?.id ?? null;
  return { bu, slId };
}

/**
 * The layout key this combination used before the two axes were split (10 Dec 2026), so a
 * user's saved "My default" columns survive the change. "ALL:CSR" was "CSR"; the rest match.
 */
export function legacyLayoutKey(key: string): string | null {
  return key === 'ALL:CSR' ? 'CSR' : null;
}

/** what one record is, from the add-on flags — for the "All business units" view's tag */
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
