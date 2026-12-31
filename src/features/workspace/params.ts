// File: params.ts
// Path: src/features/workspace/params.ts
//
// The dashboard slice — one source of truth, shared by the workspace (CommandView) and by any
// real page that wants to show the same thing under the same dashboard filters (e.g. /campaigns).
// WS_DEFAULTS is the URL contract; spocParamsFromState() turns that URL slice into the query
// params every list / pane uses. Keeping both here means a page and a dialog built on the same
// pane always filter identically — change the mapping once, both follow.

/** default roster order */
export const DEFAULT_SORT = { by: 'createdAt', dir: 'desc' } as const;

/**
 * The whole slice, as it appears in the address bar. Only values that differ from these are
 * written, so a default screen has a bare URL and a working one reads like
 *   /dashboard?owner=all&missing=email&sortBy=firstName&page=3
 * Module level on purpose: useUrlState reads it once, and a default that moves is a bug.
 */
export const WS_DEFAULTS = {
  owner: '',
  view: '',
  bu: null as string | null,
  sl: null as string | null,
  mark: 'none',
  seg: '',
  missing: [] as string[],
  has: [] as string[],
  anyGap: false,
  dupEmail: false,
  dupMobile: false,
  worked: '',
  wa: '',
  // CASPA's Programs (clients) chips: skilling:has / skilling:no / placement:has / placement:no
  prog: [] as string[],
  state: [] as string[],
  cols: [] as string[],
  // the filter panel's own slice (CASPA's f_* set) — see FilterPanel.tsx
  industryId: [] as string[],
  clientCategoryId: [] as string[],
  employeeSizeId: [] as string[],
  csrFy: [] as string[],
  groupName: '',
  listed: '',
  district: [] as string[],
  city: [] as string[],
  pincode: '',
  designation: '',
  seniority: [] as string[],
  roleCategoryId: [] as string[],
  decisionAuthorityId: [] as string[],
  orgTypeId: [] as string[],
  revenueBandId: [] as string[],
  sourceId: [] as string[],
  salesStatusId: [] as string[],
  erp: '',
  handlerId: [] as string[],
  assignedTo: [] as string[],
  callStatus: [] as string[],
  reached: [] as string[],
  csrCategory: [] as string[],
  cState: [] as string[],
  cDistrict: [] as string[],
  cPincode: [] as string[],
  cCountry: [] as string[],
  region: [] as string[],
  implementingState: [] as string[],
  subCategory: [] as string[],
  yrIn: [] as string[],
  technologyType: [] as string[],
  internshipType: [] as string[],
  sector: [] as string[],
  subSector: [] as string[],
  distance: [] as string[],
  tech: [] as string[],
  desig: [] as string[],
  // CASPA's uploaded client / SPOC id list (a SpocIdList id)
  idset: '',
  // one client only, picked in the CSR Spent list (CASPA "Showing only client X"); its name is for the line on screen
  client: '',
  clientName: '',
  // CASPA's WhatsApp filter + Mail Status chip (E2): fresh | s0…s5
  mailStage: '',
  waSt: '',
  waM: '',
  waDf: '',
  waDt: '',
  // '1' once a developer clears the priority-designation default, so a reload keeps it cleared
  desAll: '',
  modFrom: '',
  modTo: '',
  q: '',
  sortBy: DEFAULT_SORT.by as string,
  sortDir: DEFAULT_SORT.dir as string,
  limit: 50,
  page: 1,
  sel: '',
};

export type WsState = typeof WS_DEFAULTS;

/** the filter-panel fields (CASPA f_*) pulled out of the slice */
const FILTER_KEYS = [
  'industryId', 'clientCategoryId', 'employeeSizeId', 'csrFy', 'groupName', 'listed',
  'state', 'district', 'city', 'pincode', 'designation', 'seniority', 'roleCategoryId',
  'decisionAuthorityId', 'orgTypeId', 'revenueBandId', 'sourceId', 'salesStatusId', 'erp',
  'handlerId', 'assignedTo', 'callStatus', 'modFrom', 'modTo', 'reached', 'csrCategory',
  'cState', 'cDistrict', 'cPincode', 'cCountry', 'region', 'implementingState', 'subCategory',
  'yrIn', 'technologyType', 'internshipType', 'sector', 'subSector', 'distance', 'tech', 'desig',
] as const;

type ParamVal = string | number | boolean | undefined;
type Params = Record<string, ParamVal>;

const csv = (v: unknown): string | undefined =>
  Array.isArray(v) ? (v.length ? v.join(',') : undefined) : (v as string) || undefined;

export type SpocParamsExtra = {
  /** resolved Mine / team / all (the page may just pass u.owner) */
  owner?: string;
  /** the table's own per-column header filters (already CSV) */
  headerFilters?: Params;
  /** search text (CommandView passes its own; defaults to u.q) */
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortDir?: string;
};

/**
 * Turn the URL slice into the query params every SPOC list / campaign pane uses.
 * The one place this mapping lives — CommandView and the real pages both call it.
 */
export function spocParamsFromState(u: WsState, extra: SpocParamsExtra = {}): Params {
  const owner = extra.owner ?? (u.owner || undefined);
  const mark = u.mark;
  const filterPart: Params = {};
  for (const k of FILTER_KEYS) {
    const val = csv((u as Record<string, unknown>)[k]);
    if (val !== undefined) filterPart[k] = val;
  }
  return {
    handledBy: owner === 'all' || owner === undefined ? undefined : owner,
    businessUnitId: u.bu || undefined,
    serviceLineId: u.sl || undefined,
    leadStage:
      mark === 'premql' ? 'PRE_MQL' : mark === 'mql' ? 'MQL' : mark === 'sql' ? 'SQL' : undefined,
    callPriority: mark === 'call' ? 'true' : undefined,
    // chips: `any` is its own mode, so it replaces the specific gaps (API takes CSV)
    missing: u.anyGap ? 'any' : u.missing.length ? u.missing.join(',') : undefined,
    has: u.has.length ? u.has.join(',') : undefined,
    duplicateEmail: u.dupEmail ? 'true' : undefined,
    duplicateMobile: u.dupMobile ? 'true' : undefined,
    worked: u.worked || undefined,
    wa: u.wa || undefined,
    prog: u.prog.length ? u.prog.join(',') : undefined,
    segment: u.seg || undefined,
    idset: u.idset || undefined,
    clientId: u.client || undefined,
    mailStage: u.mailStage || undefined,
    waSt: u.waSt || undefined,
    waM: u.waM || undefined,
    waDf: u.waDf || undefined,
    waDt: u.waDt || undefined,
    ...filterPart,
    // the table's own per-column header filters narrow the slice the same way
    ...(extra.headerFilters ?? {}),
    search: (extra.search ?? u.q) || undefined,
    page: extra.page ?? u.page,
    limit: extra.limit ?? u.limit,
    sortBy: extra.sortBy,
    sortDir: extra.sortDir,
  };
}

/**
 * The same slice for the figures (cards, chips, charts, Category Report): owner, BU, SL and the segment
 * tab go as their own parameters, every other filter rides in `f` as one query string that the API reads
 * with the SPOC list's rules (the list's `state` is the SPOC's; the figures' own `state` is the client's).
 */
export function coverageParams(spocParams: Params, owner: string): Params {
  const f = new URLSearchParams();
  for (const [k, v] of Object.entries(spocParams)) {
    if (NOT_IN_F.has(k) || v === undefined || v === null || v === '') continue;
    f.append(k, String(v));
  }
  return {
    f: f.toString() || undefined,
    owner,
    businessUnitId: spocParams.businessUnitId,
    serviceLineId: spocParams.serviceLineId,
    segment: spocParams.segment,
  };
}
const NOT_IN_F = new Set([
  'handledBy', 'businessUnitId', 'serviceLineId', 'segment', 'page', 'limit', 'sortBy', 'sortDir',
]);
