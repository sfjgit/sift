// File: endpoints.ts
// Path: src/lib/api/endpoints.ts
//
// Every crm-core-service call in one place. Plain CRUD collections use
// createResource; anything bespoke is a small typed function next to it.

import type {
  AssignedClient,
  AssignedFigures,
  AssignedKind,
  AssignedPage,
  AssignedPick,
  AssignedReport,
  AssignedSpoc,
} from '@/types/assignedReport';
import { api, ApiError, http, toApiError } from './client';
import type { Facet } from '@/components/data-table/types';
import type { SchemaMap } from '@/features/schema/types';
import type {
  AiCanvasResult,
  AiCanvasSpec,
  AiCommandResult,
  AiCommandTemplate,
  AiMe,
  AiMode,
  AiQuotaPolicy,
  AiReportTemplate,
  AiSettings,
  AiUsage,
  AiUsageFilters,
  AiUsageMode,
  AiQuotaPeriod,
  AiThread,
  AiThreadListItem,
  AiThreadRef,
  AiThreadReply,
  AiTurn,
  AiCanvasView,
} from '@/types/ai';
import type {
  AssignmentClientRow,
  AssignmentHistoryRow,
  AssignmentSpocRow,
  Coverage,
  CoverageBar,
  CoverageTrends,
  CoverageField,
  CoverageGroupBy,
  CoverageReport,
  CoverageReportClients,
  CoverageReportSpocs,
  SpocSummary,
  KeyAccountClient,
  KeyAccountSpoc,
  KeyAccountAnalytics,
  KeyAccountStats,
  MeetingFile,
  MeetingFileKind,
  MeetingInput,
  MeetingListItem,
  MeetingResponse,
  MeetingStats,
} from '@/types/meetings';
import { createResource } from './resource';
import type { ListParams } from '@/types/api';
import type {
  BulkResult,
  ClientActivity,
  ClientCorporateFinancial,
  ClientDetail,
  ClientDocument,
  ClientCsrFinancial,
  ClientCsrProgram,
  CsrAgency,
  CsrProgramInput,
  NoteSection,
  CorporateFinancialInput,
  CsrFinancialInput,
  ClientInput,
  ClientListItem,
  ClientLocation,
  ClientNote,
  ClientStatus,
  ClientTechnology,
  LocationInput,
  EngineHealth,
  IntegrationService,
  IntegrationStep,
  OutreachPack,
  OutreachPackDetail,
  OutreachStatus,
  PipelineStep,
  Spoc,
  SpocDetail,
  SpocApprovalStatus,
  SpocDataFlag,
  SpocStats,
  ClientStats,
  WorkTask,
  WorkTaskInput,
  WorkTaskKind,
  WorkTaskStatus,
  InteractionChannel,
  SpocInput,
  StartedRun,
  StartRunInput,
  StepOverview,
  ClientAssignment,
  RunQuota,
  RunQuotaInput,
  RunSlot,
  StepRun,
  StepRunDetail,
} from '@/types/crm';
import type {
  ConsolidationInput,
  MyWeek,
  TeamWeek,
  WeeklyPeriod,
  WeeklyReview,
  WeeklyReviewInput,
} from '@/types/weeklyReview';
import type {
  DeliveryInput,
  DeliveryReport,
  DeliveryRecord,
  DeliveryReportParams,
} from '@/types/deliveryTracking';
import type { SpocReleaseRequest } from '@/types/spocRelease';
import type {
  CampaignDetail,
  CampaignInput,
  CampaignListItem,
  SpocMessage,
  CampaignTemplate,
} from '@/types/campaigns';
import type {
  FilterOption,
  LeadStage,
  SpocFilterOptions,
  SpocIdListInfo,
  SpocRowExtras,
} from '@/types/crm';
import type {
  AppNotification,
  AuthLog,
  Faq,
  Lookup,
  LookupType,
  MasterRow,
  NotificationSeverity,
  Role,
  RoleDetail,
  RoleGrant,
  SavedView,
  ScopeOption,
  SearchResults,
  SessionUser,
  SystemAlert,
  UserDetail,
  UserInput,
  UserListItem,
  UserOption,
} from '@/types/org';
import type { Breakdown, Overview, Trend } from '@/types/reports';
import type { ClientMapData } from '@/features/map/types';
import type { ExportDetails, ExportPart } from '@/features/clients/exportSheets';
import type {
  TypedCheck,
  WebsiteCheck,
  WebsiteHistoryRow,
  WebsiteSuggestion,
} from '@/features/website/types';

// ── auth ─────────────────────────────────────────────────────────────────────

export const authApi = {
  login: (email: string, password: string) =>
    api.post<SessionUser>('/auth/login', { email, password }),
  me: () => api.get<SessionUser>('/auth/me'),
  logout: () => api.post<void>('/auth/logout'),
  forgotPassword: (email: string) => api.post<void>('/auth/forgot-password', { email }),
  resetPassword: (token: string, password: string) =>
    api.post<void>('/auth/reset-password', { token, password }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post<void>('/auth/change-password', { currentPassword, newPassword }),
  impersonate: (userId: string) => api.post<void>(`/admin/users/${userId}/impersonate`),
  stopImpersonation: () => api.post<void>('/admin/impersonation/stop'),
};

// ── clients ──────────────────────────────────────────────────────────────────

export const clientsApi = {
  ...createResource<ClientListItem, ClientDetail, ClientInput, Partial<ClientInput>>(
    'clients',
    '/clients'
  ),
  setStatus: (id: string, status: ClientStatus) =>
    api.patch<ClientListItem>(`/clients/${id}/status`, { status }),
  bulkStatus: (clientIds: string[], status: ClientStatus) =>
    api.patch<BulkResult>('/clients/bulk-status', { clientIds, status }),
  assignments: (id: string) => api.get<ClientAssignment[]>(`/clients/${id}/assignments`),
  /** counts for the Stats panel — same filters as the list */
  stats: (params?: ListParams) => api.get<ClientStats>('/clients/stats', params),
  /** one column's values + client counts (column-header filters); same filters as the list */
  facets: (field: string, params?: ListParams) =>
    api.get<Facet[]>('/clients/facets', { ...params, field }),
  toggleKeyAccount: (id: string) =>
    api.post<{ starred: boolean; keyAccounts: ClientListItem['keyAccounts'] }>(
      `/clients/${id}/key-account`
    ),
  setAssignments: (id: string, userIds: string[], note?: string) =>
    api.put<{ added: number; removed: number }>(`/clients/${id}/assignments`, { userIds, note }),
  /** a B2B client's KaaS / TaaS salespeople (CASPA assign_kaas / assign_taas) */
  lineSales: (id: string) =>
    api.get<Record<'KAAS' | 'TAAS', import('@/types/api').Person[]>>(`/clients/${id}/line-sales`),
  saveLineSales: (body: {
    clientIds: string[];
    line: 'KAAS' | 'TAAS';
    userIds: string[];
    mode: 'add' | 'remove' | 'replace';
    note?: string;
  }) =>
    api.post<{
      clients: number;
      added: number;
      removed: number;
      notB2b: number;
      notFound: number;
    }>('/clients/line-sales', body),
  /** CASPA client_programs: Skilling Programs + Placement Execution of one client */
  programmes: (id: string) =>
    api.get<import('@/types/programmes').ClientProgrammes>(`/clients/${id}/programmes`),
  /** CASPA program_clients: CSR-list clients with / without a programme */
  programmeClients: (params: ListParams) =>
    api.get<import('@/types/programmes').ProgrammeClients>('/clients/programmes', params),
  exportProgrammeClients: async (params: ListParams) => {
    const res = await blobRequest(() =>
      http.get('/clients/programmes', {
        params: { ...params, export: '1' },
        responseType: 'blob',
        timeout: 300_000,
      })
    );
    saveBlob(
      res.data as Blob,
      `${params.key}-programmes.csv`,
      res.headers['content-disposition'] as string | undefined
    );
  },
  bulkAssign: (
    clientIds: string[],
    userIds: string[],
    mode: 'add' | 'remove' | 'replace',
    note?: string
  ) =>
    api.post<{ clients: number; added: number; removed: number; notFound: number }>(
      '/clients/assign',
      {
        clientIds,
        userIds,
        mode,
        note,
      }
    ),
  activities: (id: string, params?: ListParams) =>
    api.page<ClientActivity>(`/clients/${id}/activities`, params),
  addNote: (id: string, content: string, spocId?: string | null, section?: NoteSection) =>
    api.post<ClientNote>(`/clients/${id}/notes`, {
      content,
      ...(spocId && { spocId }),
      ...(section && { section }),
    }),
  updateNote: (id: string, noteId: string, content: string) =>
    api.patch<ClientNote>(`/clients/${id}/notes/${noteId}`, { content }),
  /** tasks, calls to make and meetings (one list, told apart by kind) */
  tasks: (id: string, params?: { spocId?: string; status?: string }) =>
    api.get<WorkTask[]>(`/clients/${id}/tasks`, params),
  createTask: (id: string, body: WorkTaskInput) => api.post<WorkTask>(`/clients/${id}/tasks`, body),
  updateTask: (
    id: string,
    taskId: string,
    body: Partial<Omit<WorkTaskInput, 'spocId' | 'kind'>> & {
      status?: WorkTaskStatus;
      closeNote?: string | null;
    }
  ) => api.patch<WorkTask>(`/clients/${id}/tasks/${taskId}`, body),
  deleteTask: (id: string, taskId: string) => api.delete(`/clients/${id}/tasks/${taskId}`),
  /** "I emailed / called / WhatsApped them" */
  logInteraction: (
    id: string,
    body: {
      spocId?: string | null;
      channel: InteractionChannel;
      note?: string | null;
      connected?: boolean;
    }
  ) => api.post<{ id: string }>(`/clients/${id}/interactions`, body),
  deleteNote: (id: string, noteId: string) => api.delete(`/clients/${id}/notes/${noteId}`),
  addLocation: (id: string, body: LocationInput) =>
    api.post<ClientLocation>(`/clients/${id}/locations`, body),
  updateLocation: (id: string, locationId: string, body: LocationInput) =>
    api.patch<ClientLocation>(`/clients/${id}/locations/${locationId}`, body),
  /** replace the website (the old one stays in the history); runId = from the website check */
  replaceWebsite: (id: string, body: { website: string; runId?: string; force?: boolean }) =>
    api.post<{ website: string; rerun: string[] }>(`/clients/${id}/website`, body),
  websiteHistory: (id: string) => api.get<WebsiteHistoryRow[]>(`/clients/${id}/website-history`),
  /** an admin checks a typed website before saving it */
  checkWebsite: (id: string, website: string) =>
    api.post<TypedCheck>(`/clients/${id}/website/check`, { website }),
  /** nested data for an export's extra sheets (offices, CSR by FY, reports, SPOCs) */
  exportDetails: (ids: string[], parts: ExportPart[]) =>
    api.post<ExportDetails>('/clients/export-details', { ids, parts }),
  /** offices with coordinates of the clients you can see — the 3D office map */
  map: (clientId?: string) => api.get<ClientMapData>('/clients/map', { clientId }),
  removeLocation: (id: string, locationId: string) =>
    api.delete(`/clients/${id}/locations/${locationId}`),
  saveTechnology: (id: string, categoryId: string, details: string) =>
    api.put<ClientTechnology>(`/clients/${id}/technologies`, { categoryId, details }),
  removeTechnology: (id: string, technologyId: string) =>
    api.delete(`/clients/${id}/technologies/${technologyId}`),
  /** download: the link makes the browser save the file instead of opening it */
  documentUrl: (id: string, documentId: string, download?: boolean) =>
    api.get<{ url: string; expiresIn: number }>(
      `/clients/${id}/documents/${documentId}/url`,
      download ? { download: '1' } : undefined
    ),
  /** replaces the file already held for the same type + FY */
  uploadDocument: (id: string, file: File, typeId: string, fy: string) => {
    const form = new FormData();
    form.append('typeId', typeId);
    form.append('fy', fy);
    form.append('file', file);
    return api.upload<ClientDocument>(`/clients/${id}/documents`, form);
  },
  removeDocument: (id: string, documentId: string) =>
    api.delete(`/clients/${id}/documents/${documentId}`),
  saveCsrFinancial: (id: string, body: CsrFinancialInput) =>
    api.put<ClientCsrFinancial>(`/clients/${id}/financials`, body),
  removeCsrFinancial: (id: string, financialId: string) =>
    api.delete(`/clients/${id}/financials/${financialId}`),
  createCsrProgram: (id: string, body: CsrProgramInput) =>
    api.post<ClientCsrProgram>(`/clients/${id}/csr-programs`, body),
  updateCsrProgram: (id: string, programId: string, body: Partial<CsrProgramInput>) =>
    api.patch<ClientCsrProgram>(`/clients/${id}/csr-programs/${programId}`, body),
  removeCsrProgram: (id: string, programId: string) =>
    api.delete(`/clients/${id}/csr-programs/${programId}`),
  saveCorporateFinancial: (id: string, body: CorporateFinancialInput) =>
    api.put<ClientCorporateFinancial>(`/clients/${id}/corporate-financials`, body),
  removeCorporateFinancial: (id: string, financialId: string) =>
    api.delete(`/clients/${id}/corporate-financials/${financialId}`),
};

// ── spocs ────────────────────────────────────────────────────────────────────

export const spocsApi = {
  ...createResource<Spoc, SpocDetail, SpocInput, Partial<SpocInput>>('spocs', '/spocs'),
  assign: (id: string, assignToId: string, reason?: string) =>
    api.patch<Spoc>(`/spocs/${id}/assign`, { assignToId, reason }),
  bulkAssign: (spocIds: string[], assignToId: string, reason?: string) =>
    api.patch<BulkResult>('/spocs/bulk-assign', { spocIds, assignToId, reason }),
  toggleKeyAccount: (id: string) => api.post<Spoc>(`/spocs/${id}/key-account`),
  /** paint-first: the deferred per-row enrichment (campaign/WhatsApp ticks, Calendly, assigned
   *  sales, comments, open tasks, CASPA ids, programs, campaigns-run) for one visible page of ids */
  rowExtras: (ids: string[]) =>
    api.post<Record<string, SpocRowExtras>>('/spocs/row-extras', { ids }),
  /** clientId → campaigns to the client's SPOCs this person may see */
  clientCampaignCounts: (clientIds: string[]) =>
    api.post<Record<string, number>>('/spocs/client-campaign-counts', { clientIds }),
  /** clientId → CIN, for the roster's CIN Number column */
  clientCins: (clientIds: string[]) =>
    api.post<Record<string, string>>('/spocs/client-cins', { clientIds }),
  /** what goes IN the filter dropdowns — the values the data actually holds */
  filterOptions: () => api.get<SpocFilterOptions>('/spocs/filter-options'),
  /** one dropdown's values under every OTHER filter set (CASPA's faceted filter_options) */
  facet: (params: object) => api.get<FilterOption[]>('/spocs/facet', params),
  /** the segment tabs' sizes under the filters set (the tab itself left out) */
  segments: (params: object) => api.get<SpocFilterOptions['segments']>('/spocs/segments', params),
  /** the B2G tabs this person gets, and how many SPOCs are behind each */
  depTabs: (params: object) =>
    api.get<{
      tabs: ('SPSU' | 'CPSU' | 'Skilling')[];
      counts: Record<'all' | 'SPSU' | 'CPSU' | 'Skilling', number>;
    }>('/spocs/dep-tabs', params),
  /** CASPA's "Client / SPOC IDs" upload filter: save a list, then send ?idset=<id> */
  createIdList: (body: { name: string; clients: string[]; spocs: string[] }) =>
    api.post<SpocIdListInfo & { skipped: number }>('/spocs/id-lists', body),
  idListInfo: (id: string) => api.get<SpocIdListInfo>(`/spocs/id-lists/${id}`),
  /** mark one SPOC's lead stage (MQL / SQL) and/or the call-today flag */
  setLead: (id: string, body: { stage?: LeadStage; callPriority?: boolean }) =>
    api.patch<void>(`/spocs/${id}/lead`, body),
  setLeadBulk: (spocIds: string[], body: { stage?: LeadStage; callPriority?: boolean }) =>
    api.post<{ changed: number }>('/spocs/lead/bulk', { spocIds, ...body }),
  /** every campaign message sent to this SPOC, with its provider events */
  messages: (id: string) => api.get<SpocMessage[]>(`/spocs/${id}/messages`),
  /** CASPA "📥 Export CSV": the whole filtered roster (or ?ids= for the ticked rows), as a download */
  exportCsv: async (params: Record<string, string | number | boolean | undefined>) => {
    const res = await blobRequest(() =>
      http.get('/spocs/export', { params, responseType: 'blob', timeout: 300_000 })
    );
    saveBlob(
      res.data as Blob,
      'spocs.csv',
      res.headers['content-disposition'] as string | undefined
    );
  },
  /** "📥 Export selected": the ticked rows only */
  exportSelected: async (ids: string[]) => {
    const res = await blobRequest(() =>
      http.post('/spocs/export', { ids }, { responseType: 'blob', timeout: 300_000 })
    );
    saveBlob(
      res.data as Blob,
      'spocs-selected.csv',
      res.headers['content-disposition'] as string | undefined
    );
  },
  /** CASPA breakdown cards: SPOCs · Clients · Camp C · Camp S · WA by category / state / CSR category */
  breakdown: (
    by: 'category' | 'state' | 'csrCategory',
    params: Record<string, string | number | boolean | undefined>
  ) =>
    api.get<import('@/types/clientSummary').BreakdownRow[]>('/spocs/breakdown', { ...params, by }),
  /** CASPA "Summary": the filtered SPOC slice grouped by client */
  clientSummary: (params: Record<string, string | number | boolean | undefined>) =>
    api.get<import('@/types/clientSummary').ClientSummary>('/spocs/client-summary', params),
  /** the pop-ups behind a client's counts: its SPOCs inside the dashboard's filters, its campaigns, its WhatsApp */
  clientSummarySpocs: (clientId: string, params: ListParams) =>
    api.get<import('@/types/clientReach').ClientSpocRow[]>('/spocs/client-summary/spocs', {
      ...params,
      clientId,
    }),
  /** reach 'sent' = e-mail and WhatsApp, only what went out (the roster's Client Campaigns count) */
  clientCampaignReport: (clientId: string, reach: 'email' | 'sent' = 'email') =>
    api.get<import('@/types/clientReach').ClientCampaignReport>(
      `/clients/${clientId}/campaign-report`,
      { reach }
    ),
  historyHead: (id: string) =>
    api.get<import('@/types/clientReach').SpocHistoryHead>(`/spocs/${id}/history-head`),
  clientWhatsapp: (clientId: string) =>
    api.get<import('@/types/clientReach').ClientWhatsappRow[]>(`/clients/${clientId}/whatsapp`),
  /** CASPA csrListOverlay: clients behind these SPOCs with their CSR Spent (picked FY, else latest) */
  csrSpent: (params: Record<string, string | number | boolean | undefined>) =>
    api.get<import('@/types/programmes').CsrSpentList>('/spocs/csr-spent', params),
  /** CASPA 📣 Campaign detail (salespeople too, for campaigns that reached their SPOCs) */
  campaignDetail: (campaignId: string, mine = false) =>
    api.get<import('@/types/campaignDetail').CampaignDetail>(`/campaigns/${campaignId}/detail`, {
      mine: mine ? 1 : undefined,
    }),
  /** CASPA SPOC activity pop-up: Comments · Tasks · Sales Status · Emails */
  activity: (id: string) =>
    api.get<import('@/types/spocActivity').SpocActivity>(`/spocs/${id}/activity`),
  /** CASPA 🧭 Assigned Report + the SPOCs behind a number */
  assignedReport: (params: ListParams) => api.get<AssignedReport>('/spocs/assigned-report', params),
  /** the Total under the ticked sales people / categories / developers */
  assignedReportTotal: (params: ListParams, pick: AssignedPick) =>
    http
      .post<{ data: AssignedFigures }>('/spocs/assigned-report/total', pick, { params })
      .then(r => r.data.data),
  assignedReportClients: (params: ListParams, body: AssignedPage) =>
    http
      .post<{
        data: { total: number; rows: AssignedClient[] };
      }>('/spocs/assigned-report/clients', body, { params })
      .then(r => r.data.data),
  assignedReportSpocs: (params: ListParams, body: AssignedPage & { kind: AssignedKind }) =>
    http
      .post<{
        data: { total: number; rows: AssignedSpoc[] };
      }>('/spocs/assigned-report/spocs', body, { params })
      .then(r => r.data.data),
  /** CASPA "📥 Export Summary" */
  exportClientSummary: async (params: Record<string, string | number | boolean | undefined>) => {
    const res = await blobRequest(() =>
      http.get('/spocs/client-summary/export', { params, responseType: 'blob', timeout: 300_000 })
    );
    saveBlob(
      res.data as Blob,
      'client-summary.csv',
      res.headers['content-disposition'] as string | undefined
    );
  },
  /** every email + WhatsApp campaign that reached this client's SPOCs */
  clientCampaigns: (clientId: string) =>
    api.get<import('@/types/campaigns').ClientCampaigns>(`/clients/${clientId}/campaigns`),
  /** counts for the Stats panel — same filters as the list */
  stats: (params?: ListParams) => api.get<SpocStats>('/spocs/stats', params),
  /** set any of these fields on many SPOCs; projects add / remove / replace */
  bulkUpdate: (
    spocIds: string[],
    set: {
      salesStatusId?: string | null;
      dataFlag?: SpocDataFlag | null;
      erp?: string | null;
      projectIds?: string[];
      projectMode?: 'add' | 'remove' | 'replace';
    }
  ) => api.patch<BulkResult>('/spocs/bulk-update', { spocIds, ...set }),
  decide: (spocIds: string[], decision: SpocApprovalStatus, note?: string) =>
    api.post<{ updated: number; unchanged: number; notFound: number }>('/spocs/approval', {
      spocIds,
      decision,
      note,
    }),
};

// ── users / roles / permissions ──────────────────────────────────────────────

export const usersApi = {
  /** the reporting tree with each person's clients / SPOCs / tasks */
  orgTree: (root?: string) =>
    api.get<{ root: import('@/features/org/types').OrgNode; total: number }>('/users/org-tree', {
      root,
    }),
  ...createResource<UserListItem, UserDetail, UserInput, Partial<UserInput>>('users', '/users', {
    updateMethod: 'put',
  }),
  toggle: (id: string) => api.patch<UserListItem>(`/users/${id}/toggle`),
  resetPassword: (id: string, newPassword: string) =>
    api.patch<void>(`/users/${id}/reset-password`, { newPassword }),
  options: (params: {
    search?: string;
    for?: 'assign' | 'client_assign' | 'filter';
    limit?: number;
  }) => api.get<UserOption[]>('/users/options', params),
};

export const rolesApi = {
  ...createResource<
    Role,
    RoleDetail,
    { name: string; description?: string | null; grants?: RoleGrant[] },
    { name?: string; description?: string | null }
  >('roles', '/roles', { updateMethod: 'put' }),
  saveGrants: (roleId: string, grants: { permissionKey: string; scope?: string }[]) =>
    api.put<{ count: number }>(`/roles/${roleId}/permissions`, { grants }),
};

/** which table columns each role may not see (admin drag and drop) */
export interface ColumnAccessRole {
  id: string;
  name: string;
  isSystem: boolean;
  users: number;
}
export const columnAccessApi = {
  mine: (table: string) => api.get<{ hidden: string[] }>(`/column-access/${table}/mine`),
  get: (table: string) =>
    api.get<{ roles: ColumnAccessRole[]; hidden: Record<string, string[]> }>(
      `/column-access/${table}`
    ),
  save: (table: string, roleId: string, hidden: string[]) =>
    api.put<{ hidden: string[] }>(`/column-access/${table}/${roleId}`, { hidden }),
};

export const permissionsApi = {
  scopes: () => api.get<ScopeOption[]>('/permissions/scopes'),
  mine: () => api.get<SessionUser['permissions']>('/me/permissions'),
};

// ── org masters + lookups ────────────────────────────────────────────────────

export type MasterKind = 'business-units' | 'service-lines' | 'departments' | 'designations';

export const mastersApi = (kind: MasterKind) => ({
  ...createResource<MasterRow, MasterRow, { name: string; code?: string | null }>(
    kind,
    `/${kind}`,
    {
      updateMethod: 'put',
    }
  ),
  /** BU has no toggle route — it's updated with isActive; the rest toggle. */
  toggle: (row: MasterRow) =>
    kind === 'business-units'
      ? api.put<MasterRow>(`/${kind}/${row.id}`, { isActive: !row.isActive })
      : api.patch<MasterRow>(`/${kind}/${row.id}/toggle`),
});

export const lookupsApi = {
  types: () => api.get<LookupType[]>('/lookups/types'),
  list: (params?: { type?: LookupType; includeInactive?: boolean }) =>
    api.get<Lookup[]>('/lookups', params),
  create: (body: { type: LookupType; code: string; label: string; order?: number | null }) =>
    api.post<Lookup>('/lookups', body),
  update: (id: string, body: { code?: string; label?: string; order?: number | null }) =>
    api.put<Lookup>(`/lookups/${id}`, body),
  toggle: (id: string) => api.patch<Lookup>(`/lookups/${id}/toggle`),
};

// ── notifications / logs ─────────────────────────────────────────────────────

export const notificationsApi = {
  list: (params?: { page?: number; limit?: number; isRead?: boolean }) =>
    api.page<AppNotification>('/notifications', params) as Promise<{
      data: AppNotification[];
      meta: { total: number; unread: number; page: number; limit: number; pages: number };
    }>,
  markRead: (id: string) => api.patch<void>(`/notifications/${id}/read`),
  markAllRead: () => api.patch<void>('/notifications/read-all'),
  /** the login pop-up: unread must-read notices + the latest others */
  mustRead: () => api.get<import('@/types/org').MustRead>('/notifications/must-read'),
  /** notices.send */
  sendNotice: (body: import('@/types/org').NoticeInput) =>
    api.post<{ sent: number }>('/notifications/notices', body),
  remove: (id: string) => api.delete(`/notifications/${id}`),
  clearRead: () => api.delete('/notifications'),
};

export const authLogsApi = {
  list: (params?: ListParams) => api.page<AuthLog>('/auth-logs', params),
};

// ── reports / search ─────────────────────────────────────────────────────────

// ── assignments ──────────────────────────────────────────────────────────────
//
// Reads come from here; three of the four actions already had endpoints and are reused, so
// there is one place that assigns a client rather than two that can drift.

export const assignmentsApi = {
  clients: (params?: ListParams) =>
    api.get<AssignmentClientRow[]>('/assignments', { ...params, tab: 'clients' }),
  unassignedClients: (params?: ListParams) =>
    api.get<AssignmentClientRow[]>('/assignments', { ...params, tab: 'unassigned' }),
  spocs: (params?: ListParams) =>
    api.get<AssignmentSpocRow[]>('/assignments', { ...params, tab: 'spocs' }),
  unassignedSpocs: (params?: ListParams) =>
    api.get<AssignmentSpocRow[]>('/assignments', { ...params, tab: 'unassigned_spocs' }),
  history: (params?: ListParams) =>
    api.get<AssignmentHistoryRow[]>('/assignments', { ...params, tab: 'history' }),

  /** "Transfer Client + SPOCs" — both move together, in one transaction */
  transfer: (body: { clientIds: string[]; toUserId: string; withSpocs?: boolean; note?: string }) =>
    api.post<{ clients: number; newlyAssigned: number; spocs: number }>(
      '/assignments/transfer',
      body
    ),
};

// ── SPOC release / takeover requests ─────────────────────────────────────────

export const spocReleaseApi = {
  list: (params?: { box?: 'to_decide' | 'mine' | 'all'; status?: string }) =>
    api.get<SpocReleaseRequest[]>('/spoc-releases', params),
  raise: (spocId: string, body: { kind: 'RELEASE' | 'TAKEOVER'; reason: string }) =>
    api.post<{ id: string }>(`/spocs/${spocId}/release-request`, body),
  decide: (id: string, decision: 'APPROVED' | 'REJECTED', note?: string) =>
    api.post<void>(`/spoc-releases/${id}/decide`, { decision, ...(note && { note }) }),
  cancel: (id: string) => api.post<void>(`/spoc-releases/${id}/cancel`),
};

// ── weekly plan & review ─────────────────────────────────────────────────────

export const weeklyReviewApi = {
  mine: (params?: { year?: number; month?: number; week?: number; userId?: string }) =>
    api.get<MyWeek>('/weekly-review', params),
  periods: (params?: { userId?: string }) =>
    api.get<WeeklyPeriod[]>('/weekly-review/periods', params),
  save: (body: WeeklyReviewInput) => api.put<WeeklyReview>('/weekly-review', body),
  saveConsolidation: (body: ConsolidationInput) =>
    api.put<{ count: number }>('/weekly-review/consolidation', body),
  team: (params?: { year?: number; month?: number; week?: number }) =>
    api.get<TeamWeek>('/weekly-review/team', params),
};

// ── delivery / recruitment tracking ─────────────────────────────────────────
/** CASPA "Client & SPOC history" and the lead journey: one timeline of everything */
export const journeyApi = {
  client: (clientId: string, spocId?: string | null) =>
    api.get<import('@/types/journey').ClientHistory>(
      `/clients/${clientId}/history`,
      spocId ? { spocId } : undefined
    ),
  spoc: (spocId: string) =>
    api.get<import('@/types/journey').SpocJourney>(`/spocs/${spocId}/journey`),
};

/** CASPA's WhatsApp icon: approved messages, send (queues for n8n), My Scheduled */
export const whatsappApi = {
  messages: () => api.get<import('@/types/whatsapp').WaMessage[]>('/whatsapp/messages'),
  send: (spocIds: string[], programmeId: string) =>
    api.post<import('@/types/whatsapp').WaSendResult>('/whatsapp/send', { spocIds, programmeId }),
  queue: (params?: { days?: number; userId?: string }) =>
    api.get<import('@/types/whatsapp').WaQueueSend[]>('/whatsapp/queue', params),
};

/** CASPA WhatsApp Pre-Campaigns (?api=wa_camp_approval): scheduled WhatsApp campaigns + 2-level approval */
export const waCampaignsApi = {
  info: () => api.get<import('@/types/whatsapp').WaCampInfo>('/wa-campaigns/info'),
  usage: () => api.get<Record<string, { n: number; last: string | null }>>('/wa-campaigns/usage'),
  create: (body: { spocIds: string[]; programmeId: string; scheduledAt: string }) =>
    api.post<import('@/types/whatsapp').WaCampCreated>('/wa-campaigns', body),
  count: () => api.get<{ mine: number }>('/wa-campaigns/count'),
  list: (params: { view: 'mine' | 'created' | 'all'; status: string; kind?: string }) =>
    api.get<import('@/types/whatsapp').WaApproval[]>('/wa-campaigns', params),
  /** exceptIds = the un-ticked contacts (rejected); everybody else is approved */
  approve: (id: string, body: { exceptIds?: string[]; note: string }) =>
    api.post<import('@/types/whatsapp').WaDecision>(`/wa-campaigns/${id}/approve`, body),
  reject: (id: string, note: string) =>
    api.post<import('@/types/whatsapp').WaDecision>(`/wa-campaigns/${id}/reject`, { note }),
  /** G9 — WhatsApp campaigns made from e-mail campaigns */
  waem: () => api.get<import('@/types/whatsapp').Waem>('/wa-campaigns/waem'),
  /** G10 — the personal Bot Room */
  botroom: () => api.get<import('@/types/whatsapp').WaBotRoom>('/wa-campaigns/botroom'),
  /** 🔁 daily plans; `list` = the query of the contact list on screen */
  plans: () => api.get<import('@/types/whatsapp').WaPlan[]>('/wa-campaigns/plans'),
  plan: (id: string, params: { show: import('@/types/whatsapp').WaPlanShow; line?: string }) =>
    api.get<import('@/types/whatsapp').WaPlanDetail>(`/wa-campaigns/plans/${id}`, params),
  createPlan: (list: Record<string, unknown>, body: import('@/types/whatsapp').WaPlanInput) =>
    api.post<import('@/types/whatsapp').WaPlanSaved>('/wa-campaigns/plans', body, {
      params: list,
      timeout: 180_000, // tens of thousands of contacts
    }),
  setPlan: (id: string, body: { status?: 'active' | 'paused' | 'stopped'; perDay?: number }) =>
    api.patch<{ status: string; note: string | null }>(`/wa-campaigns/plans/${id}`, body),
  /** G12 — the WhatsApp rules: mine (what is off for me), all (admins), save */
  rulesMine: () => api.get<import('@/types/whatsapp').WaRulesMine>('/wa-campaigns/rules/mine'),
  rules: () => api.get<import('@/types/whatsapp').WaRulesAll>('/wa-campaigns/rules'),
  saveRules: (rules: import('@/types/whatsapp').WaRules) =>
    api.put<{ rules: import('@/types/whatsapp').WaRules }>('/wa-campaigns/rules', rules),
};

export const deliveryTrackingApi = {
  report: (params?: DeliveryReportParams) => api.get<DeliveryReport>('/delivery-tracking', params),
  save: (body: DeliveryInput) => api.put<DeliveryRecord>('/delivery-tracking', body),
  remove: (id: string) => api.delete<void>(`/delivery-tracking/${id}`),
};

type CallListParams = { day?: string; userId?: string; owner?: 'me' | 'team' | 'all'; f?: string };
export const callPriorityApi = {
  /** CASPA 📞 Call Priority: SPOCs mailed on the previous working day (or ?day=) */
  list: (params?: CallListParams) =>
    api.get<import('@/types/callPriority').CallPriority>('/call-priority', params),
  /** the number on the dashboard's button = the rows that list opens with */
  count: (params?: CallListParams) => api.get<{ count: number }>('/call-priority/count', params),
  /** after the call: status, remarks, follow-up, SPOC sales status */
  log: (spocId: string, body: import('@/types/callPriority').LogCallInput) =>
    api.post<import('@/types/callPriority').CallEvent | null>(`/spocs/${spocId}/calls`, body),
  history: (spocId: string) =>
    api.get<import('@/types/callPriority').CallEvent[]>(`/spocs/${spocId}/calls`),
  /** 🎯 Pre MQL / MQL / SQL — derived from replies, meetings, deals */
  leads: (params?: {
    from?: string;
    to?: string;
    userId?: string;
    owner?: 'me' | 'team' | 'all';
    f?: string;
  }) => api.get<import('@/types/callPriority').LeadsBoard>('/leads', params),
  /** CASPA "📞 Added" + "＋ Add Pre MQL" */
  manual: () => api.get<import('@/types/callPriority').PreMqlEntry[]>('/leads/manual'),
  lookup: (email: string) =>
    api.get<import('@/types/callPriority').PreMqlLookup[]>('/leads/manual/lookup', { email }),
  addManual: (body: import('@/types/callPriority').PreMqlBody) =>
    api.post<{ id: string; assigned: boolean }>('/leads/manual', body),
  editManual: (id: string, body: import('@/types/callPriority').PreMqlBody) =>
    api.put<{ id: string; assigned: boolean }>(`/leads/manual/${id}`, body),
  deleteManual: (id: string) => api.delete<{ id: string }>(`/leads/manual/${id}`),
  /** CASPA b2g "＋ Add MQL" + "🎯 My MQL": MQL records with their PDF */
  mql: (params?: { mine?: 'true'; spocId?: string }) =>
    api.get<import('@/types/callPriority').MqlList>('/leads/mql', params),
  addMql: (body: { spocId: string; receivedOn: string; assignedToId: string; file: File }) => {
    const form = new FormData();
    form.append('spocId', body.spocId);
    form.append('receivedOn', body.receivedOn);
    form.append('assignedToId', body.assignedToId);
    form.append('file', body.file);
    return api.upload<{ id: string }>('/leads/mql', form);
  },
  mqlFile: (id: string) => api.get<{ url: string }>(`/leads/mql/${id}/file`),
};

export const repliesApi = {
  /** CASPA "🔔 N things waiting for you": my answerable replies, calls not made, overdue tasks */
  waiting: () =>
    api.get<{ replies: number; calls: number; overdueTasks: number }>('/replies/waiting'),
  /** 💬 replies to our campaigns (CASPA's WhatsApp replies inbox, plus email) */
  list: (params?: {
    status?: import('@/types/replies').ReplyFilter;
    channel?: 'EMAIL' | 'WHATSAPP';
    days?: number;
    userId?: string;
  }) => api.get<import('@/types/replies').RepliesInbox>('/replies', params),
  saveDraft: (eventId: string, text: string) =>
    api.put<void>(`/replies/${eventId}/draft`, { text }),
  aiDraft: (eventId: string) => api.post<{ draft: string }>(`/replies/${eventId}/ai-draft`),
  /** queues the answer — n8n sends it */
  send: (eventId: string, text: string) =>
    api.post<{ status: string }>(`/replies/${eventId}/send`, { text }),
  mark: (eventId: string, act: 'answered' | 'no_reply' | 'reopen') =>
    api.post<{ status: string }>(`/replies/${eventId}/mark`, { act }),
};

// ── campaigns ────────────────────────────────────────────────────────────────
//
// We own them; n8n runs them (/svc/campaigns/*). This is the people-facing side.

export const campaignsApi = {
  list: (params?: ListParams) => api.get<CampaignListItem[]>('/campaigns', params),
  get: (id: string) => api.get<CampaignDetail>(`/campaigns/${id}`),
  update: (id: string, body: Partial<CampaignInput> & { status?: CampaignDetail['status'] }) =>
    api.patch<void>(`/campaigns/${id}`, body),
  audienceCount: (id: string) => api.get<{ count: number }>(`/campaigns/${id}/audience-count`),

  /** reusable Fresh + FU1..FU5 sequences */
  templates: () => api.get<CampaignTemplate[]>('/campaigns/templates'),
  createTemplate: (body: Omit<CampaignTemplate, 'id' | 'createdAt' | 'createdBy'>) =>
    api.post<{ id: string }>('/campaigns/templates', body),
};

// ── dashboard: coverage ──────────────────────────────────────────────────────
//
// Reach and gaps — who we can actually contact. Rebuilt from CASPA's combined SPOC dashboard,
// which measured this and nothing else (there is no money anywhere in it). One endpoint for
// every slice: the business unit / service line you want is a filter, not another page.

export const coverageApi = {
  summary: (params?: ListParams) => api.get<Coverage>('/dashboard/coverage', params),
  trends: (params?: ListParams) => api.get<CoverageTrends>('/dashboard/coverage/trends', params),
  by: (field: CoverageField, params?: ListParams) =>
    api.get<CoverageBar[]>('/dashboard/coverage/by', { ...params, field }),
  report: (groupBy: CoverageGroupBy, params?: ListParams) =>
    api.get<CoverageReport>('/dashboard/coverage/report', { ...params, groupBy }),
  /** the clients / SPOCs behind one of its numbers */
  reportClients: (params: ListParams) =>
    api.get<CoverageReportClients>('/dashboard/coverage/report/clients', params),
  reportSpocs: (params: ListParams) =>
    api.get<CoverageReportSpocs>('/dashboard/coverage/report/spocs', params),
  /** the clients behind the Total clients / No SPOC / Assigned cards */
  scopeClients: (params: ListParams) =>
    api.get<import('@/types/meetings').ScopeClients>('/dashboard/coverage/clients', params),
  exportScopeClients: async (params: ListParams) => {
    const res = await blobRequest(() =>
      http.get('/dashboard/coverage/clients', {
        params: { ...params, export: '1' },
        responseType: 'blob',
        timeout: 300_000,
      })
    );
    saveBlob(
      res.data as Blob,
      'clients.csv',
      res.headers['content-disposition'] as string | undefined
    );
  },
  // SL1 — CASPA's 🎯 SPOC Summary
  spocSummary: (groupBy: 'designation' | 'role', params?: ListParams) =>
    api.get<SpocSummary>('/dashboard/coverage/spoc-summary', { ...params, groupBy }),
};

// ── meetings ─────────────────────────────────────────────────────────────────
//
// One meeting lives on its client (the task is the meeting); the list and the calendar read
// every client at once. The web writes the standard fields only — `categoryId`, not `category`;
// `revenueAmountRs`, not `revenueGenerated`.

export const meetingsApi = {
  /** the Meetings page: list, calendar (pass from / to) and the approval queue */
  list: (params?: ListParams) => api.get<MeetingListItem[]>('/meetings', params),
  stats: (params?: ListParams) => api.get<MeetingStats>('/meetings/stats', params),

  /** the pick lists on their own — a meeting being created does not exist yet */
  options: () => api.get<MeetingResponse['options']>('/meetings/options'),

  /**
   * Book it and fill it in with one save. SPOC first: name the person and the client follows
   * from them. Returns the meeting it created, so the form carries straight on editing it.
   */
  /** `ai`: booked from the assistant — the change is tagged "by AI" (recycle bin) */
  create: (
    body: MeetingInput & { title: string; spocId?: string | null; clientId?: string },
    opts?: { ai?: boolean }
  ) =>
    opts?.ai
      ? http
          .post<{
            data: { taskId: string; clientId: string; meeting: MeetingResponse['meeting'] };
          }>('/meetings', body, { headers: { 'x-ai-action': '1' } })
          .then(r => r.data.data)
      : api.post<{ taskId: string; clientId: string; meeting: MeetingResponse['meeting'] }>(
          '/meetings',
          body
        ),

  /** the full meeting behind one MEETING task, plus this tenant's pick lists */
  get: (clientId: string, taskId: string) =>
    api.get<MeetingResponse>(`/clients/${clientId}/tasks/${taskId}/meeting`),
  save: (clientId: string, taskId: string, body: MeetingInput) =>
    api.put<MeetingResponse['meeting']>(`/clients/${clientId}/tasks/${taskId}/meeting`, body),

  /** MOM, proposal, signed MOU, credit letter, sales pitch, visit photo */
  uploadFile: (clientId: string, taskId: string, kind: MeetingFileKind, file: File) => {
    const form = new FormData();
    form.append('file', file);
    form.append('kind', kind);
    return api.upload<MeetingFile>(`/clients/${clientId}/tasks/${taskId}/meeting/files`, form);
  },
  fileUrl: (clientId: string, taskId: string, fileId: string) =>
    api.get<{ url: string; fileName: string }>(
      `/clients/${clientId}/tasks/${taskId}/meeting/files/${fileId}/url`
    ),
  deleteFile: (clientId: string, taskId: string, fileId: string) =>
    api.delete(`/clients/${clientId}/tasks/${taskId}/meeting/files/${fileId}`),

  /** the lead signs off a completed meeting, or sends it back */
  decide: (clientId: string, taskId: string, decision: 'APPROVED' | 'REJECTED', note?: string) =>
    api.post<MeetingResponse['meeting']>(`/clients/${clientId}/tasks/${taskId}/meeting/approval`, {
      decision,
      ...(note && { note }),
    }),
};

/** clients and people someone has put their name against, with what they are worth */
export const keyAccountsApi = {
  clients: (params?: ListParams) =>
    api.get<KeyAccountClient[]>('/key-accounts', { ...params, of: 'clients' }),
  spocs: (params?: ListParams) =>
    api.get<KeyAccountSpoc[]>('/key-accounts', { ...params, of: 'spocs' }),
  stats: (params?: ListParams) => api.get<KeyAccountStats>('/key-accounts/stats', params),
  analytics: (params?: ListParams) =>
    api.get<KeyAccountAnalytics>('/key-accounts/analytics', params),
};

/** the logged-in user's own things */
export const meApi = {
  /** my open (or done) tasks, calls and meetings across all clients, soonest due first */
  work: (params?: {
    kind?: WorkTaskKind;
    done?: boolean;
    from?: string;
    to?: string;
    limit?: number;
  }) => api.get<(WorkTask & { client: { id: string; name: string } })[]>('/me/work', params),
  /** my logged work since midnight IST — the top-bar Today counter */
  today: () =>
    api.get<{
      calls: number;
      comments: number;
      emails: number;
      meetings: number;
      tasksDone: number;
      total: number;
    }>('/me/today'),
};

export const reportsApi = {
  overview: (params?: { from?: string; to?: string }) =>
    api.get<Overview>('/reports/overview', params),
  breakdown: (params: Record<string, string | number | boolean | undefined>) =>
    api.get<Breakdown>('/reports/breakdown', params),
  trend: (params: Record<string, string | number | undefined>) =>
    api.get<Trend>('/reports/trend', params),
  activities: (params?: ListParams) => api.page<ClientActivity>('/reports/activities', params),
};

export const searchApi = {
  query: (q: string, limit = 5) => api.get<SearchResults>('/search', { q, limit }),
};

// ── saved views / help ───────────────────────────────────────────────────────

export const viewsApi = {
  list: <C>(module: string) => api.get<SavedView<C>[]>('/views', { module }),
  create: <C>(body: {
    module: string;
    name: string;
    config: C;
    isDefault?: boolean;
    isShared?: boolean;
  }) => api.post<SavedView<C>>('/views', body),
  update: <C>(
    id: string,
    body: Partial<{ name: string; config: C; isDefault: boolean; isShared: boolean }>
  ) => api.patch<SavedView<C>>(`/views/${id}`, body),
  remove: (id: string) => api.delete(`/views/${id}`),
};

export interface FaqInput {
  question: string;
  answer: string;
  category: string;
  module?: string | null;
  order?: number;
  isPublished?: boolean;
}

export const faqsApi = {
  list: (params?: {
    search?: string;
    category?: string;
    module?: string;
    includeUnpublished?: boolean;
  }) => api.get<Faq[]>('/faqs', params),
  categories: () => api.get<{ category: string; count: number }[]>('/faqs/categories'),
  create: (body: FaqInput) => api.post<Faq>('/faqs', body),
  update: (id: string, body: Partial<FaqInput>) => api.put<Faq>(`/faqs/${id}`, body),
  remove: (id: string) => api.delete(`/faqs/${id}`),
  feedback: (id: string, helpful: boolean) =>
    api.post<{ helpfulCount: number; notHelpfulCount: number }>(`/faqs/${id}/feedback`, {
      helpful,
    }),
};

// ── pipeline / outreach ──────────────────────────────────────────────────────

export const pipelineApi = {
  steps: () => api.get<PipelineStep[]>('/pipeline-steps'),
  runs: (params?: ListParams) => api.page<StepRun>('/step-runs', params),
  run: (id: string) => api.get<StepRunDetail>(`/step-runs/${id}`),
  start: (body: StartRunInput) => api.post<StartedRun>('/step-runs', body),
  stop: (id: string) => api.post<void>(`/step-runs/${id}/stop`),
  overview: (clientId: string) => api.get<StepOverview>('/step-runs/overview', { clientId }),
  mySlots: (stepId?: string) =>
    api.get<{ unlimited: boolean; slots: RunSlot[] }>('/me/run-slots', { stepId }),
};

export const runQuotasApi = {
  list: () => api.get<RunQuota[]>('/run-quotas'),
  create: (body: RunQuotaInput) => api.post<RunQuota>('/run-quotas', body),
  update: (id: string, body: Partial<Pick<RunQuota, 'period' | 'maxRuns' | 'isActive'>>) =>
    api.patch<RunQuota>(`/run-quotas/${id}`, body),
  remove: (id: string) => api.delete(`/run-quotas/${id}`),
};

export const integrationsApi = {
  list: () =>
    api.get<{
      services: IntegrationService[];
      last24h: Partial<Record<StepRun['status'], number>>;
    }>('/integrations'),
  health: (id: string) => api.get<EngineHealth>(`/integrations/${id}/health`),
  testKey: (id: string, provider: string) =>
    api.post<{ ok: boolean; detail: string | null }>(`/integrations/${id}/test-key`, { provider }),
  rotateKey: (id: string) => api.post<{ key: string }>(`/integrations/${id}/rotate-key`),
  updateService: (
    id: string,
    body: Partial<
      Pick<IntegrationService, 'baseUrl' | 'isActive' | 'timeoutMins' | 'maxDispatchTries'>
    >
  ) => api.patch<IntegrationService>(`/integrations/${id}`, body),
  updateStep: (
    id: string,
    body: Partial<
      Pick<IntegrationStep, 'label' | 'isActive' | 'userClientLimit' | 'rerunAfterDays' | 'config'>
    >
  ) => api.patch<IntegrationStep>(`/integrations/steps/${id}`, body),
};

export const outreachApi = {
  list: (params?: ListParams & { status?: OutreachStatus; clientId?: string; spocId?: string }) =>
    api.page<OutreachPack>('/outreach', params) as Promise<{
      data: OutreachPack[];
      meta: {
        total: number;
        page: number;
        limit: number;
        pages: number;
        byStatus?: Partial<Record<OutreachStatus, number>>;
      };
    }>,
  get: (id: string) => api.get<OutreachPackDetail>(`/outreach/${id}`),
  setStatus: (
    id: string,
    body: { status: Exclude<OutreachStatus, 'SENT'>; note?: string; repliedAt?: string }
  ) => api.patch<OutreachPack>(`/outreach/${id}/status`, body),
  editMessage: (id: string, messageId: string, body: { subject?: string; body?: string }) =>
    api.patch<OutreachPack>(`/outreach/${id}/messages/${messageId}`, body),
  markSent: (id: string, messageId: string, body: { sent: boolean; sentAt?: string }) =>
    api.patch<OutreachPack>(`/outreach/${id}/messages/${messageId}/sent`, body),
};

export const alertsApi = {
  list: (params?: {
    status?: 'open' | 'resolved' | 'all';
    severity?: string;
    source?: string;
    page?: number;
    limit?: number;
  }) =>
    api.page<SystemAlert>('/system-alerts', params) as Promise<{
      data: SystemAlert[];
      meta: {
        total: number;
        page: number;
        limit: number;
        pages: number;
        open: Partial<Record<NotificationSeverity, number>>;
      };
    }>,
  resolve: (ids: string[]) => api.post<{ resolved: number }>('/system-alerts/resolve', { ids }),
};

// ── geo (country → state → city) ─────────────────────────────────────────────

export interface GeoCountry {
  code: string;
  name: string;
}
export interface GeoState {
  code: string;
  name: string;
  country: string;
  countryCode: string;
}
export interface GeoCity {
  name: string;
  state: string;
  country: string;
}

const csvParam = (v?: string[]) => (v?.length ? v.join(',') : undefined);

export const csrAgenciesApi = {
  list: (search?: string) =>
    api.get<(CsrAgency & { _count: { programs: number } })[]>('/csr-agencies', { search }),
};

export const geoApi = {
  countries: () => api.get<GeoCountry[]>('/geo/countries'),
  /** names or codes; none = India */
  states: (countries?: string[], q?: string) =>
    api.get<GeoState[]>('/geo/states', { country: csvParam(countries), q: q || undefined }),
  cities: (p: { countries?: string[]; states?: string[]; q?: string; limit?: number }) =>
    api.get<GeoCity[]>('/geo/cities', {
      country: csvParam(p.countries),
      state: csvParam(p.states),
      q: p.q || undefined,
      limit: p.limit,
    }),
};

// a client's website that no longer opens: what the website check found for me
export const websiteApi = {
  mine: () => api.get<WebsiteSuggestion[]>('/website-suggestions/mine'),
  one: (runId: string) => api.get<WebsiteCheck>(`/website-suggestions/${runId}`),
  dismiss: (runId: string) => api.post<void>(`/website-suggestions/${runId}/dismiss`),
  requestAdmin: (runId: string) =>
    api.post<{ alreadyAsked: boolean }>(`/website-suggestions/${runId}/request-admin`),
};

// ── AI assistant (command + canvas; changes are proposals I confirm) ──────────

/** save a server-made file (xlsx / pptx) the browser received as a blob */
const saveBlob = (blob: Blob, fallbackName: string, disposition?: string) => {
  const name = /filename="?([^";]+)"?/.exec(disposition ?? '')?.[1] ?? fallbackName;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** a refused file download carries its JSON error inside a Blob — read it out */
const blobRequest = async <T>(run: () => Promise<T>): Promise<T> => {
  try {
    return await run();
  } catch (err) {
    const data = (err as { response?: { status?: number; data?: unknown } }).response?.data;
    if (data instanceof Blob) {
      try {
        const body = JSON.parse(await data.text()) as { message?: string; code?: string };
        throw new ApiError(
          (err as { response: { status: number } }).response.status,
          body.message ?? 'Export failed',
          body.code
        );
      } catch (inner) {
        if (inner instanceof ApiError) throw inner;
      }
    }
    throw toApiError(err);
  }
};

export interface GuideAnswer {
  say: string;
  steps: string[];
  dont: string[];
  links: { label: string; href: string }[];
  /** ai = the model answered; faq = the free help-center search (limit / budget / AI off) */
  source: 'ai' | 'faq';
  note?: string;
}
export interface GuideQuota {
  ok: boolean;
  used: number;
  max: number | null;
  period: 'DAY' | 'WEEK' | 'MONTH' | null;
  resetsAt: string | null;
}

export interface HandoverWorks {
  pending: number;
  overdue: number;
  meetings: number;
}
export interface HandoverTransfer {
  itemId: string;
  to: { id: string; name: string };
  at: string;
}
export interface HandoverHoldings {
  user: { id: string; name: string; email: string; isActive: boolean; teamLead: string | null };
  clients: {
    id: string;
    name: string;
    kind: 'Institution' | 'Government' | 'Company';
    businessUnit: { name: string } | null;
    status: 'PENDING' | 'ALREADY_THEIRS' | 'TRANSFERRED' | 'NOT_ASSIGNED';
    since: string | null;
    transfer: HandoverTransfer | null;
    others: { id: string; name: string }[];
    totalSpocs: number;
    theirSpocs: number;
    works: HandoverWorks;
    lastActivity: string | null;
  }[];
  spocs: {
    id: string;
    clientId: string;
    firstName: string;
    lastName: string | null;
    designation: string | null;
    email: string | null;
    phone: string | null;
    salesStatus: string | null;
    status: 'PENDING' | 'TRANSFERRED';
    transfer: HandoverTransfer | null;
    works: HandoverWorks;
  }[];
  works: {
    id: string;
    kind: string;
    title: string;
    dueAt: string | null;
    status: string;
    clientId: string;
    spocId: string | null;
    state: string;
  }[];
  doneWorks: number;
  movedItems: number;
}
export interface HandoverReceiver {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  role: string | null;
  designation: string | null;
  teamLead: string | null;
  clients: number;
  spocs: number;
  pendingWorks: number;
  overdueWorks: number;
  commonClients: number;
  canReceive: boolean;
  warning: string | null;
}
export interface PendingHandover {
  id: string;
  name: string;
  email: string;
  updatedAt: string;
  teamLead: { id: string; firstName: string; lastName: string | null } | null;
  counts: { clients: number; spocs: number; tasks: number; total: number };
  /** a CASPA account imported without a login — its work has no active owner, but nobody left */
  placeholder: boolean;
}
/** moving a leaver's (or mover's) clients, SPOCs and open tasks to someone else */
export const handoversApi = {
  pending: () => api.get<PendingHandover[]>('/handovers/pending'),
  holdings: (userId: string, to?: string | null) =>
    api.get<HandoverHoldings>(`/handovers/${userId}`, to ? { to } : undefined),
  receiver: (toUserId: string, from: string) =>
    api.get<HandoverReceiver>(`/handovers/receiver/${toUserId}`, { from }),
  handOver: (
    userId: string,
    body: { toUserId: string; clientIds: string[]; spocIds: string[]; note?: string | null }
  ) =>
    api.post<{
      moved: { clients: number; spocs: number; works: number };
      left: { clients: number; spocs: number; tasks: number; total: number };
      to: { id: string; name: string };
    }>(`/handovers/${userId}`, body),
  reverse: (itemId: string) =>
    api.post<{ reversed: string; clients: number; spocs: number; works: number }>(
      `/handovers/items/${itemId}/reverse`
    ),
};

/** Disha, the in-app guide */
export const guideApi = {
  me: () => api.get<{ quota: GuideQuota; aiReady: boolean; basicMode: boolean }>('/ai/guide/me'),
  ask: (question: string, page: string) =>
    api.post<GuideAnswer & { quota: GuideQuota }>('/ai/guide/ask', { question, page }),
};

export const aiApi = {
  me: () => api.get<AiMe>('/ai/me'),
  setPreference: (mode: AiMode) =>
    api.put<Pick<AiMe, 'enabled' | 'allowed' | 'active' | 'preference' | 'reason'>>(
      '/ai/me/preference',
      { mode }
    ),
  command: (input: string) => api.post<AiCommandResult>('/ai/command', { input }),
  /** free rule-based insights for a page (no AI call) */
  insights: (page: 'clients' | 'spocs' | 'pipeline' | 'overview') =>
    api.get<{ page: string; lines: string[] }>('/ai/insights', { page }),
  /** the browser answered by itself (page by name, a repeat) — free, audited */
  logLocal: (input: string, url: string | null, kind: 'page' | 'repeat' | 'control') =>
    api.post('/ai/command/local', { input, url, kind }),

  generate: (prompt: string) => api.post<AiCanvasResult>('/ai/canvas/generate', { prompt }),

  // threads — saved conversations (follow-ups, explain, memory)
  /** the one entry point: knows the page + its filters; filters it, shows stats, explains, or builds a report */
  assist: (body: {
    prompt: string;
    threadId?: string;
    page: { path: string; query?: string; canvasShown?: boolean; inCanvas?: boolean };
    /** my last question and the request it was about — the reply continues it */
    context?: { prompt: string; question: string };
    /** the request that made the assistant ask "do you mean…" — it learns that it means this one */
    learnFrom?: string;
  }) => api.post<AiThreadReply>('/ai/assist', body),
  /** my top 5 most-used requests + good ones for this page */
  suggestions: (page: string) =>
    api.get<{ mine: { text: string; uses: number }[]; starters: string[] }>('/ai/suggestions', {
      page,
    }),
  threads: (search?: string) => api.get<AiThreadListItem[]>('/ai/threads', { search }),
  thread: (id: string) => api.get<AiThread>(`/ai/threads/${id}`),
  threadFromSpec: (spec: AiCanvasSpec, title?: string) =>
    api.post<{ thread: AiThreadRef; canvas: AiCanvasView }>('/ai/threads', {
      spec,
      ...(title && { title }),
    }),
  patchThread: (id: string, body: { title?: string; pinned?: boolean }) =>
    api.patch(`/ai/threads/${id}`, body),
  /** the user changed the design by hand — saved as a step of the conversation, no AI call */
  editThreadSpec: (id: string, spec: AiCanvasSpec, note: string) =>
    api.put<{ turn: AiTurn; canvas: AiCanvasView }>(`/ai/threads/${id}/spec`, { spec, note }),
  deleteThread: (id: string) => api.delete(`/ai/threads/${id}`),
  run: (spec: AiCanvasSpec, templateId?: string) =>
    api.post<AiCanvasResult>('/ai/canvas/run', { spec, ...(templateId && { templateId }) }),
  templates: () => api.get<AiReportTemplate[]>('/ai/canvas/templates'),
  saveTemplate: (body: { name: string; prompt?: string; spec: AiCanvasSpec; isShared?: boolean }) =>
    api.post<AiReportTemplate>('/ai/canvas/templates', body),
  deleteTemplate: (id: string) => api.delete(`/ai/canvas/templates/${id}`),
  /** xlsx / pptx: downloads the file; pdf: checks + audits, returns the footer to print */
  exportCanvas: async (spec: AiCanvasSpec, format: 'xlsx' | 'pptx' | 'pdf') => {
    if (format === 'pdf')
      return api.post<{ footer: string }>('/ai/canvas/export', { spec, format });
    const res = await blobRequest(() =>
      http.post('/ai/canvas/export', { spec, format }, { responseType: 'blob', timeout: 120_000 })
    );
    saveBlob(
      res.data as Blob,
      `canvas.${format}`,
      res.headers['content-disposition'] as string | undefined
    );
    return null;
  },

  settings: () => api.get<AiSettings>('/ai/settings'),
  updateSettings: (
    body: Partial<
      Pick<
        AiSettings['setting'],
        'commandEnabled' | 'canvasEnabled' | 'monthlyBudgetInr' | 'alertThresholds'
      >
    >
  ) => api.put<AiSettings['setting']>('/ai/settings', body),
  upsertQuotas: (policies: (Omit<AiQuotaPolicy, 'id' | 'isActive'> & { isActive?: boolean })[]) =>
    api.put<AiQuotaPolicy[]>('/ai/settings/quotas', { policies }),
  upsertOverride: (body: {
    userId: string;
    mode: AiUsageMode;
    period: AiQuotaPeriod;
    maxCount: number | null;
    reason?: string;
  }) => api.post('/ai/settings/overrides', body),
  deleteOverride: (id: string) => api.delete(`/ai/settings/overrides/${id}`),
  addPricing: (body: {
    provider: string;
    model: string;
    inputPerMTokUsd: number;
    outputPerMTokUsd: number;
    cacheReadPerMTokUsd: number;
    cacheWritePerMTokUsd: number;
    usdToInr: number;
    effectiveFrom?: string;
  }) => api.post('/ai/settings/pricing', body),
  commandTemplates: () => api.get<AiCommandTemplate[]>('/ai/settings/templates'),
  setCommandTemplate: (id: string, isActive: boolean) =>
    api.patch(`/ai/settings/templates/${id}`, { isActive }),

  usage: (filters: AiUsageFilters) => api.get<AiUsage>('/ai/usage', filters),
  exportUsage: async (filters: AiUsageFilters) => {
    const res = await blobRequest(() =>
      http.get('/ai/usage/export', { params: filters, responseType: 'blob', timeout: 120_000 })
    );
    saveBlob(
      res.data as Blob,
      'ai-usage.xlsx',
      res.headers['content-disposition'] as string | undefined
    );
  },
};

// ── recycle bin & undo ───────────────────────────────────────────────────────

export interface ChangeEntry {
  id: string;
  op: 'CREATE' | 'UPDATE' | 'DELETE';
  model: string;
  category: string;
  label: string | null;
  batchId: string;
  source: string;
  actor: string | null;
  before: Record<string, unknown> | null;
  after: { fields?: string[]; data?: Record<string, unknown> } | Record<string, unknown> | null;
  restoredAt: string | null;
  createdAt: string;
}
export interface RestoreResult {
  restored: number;
  failed: { id: string; label: string | null; reason: string }[];
  batchId: string;
}

/** Admin › Data map: the database structure, explained, with its history (super admins) */
export const schemaMapApi = {
  get: () => api.get<SchemaMap>('/schema-map'),
};

export const recycleApi = {
  list: (params?: {
    op?: string;
    category?: string;
    q?: string;
    showRestored?: string;
    page?: number;
    limit?: number;
  }) => api.page<ChangeEntry>('/recycle-bin', params),
  categories: () =>
    api.get<{ category: string; op: string; count: number }[]>('/recycle-bin/categories'),
  restore: (id: string) => api.post<RestoreResult>(`/recycle-bin/${id}/restore`),
  /** put back everything one action did */
  undoBatch: (batchId: string) => api.post<RestoreResult>(`/recycle-bin/batches/${batchId}/undo`),
};

/** the only endpoints an AI proposal may call (the server re-checks every one anyway) */
const AI_CALL_PATHS = [
  /^\/clients\/assign$/,
  /^\/spocs\/bulk-(assign|update)$/,
  /^\/(clients|spocs)$/,
  /^\/(clients|spocs)\/[0-9a-f-]{36}$/,
  /^\/clients\/[0-9a-f-]{36}\/(notes|tasks)$/,
];

/**
 * Run an action the assistant proposed — through the app's normal endpoints,
 * with my own permissions, one call after another. Returns the undo ids
 * (recycle bin) of what got done; on a failure, what was done so far is kept
 * and returned with the error so it can still be undone.
 */
export const runAiAction = async (p: import('@/types/ai').AiActionProposal) => {
  const calls: import('@/types/ai').AiActionCall[] = p.calls?.length
    ? p.calls
    : [
        p.type === 'assign_clients'
          ? { method: 'POST', path: '/clients/assign', body: p.body }
          : p.type === 'reassign_spocs'
            ? { method: 'PATCH', path: '/spocs/bulk-assign', body: p.body }
            : { method: 'PATCH', path: '/spocs/bulk-update', body: p.body },
      ];
  const batchIds: string[] = [];
  let data: Record<string, unknown> | undefined;
  let done = 0;
  for (const c of calls) {
    if (!AI_CALL_PATHS.some(re => re.test(c.path)))
      throw new Error('The assistant proposed something this screen does not run.');
    try {
      const res = await http.request({
        method: c.method,
        url: c.path,
        data: c.body,
        headers: { 'x-ai-action': '1' },
      });
      const b = res.headers['x-change-batch'] as string | undefined;
      if (b) batchIds.push(b);
      data = res.data?.data as Record<string, unknown> | undefined;
      done++;
    } catch (e) {
      if (!done) throw e;
      return { batchIds, data, done, total: calls.length, error: e };
    }
  }
  return { batchIds, data, done, total: calls.length, error: null as unknown };
};

// ── support tickets (report a problem / suggest a feature) ───────────────────

export const supportApi = {
  list: (params?: {
    kind?: string;
    status?: string;
    mine?: string;
    q?: string;
    page?: number;
    limit?: number;
  }) =>
    http
      .get<{
        data: import('@/types/support').TicketListItem[];
        meta: import('@/types/support').TicketListMeta;
      }>('/tickets', { params })
      .then(r => r.data),
  get: (id: string) => api.get<import('@/types/support').TicketDetail>(`/tickets/${id}`),
  create: (body: import('@/types/support').NewTicket) =>
    http
      .post<{ data: { id: string; number: number } }>('/tickets', body, { timeout: 120_000 })
      .then(r => r.data.data),
  attachment: (id: string, aid: string) =>
    http
      .get<ArrayBuffer>(`/tickets/${id}/attachments/${aid}`, { responseType: 'arraybuffer' })
      .then(r => r.data),
  addRecording: (
    id: string,
    body: { replay: string; replayMs?: number; context?: unknown; note?: string }
  ) => http.post(`/tickets/${id}/attachments`, body, { timeout: 120_000 }),
  comment: (id: string, body: string) => api.post(`/tickets/${id}/comments`, { body }),
  update: (
    id: string,
    body: { status?: string; severity?: string | null; assigneeId?: string | null; note?: string }
  ) => api.patch(`/tickets/${id}`, body),
  requestRepro: (id: string, message?: string) =>
    api.post(`/tickets/${id}/request-repro`, { message }),
  diagnose: (id: string) =>
    api.post<import('@/types/support').Diagnosis>(`/tickets/${id}/diagnose`),
};

/** CASPA 📋 SPOC Activity dashboard (spoc_activity_dashboard.php) */
export const spocActivityApi = {
  get: (params: Record<string, unknown>) =>
    api.get<import('@/types/spocActivityDashboard').SpocActivityDashboard>(
      '/spoc-activity',
      params
    ),
  clients: (params: Record<string, unknown>) =>
    api.get<{ items: import('@/types/spocActivityDashboard').SadClient[]; total: number }>(
      '/spoc-activity/clients',
      params
    ),
  exportCsv: async (params: Record<string, unknown>) => {
    const res = await blobRequest(() =>
      http.get('/spoc-activity/export', { params, responseType: 'blob', timeout: 300_000 })
    );
    saveBlob(
      res.data as Blob,
      'spoc_activity.csv',
      res.headers['content-disposition'] as string | undefined
    );
  },
};

// CASPA 📈 SPOC Sales Review (csr_sales_report_taas.php)
export const salesReviewApi = {
  get: (params: Record<string, unknown>) =>
    api.get<import('@/types/salesReview').SalesReview>('/sales-review', params),
  drill: (params: Record<string, unknown>) =>
    api.get<import('@/types/salesReview').SalesReviewDrill>('/sales-review/drill', params),
};

// CASPA ✅ Campaign Approvals (?api=camp_approval)
type ApprovalDecision = {
  spocIds?: string[];
  note?: string;
  rejectNote?: string;
  restoreIds?: string[];
  restoreNote?: string;
};
/** E1 hub channel views (CASPA chan_list / li_list): the filtered SPOCs by channel, and by LinkedIn */
export const campaignChannelsApi = {
  channels: (params: Record<string, unknown>) =>
    api.get<import('@/types/campaignAssign').ChannelList>('/spocs/channels', params),
  linkedin: (params: Record<string, unknown>) =>
    api.get<import('@/types/campaignAssign').LinkedinList>('/spocs/linkedin', params),
};

/** E4 Create & Assign Campaign: meta, per-SPOC checks, create; and the holiday list */
export const campaignAssignApi = {
  meta: (params: { category: string; date?: string; templateType?: string }) =>
    api.get<import('@/types/campaignAssign').AssignMeta>('/campaign-assign/meta', params),
  template: (id: string) =>
    api.get<{
      id: string;
      name: string;
      messages: { stage: string; subject: string | null; body: string }[];
    }>(`/campaign-assign/template/${id}`),
  check: (body: {
    spocIds: string[];
    date: string;
    category: string;
    resend?: boolean;
    mode?: string;
  }) => api.post<import('@/types/campaignAssign').AssignCheck>('/campaign-assign/check', body),
  create: (body: import('@/types/campaignAssign').AssignBody) =>
    api.post<import('@/types/campaignAssign').AssignResult>('/campaign-assign', body),
  holidays: () =>
    api.get<{ id: string; date: string; name: string | null }[]>('/campaign-assign/holidays'),
  /** S4.2 — a Word / PDF file with the whole campaign → the six stages (CASPA parse_campaign_attachment) */
  parseFile: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.upload<import('@/types/campaignAssign').ParsedCampaignFile>(
      '/campaign-assign/parse-file',
      form
    );
  },
  addHoliday: (body: { date: string; name?: string }) =>
    api.post<unknown>('/campaign-assign/holidays', body),
  deleteHoliday: (id: string) => api.delete<unknown>(`/campaign-assign/holidays/${id}`),
  /** E5: sender mailboxes (admins) */
  mailboxes: () =>
    api.get<import('@/types/campaignAssign').SenderMailbox[]>('/campaign-assign/mailboxes'),
  addMailbox: (body: Partial<import('@/types/campaignAssign').SenderMailbox> & { email: string }) =>
    api.post<{ id: string }>('/campaign-assign/mailboxes', body),
  updateMailbox: (id: string, body: Partial<import('@/types/campaignAssign').SenderMailbox>) =>
    api.patch<unknown>(`/campaign-assign/mailboxes/${id}`, body),
};

export const campaignApprovalsApi = {
  list: (params: Record<string, unknown>) =>
    api.get<import('@/types/campaignApprovals').ApprovalList>('/campaign-approvals', params),
  count: () => api.get<{ mine: number }>('/campaign-approvals/count'),
  urgent: () =>
    api.get<{
      n: number;
      hours: number;
      camps: { id: string; name: string; sendAt: string; level: number }[];
    }>('/campaign-approvals/urgent'),
  ofCampaign: (id: string) =>
    api.get<import('@/types/campaignApprovals').ApprovalSummary | null>(
      `/campaign-approvals/by-campaign/${id}`
    ),
  submit: (campaignId: string) =>
    api.post<import('@/types/campaignApprovals').ApprovalSummary>('/campaign-approvals/submit', {
      campaignId,
    }),
  approve: (id: string, body: ApprovalDecision) =>
    api.post<unknown>(`/campaign-approvals/${id}/approve`, body),
  reject: (id: string, body: ApprovalDecision) =>
    api.post<unknown>(`/campaign-approvals/${id}/reject`, body),
  restore: (id: string, body: ApprovalDecision) =>
    api.post<unknown>(`/campaign-approvals/${id}/restore`, body),
  // BG19 — super admin: approve every waiting SPOC at this level and after it
  emergency: (id: string, body: { note: string }) =>
    api.post<unknown>(`/campaign-approvals/${id}/emergency`, body),
  // BG20 — approved after its send time: a new weekday date + time (IST)
  reslot: (id: string, body: { date: string; time: string }) =>
    api.post<unknown>(`/campaign-approvals/${id}/reslot`, body),
  rules: () =>
    api.get<import('@/types/campaignApprovals').ApprovalRules>('/campaign-approvals/rules'),
  saveRules: (body: Omit<import('@/types/campaignApprovals').ApprovalRules, 'names'>) =>
    api.put<unknown>('/campaign-approvals/rules', body),
};
