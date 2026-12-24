// File: CommandView.tsx
// Path: src/features/workspace/CommandView.tsx
//
// THE ONE VIEW (15 Dec 2026) — CASPA's combined_spoc_dashboard.php as a single operating screen.
//
// The CEO's ask from the 14 Dec review: do everything on one screen. A salesperson lands here,
// sees their own slice, and works it without leaving the page:
//   • owner switch (Mine / My team / Everyone) scopes the whole screen at once
//   • action pills carry live counts (My MQL, Call priority, MQL, SQL) and filter the table in place
//   • the data-gap chips (No email / No mobile / No LinkedIn / Any gap / Has… / Duplicate email)
//     filter the table in place and carry live counts, like CASPA's chip row
//   • the grid pages and sorts on the server, so a header click orders all 47k rows, not the page
//   • a Clients ⇄ SPOCs toggle flips the records table, like CASPA's "switch to Clients"
//   • every row has the same actions on a right-click and on the "⋯" button — open, mark the lead,
//     star a key account, start a campaign, add a SPOC — so nothing needs a separate page
//
// It reuses the dashboard's coverage summary (cards + the funnel counts), the SPOC and client
// lists, and the app's RowMenu / ContextMenu. The deep analytics (category report, CSR spend,
// breakdowns) stay on /dashboard; this screen is for doing.

'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { CALL_STATUS_LABEL, type CallStatus } from '@/types/callPriority';
import { useRouter, useSearchParams } from 'next/navigation';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Building2,
  CheckCheck,
  ContactRound,
  Eye,
  History,
  Megaphone,
  Pencil,
  Phone,
  Search,
  X,
  Star,
  Target,
  TrendingUp,
  UserPlus,
  PanelTopClose,
  PanelTopOpen,
  Maximize2,
  Minimize2,
  Bookmark,
  Plus,
  Download,
  MessageCircle,
  Route,
  Zap,
  ChevronDown,
  BarChart3,
  Building,
  UserX,
  Users,
  Mail,
  Smartphone,
  UserCheck,
  PhoneCall,
  Shapes,
  type LucideIcon,
  MailCheck,
  Send,
  FileStack,
  Activity,
  Compass,
  IndianRupee,
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Combobox } from '@/components/pickers/Combobox';
import { Panel } from '@/components/common/Panel';
import { DataTable, useTableState } from '@/components/data-table';
import { fetchAllPages } from '@/lib/api/resource';
import { SPOC_GRID_ORDER, spocGridColumns } from './spocGrid';
import { EmptyState } from '@/components/common/states';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import {
  RowActionsButton,
  menuItems,
  type RowMenu,
  type RowMenuItem,
} from '@/components/data-table/RowMenu';
import { usePermissions } from '@/features/auth/usePermissions';
import { useMasters, spocHooks } from '@/hooks/queries';
import { WhatsAppSendDialog } from '@/features/whatsapp/WhatsAppSendDialog';
import { ClientHistoryDialog, SpocJourneyDialog } from '@/features/journey/Journey';
import {
  ClientProgrammesDialog,
  CsrSpentDialog,
  ProgrammeClientsDialog,
} from '@/features/programmes/Programmes';
import { AssignedReportDialog } from '@/features/reports/AssignedReport';
import { useDebouncedCallback } from 'use-debounce';
import { coverageApi, spocActivityApi, spocsApi } from '@/lib/api/endpoints';
import { useUrlState } from '@/lib/nav/url-state';
import { useUi } from '@/stores/ui';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { tourTarget } from '@/features/tour/tour.constants';
import type { Spoc, LeadStage } from '@/types/crm';
import type { ClientSummary, ClientSummaryRow, ClientSummarySort } from '@/types/clientSummary';
import type { CoverageBar, CoverageBreakdown } from '@/types/meetings';
import type { ListParams } from '@/types/api';
import { ColumnChart, TrendChart } from '@/components/charts/Charts';
import type { SpocFilterOptions } from '@/types/crm';
import {
  ALL_COLUMNS,
  DEFAULT_COLUMNS,
  crore,
  resolveColumns,
  type SpocColumn,
  type SpocSort,
} from './columns';
import { ColumnChooser, WS_ACCESS_TABLE } from './ColumnChooser';
import { useHiddenColumns } from '@/features/columnAccess/useHiddenColumns';
import {
  DES_PRIORITY_TOKEN,
  EMPTY_FILTERS,
  FilterPanel,
  countActive,
  type FilterValues,
} from './FilterPanel';
import { useAuth } from '@/features/auth/AuthProvider';
import { IdListFilter } from './IdListFilter';
import { MailStatusDialog, mailStageLabel } from '@/features/campaigns/MailStatus';
import { CreateAssignDialog } from '@/features/campaigns/CreateAssign';
import { CampaignHubDialog } from '@/features/campaigns/CampaignHub';
import { CampaignHistoryDialog } from '@/features/campaigns/CampaignHistory';
import { SenderReportDialog } from '@/features/campaigns/SenderReport';
import { SavedTemplatesDialog } from '@/features/campaigns/SavedTemplates';
import { WhatsAppBar, WhatsAppFilterRow, waFilterOn, type WaFilterValue } from './WhatsAppFilter';
import {
  type BasketRow,
  dropSelection,
  linkWithContext,
  loadSelection,
  saveSelection,
} from '@/lib/nav/context';
import { BulkBar } from './BulkBar';
import { InlineCell } from './InlineEdit';
import { SpocSummaryDialog } from './SpocSummaryDialog';

type Owner = 'me' | 'team' | 'all';
/**
 * CASPA's segment tabs. '' is All. The rules live on the server
 * (spoc.controller.ts segmentWhere) so the cards and the grid can never disagree about them.
 */
type Segment = '' | 'it' | 'nonit' | 'itexp' | 'impl' | 'donor';
const SEGMENTS: { value: Segment; label: string; of: keyof SpocFilterOptions['segments'] }[] = [
  { value: '', label: 'All', of: 'all' },
  { value: 'it', label: 'IT', of: 'it' },
  { value: 'nonit', label: 'Non-IT', of: 'nonit' },
  // CASPA: clients with IT Expenses (tbl_csr.it_expenses) — admins only
  { value: 'itexp', label: 'IT-Expenses', of: 'itexp' },
  { value: 'impl', label: 'Implementor', of: 'impl' },
  { value: 'donor', label: 'Donor', of: 'donor' },
];
type ViewOf = 'spocs' | 'clients';
/** which action pill is active — it filters the SPOC table in place */
type Mark = 'none' | 'premql' | 'mql' | 'sql' | 'call';

const OWNERS: { value: Owner; label: string }[] = [
  { value: 'me', label: 'Mine' },
  { value: 'team', label: 'My team' },
  { value: 'all', label: 'Everyone' },
];

type SortDir = 'asc' | 'desc';
interface Sort {
  by: SpocSort;
  dir: SortDir;
}
const DEFAULT_SORT: Sort = { by: 'createdAt', dir: 'desc' };

const PAGE_SIZES = [25, 50, 100] as const;

/**
 * The whole slice, as it appears in the address bar. Only values that differ from these are
 * written, so a default screen has a bare /workspace URL and a working one reads like
 *   /workspace?owner=all&missing=email&sortBy=firstName&page=3
 *
 * Module level on purpose: useUrlState reads it once, and a default that moves is a bug.
 *   owner / view  '' = not chosen; permission and the ownership probe decide
 *   sel           key of the selection basket (src/lib/nav/context.ts), restored on Back
 */
const WS_DEFAULTS = {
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
  // CASPA's WhatsApp filter: status / message / sent between (see WhatsAppFilter.tsx)
  // CASPA Mail Status chip (E2): fresh | s0…s5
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

/**
 * CASPA's chip row. Its rules, kept exactly:
 *   • several specific gaps AND together ("no email AND no mobile")
 *   • "any gap" is a separate mode — picking it clears the specific ones and vice versa
 *   • picking "has X" clears "no X", and picking "no X" clears "has X"
 *   • "Has email & mobile" toggles both at once (CASPA's data-have-combo)
 */
type GapKey = 'email' | 'phone' | 'linkedin';
interface Chips {
  missing: GapKey[];
  has: GapKey[];
  anyGap: boolean;
  dupEmail: boolean;
  dupMobile: boolean;
}
const NO_CHIPS: Chips = { missing: [], has: [], anyGap: false, dupEmail: false, dupMobile: false };

const chipsActive = (c: Chips) =>
  c.missing.length > 0 || c.has.length > 0 || c.anyGap || c.dupEmail || c.dupMobile;

function toggleGap(c: Chips, side: 'missing' | 'has', key: GapKey): Chips {
  const other = side === 'missing' ? 'has' : 'missing';
  const on = c[side].includes(key);
  return {
    ...c,
    // a specific gap and "any gap" are different questions — never both
    anyGap: on ? c.anyGap : false,
    [side]: on ? c[side].filter(k => k !== key) : [...c[side], key],
    [other]: c[other].filter(k => k !== key),
  } as Chips;
}

/** CASPA's "Has email & mobile" — one chip, both fields */
function toggleHasBoth(c: Chips): Chips {
  const on = c.has.includes('email') && c.has.includes('phone');
  return on
    ? { ...c, has: c.has.filter(k => k !== 'email' && k !== 'phone') }
    : {
        ...c,
        anyGap: false,
        has: Array.from(new Set([...c.has, 'email', 'phone'])) as GapKey[],
        missing: c.missing.filter(k => k !== 'email' && k !== 'phone'),
      };
}

/** CASPA's TOTAL / FILTERED pair — the number you could see, and the number you are seeing */
function Figure2({
  label,
  value,
  loading,
  accent,
}: {
  label: string;
  value?: number;
  loading: boolean;
  accent?: 'primary';
}) {
  return (
    <div className="flex flex-col items-end leading-none">
      {loading ? (
        <Skeleton className="mb-1 h-5 w-14" />
      ) : (
        <span
          className={cn(
            'text-lg font-semibold tabular',
            accent === 'primary' ? 'text-primary' : 'text-foreground'
          )}
        >
          {fmtNumber(value ?? 0)}
        </span>
      )}
      <span className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </span>
    </div>
  );
}

/** CASPA's Worked chips (L16047): clients with / without a worked SPOC, then the SPOCs themselves */
const WORKED_CHIPS = [
  {
    value: 'cyes',
    label: 'Worked clients',
    title:
      'Clients with at least one SPOC worked by sales (call status, comment, task or call history) — shows all their SPOCs',
  },
  {
    value: 'cno',
    label: 'Not worked clients',
    title: 'Clients where no SPOC has been worked yet — shows all their SPOCs',
  },
  {
    value: 'yes',
    label: 'Worked SPOCs',
    title: 'SPOCs worked by sales: a call status, comment, task or call history',
  },
  {
    value: 'no',
    label: 'Not worked SPOCs',
    title: 'SPOCs with no call status, comment, task or call history yet',
  },
] as const;

/** CASPA's Programs (clients) chips: counted over every client in scope, with or without a SPOC */
const PROG_CHIPS = [
  {
    value: 'skilling:has',
    label: 'Has Skilling',
    of: 'withSkilling',
    title: 'Clients with Skilling Programs data — click to filter the table',
  },
  {
    value: 'skilling:no',
    label: 'No Skilling',
    of: 'withoutSkilling',
    title: 'Clients with no Skilling Programs data',
  },
  {
    value: 'placement:has',
    label: 'Has Placement',
    of: 'withPlacement',
    title: 'Clients with Placement Execution data',
  },
  {
    value: 'placement:no',
    label: 'No Placement',
    of: 'withoutPlacement',
    title: 'Clients with no Placement Execution data',
  },
  // SL11 — CASPA's KaaS / TaaS chips: a Tech Stack / Job Stack report on the client
  {
    value: 'tech:has',
    label: 'Has Tech Stack',
    of: 'withTech',
    title: 'Clients with a Tech Stack report on file (Documents tab of the client)',
  },
  {
    value: 'tech:no',
    label: 'No Tech Stack',
    of: 'withoutTech',
    title: 'Clients with no Tech Stack report',
  },
  {
    value: 'job:has',
    label: 'Has Job Stack',
    of: 'withJob',
    title: 'Clients with a Job Stack report on file (Documents tab of the client)',
  },
  {
    value: 'job:no',
    label: 'No Job Stack',
    of: 'withoutJob',
    title: 'Clients with no Job Stack report',
  },
] as const;

/** labels for the "3 filters on" row, in the order they read best */
const FILTER_SUMMARY: { key: keyof FilterValues; label: string }[] = [
  { key: 'industryId', label: 'Industry' },
  { key: 'clientCategoryId', label: 'Category' },
  { key: 'employeeSizeId', label: 'Emp size' },
  { key: 'csrFy', label: 'CSR year' },
  { key: 'groupName', label: 'Group' },
  { key: 'listed', label: 'Listed' },
  { key: 'state', label: 'State' },
  { key: 'district', label: 'District' },
  { key: 'city', label: 'City' },
  { key: 'pincode', label: 'Pincode' },
  { key: 'designation', label: 'Designation' },
  { key: 'seniority', label: 'Seniority' },
  { key: 'roleCategoryId', label: 'Role' },
  { key: 'decisionAuthorityId', label: 'Authority' },
  { key: 'orgTypeId', label: 'Org type' },
  { key: 'revenueBandId', label: 'Revenue' },
  { key: 'sourceId', label: 'Source' },
  { key: 'salesStatusId', label: 'Sales status' },
  { key: 'erp', label: 'ERP' },
  { key: 'handlerId', label: 'SPOC by' },
  { key: 'assignedTo', label: 'Assigned sales' },
  { key: 'callStatus', label: 'Call status' },
  { key: 'modFrom', label: 'Modified from' },
  { key: 'modTo', label: 'Modified to' },
  { key: 'reached', label: 'Reached by' },
  { key: 'csrCategory', label: 'CSR category' },
  { key: 'cState', label: 'Client state' },
  { key: 'cDistrict', label: 'Client district' },
  { key: 'cPincode', label: 'Client pincode' },
  { key: 'cCountry', label: 'Country' },
  { key: 'region', label: 'Region' },
  { key: 'implementingState', label: 'Implementing state' },
  { key: 'subCategory', label: 'Sub category' },
  { key: 'yrIn', label: 'Yr. incorporated' },
  { key: 'technologyType', label: 'Technology type' },
  { key: 'internshipType', label: 'Internship type' },
  { key: 'sector', label: 'Sector' },
  { key: 'subSector', label: 'Sub sector' },
  { key: 'distance', label: 'Distance' },
  { key: 'tech', label: 'Technographics' },
  { key: 'desig', label: 'Designation' },
];

export function CommandView() {
  const { can, isSuperAdmin } = usePermissions();
  const router = useRouter();
  const qc = useQueryClient();
  const { openSpocDialog } = useUi();

  // The screen's state IS the address bar. Back comes home to this exact view, any count can be
  // turned into a link with hrefWith(), and the view can be pasted to a colleague.
  const { state: u, set: setU, hrefWith, href: hereHref } = useUrlState(WS_DEFAULTS);

  // '' = not chosen yet, so the ownership probe below may widen for a new joiner
  const ownerPick = (u.owner || null) as Owner | null;
  const view: ViewOf = (u.view as ViewOf) || (can('spocs.read') ? 'spocs' : 'clients');
  const buId = u.bu;
  const slId = u.sl;
  const mark = u.mark as Mark;
  const seg = u.seg as Segment;
  const limit = u.limit;
  const page = u.page;
  const search = u.q;
  // the chosen spread, falling back to CASPA's default when the URL says nothing
  const colKeys = useMemo(() => (u.cols.length ? u.cols : DEFAULT_COLUMNS), [u.cols]);
  const { hidden: roleHidden } = useHiddenColumns(WS_ACCESS_TABLE); // SL4: columns my role may not see
  const cols = useMemo(
    () => resolveColumns(colKeys).filter(c => !roleHidden.includes(c.key)),
    [colKeys, roleHidden]
  );
  const setCols = (keys: string[]) =>
    setU({
      cols:
        keys.length === DEFAULT_COLUMNS.length && keys.every((k, i) => k === DEFAULT_COLUMNS[i])
          ? []
          : keys,
    });
  // lift the table over the whole window (CASPA parity: full-screen); Esc leaves
  const [tableFull, setTableFull] = useState(false);
  // CASPA's WhatsApp icon on a row: one contact, an approved message
  const [journeyFor, setJourneyFor] = useState<{ id: string; name: string } | null>(null);
  const [historyFor, setHistoryFor] = useState<{ id: string; name: string } | null>(null);
  const [waFor, setWaFor] = useState<{
    id: string;
    name: string;
    designation: string | null;
    client: string;
  } | null>(null);
  useEffect(() => {
    if (!tableFull) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !document.querySelector('[role=dialog][data-state=open],[role=menu]')
      )
        setTableFull(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [tableFull]);
  // drag a column header onto another to reorder the shown columns (CASPA parity: repositioning)
  const reorderCols = (from: string, to: string) => {
    if (from === to) return;
    const next = [...colKeys];
    const fi = next.indexOf(from);
    const ti = next.indexOf(to);
    if (fi < 0 || ti < 0) return;
    next.splice(fi, 1);
    next.splice(ti, 0, from);
    setCols(next);
  };
  // the filter panel reads and writes its own slice of the same URL state
  const filters: FilterValues = useMemo(
    () => ({
      industryId: u.industryId,
      clientCategoryId: u.clientCategoryId,
      employeeSizeId: u.employeeSizeId,
      csrFy: u.csrFy,
      groupName: u.groupName,
      listed: u.listed,
      state: u.state,
      district: u.district,
      city: u.city,
      pincode: u.pincode,
      designation: u.designation,
      seniority: u.seniority,
      roleCategoryId: u.roleCategoryId,
      decisionAuthorityId: u.decisionAuthorityId,
      orgTypeId: u.orgTypeId,
      revenueBandId: u.revenueBandId,
      sourceId: u.sourceId,
      salesStatusId: u.salesStatusId,
      erp: u.erp,
      handlerId: u.handlerId,
      assignedTo: u.assignedTo,
      callStatus: u.callStatus,
      modFrom: u.modFrom,
      modTo: u.modTo,
      reached: u.reached,
      csrCategory: u.csrCategory,
      cState: u.cState,
      cDistrict: u.cDistrict,
      cPincode: u.cPincode,
      cCountry: u.cCountry,
      region: u.region,
      implementingState: u.implementingState,
      subCategory: u.subCategory,
      yrIn: u.yrIn,
      technologyType: u.technologyType,
      internshipType: u.internshipType,
      sector: u.sector,
      subSector: u.subSector,
      distance: u.distance,
      tech: u.tech,
      desig: u.desig,
    }),
    [
      u.industryId,
      u.clientCategoryId,
      u.employeeSizeId,
      u.csrFy,
      u.groupName,
      u.listed,
      u.state,
      u.district,
      u.city,
      u.pincode,
      u.designation,
      u.seniority,
      u.roleCategoryId,
      u.decisionAuthorityId,
      u.orgTypeId,
      u.revenueBandId,
      u.sourceId,
      u.salesStatusId,
      u.erp,
      u.handlerId,
      u.assignedTo,
      u.callStatus,
      u.modFrom,
      u.modTo,
      u.reached,
      u.csrCategory,
      u.cState,
      u.cDistrict,
      u.cPincode,
      u.cCountry,
      u.region,
      u.implementingState,
      u.subCategory,
      u.yrIn,
      u.technologyType,
      u.internshipType,
      u.sector,
      u.subSector,
      u.distance,
      u.tech,
      u.desig,
    ]
  );
  // clearing the developers' priority-designation default is remembered (CASPA's des_all=1)
  const setFilters = (patch: Partial<FilterValues>) =>
    setSlice(prioDefault && patch.desig?.length === 0 ? { ...patch, desAll: '1' } : patch);
  const activeFilters = countActive(filters);

  // ── ticked rows ──
  // A Map, not a Set: the bulk dialogs want names, and after a Back the rows are no longer on
  // screen. It survives paging (ticking is work), and the basket key in the URL is what brings
  // it back. Lazily restored from `?sel=` on first render.
  const [picked, setPicked] = useState<Map<string, BasketRow>>(
    () => new Map(loadSelection(u.sel).map(r => [r.id, r]))
  );
  const [selKey, setSelKey] = useState(u.sel);

  const setPickedRows = (next: Map<string, BasketRow>) => {
    setPicked(next);
    if (next.size === 0) {
      dropSelection(selKey);
      setSelKey('');
      if (u.sel) setU({ sel: '' });
      return;
    }
    // one key for the whole run of ticking, so the URL does not churn on every click
    const key = saveSelection([...next.values()], selKey || undefined);
    if (key !== selKey) setSelKey(key);
    if (u.sel !== key) setU({ sel: key });
  };

  const toggleRow = (s: Spoc) => {
    const next = new Map(picked);
    if (next.has(s.id)) next.delete(s.id);
    else
      next.set(s.id, {
        id: s.id,
        firstName: s.firstName,
        lastName: s.lastName,
        handler: s.handler
          ? { id: s.handler.id, firstName: s.handler.firstName, lastName: s.handler.lastName }
          : null,
      });
    setPickedRows(next);
  };

  /** the header tick: all of THIS page on, or all of this page off */
  const togglePage = (rows: Spoc[]) => {
    const allOn = rows.length > 0 && rows.every(r => picked.has(r.id));
    const next = new Map(picked);
    if (allOn) rows.forEach(r => next.delete(r.id));
    else
      rows.forEach(r =>
        next.set(r.id, {
          id: r.id,
          firstName: r.firstName,
          lastName: r.lastName,
          handler: r.handler
            ? { id: r.handler.id, firstName: r.handler.firstName, lastName: r.handler.lastName }
            : null,
        })
      );
    setPickedRows(next);
  };

  const clearPicked = () => setPickedRows(new Map());
  const pickedIds = useMemo(() => [...picked.keys()], [picked]);

  // each breakdown panel remembers which field it is showing (CASPA's several "SPOCs by …" bars)
  const [brkA, setBrkA] = useState<BrkField>('category');
  const [brkB, setBrkB] = useState<BrkField>('state');
  // "Focus table": fold the stats (pills, chips, cards, breakdowns, charts) away so the
  // table is right there, not pushed down the page. Remembered.
  const [focus, setFocus] = useState(() => {
    try {
      return localStorage.getItem('ws:focus') === '1';
    } catch {
      return false;
    }
  });
  const toggleFocus = () => {
    setFocus(f => {
      try {
        localStorage.setItem('ws:focus', f ? '0' : '1');
      } catch {
        /* not remembered */
      }
      return !f;
    });
  };
  const worked = u.worked;
  const wa = u.wa;
  const prog = u.prog;
  // charts & breakdowns under the cards: folded unless opened (remembered)
  const [insights, setInsights] = useState(() => {
    try {
      return localStorage.getItem('ws:insights') === '1';
    } catch {
      return false;
    }
  });
  const toggleInsights = () => {
    setInsights(f => {
      try {
        localStorage.setItem('ws:insights', f ? '0' : '1');
      } catch {
        /* not remembered */
      }
      return !f;
    });
  };
  const sort: Sort = useMemo(
    () => ({ by: u.sortBy as SpocSort, dir: u.sortDir as SortDir }),
    [u.sortBy, u.sortDir]
  );
  // the SPOC grid's own state — page, page size, order, columns, row height — kept per user like
  // every other table (the shared DataTable, 24 Dec); the slice itself stays in the URL above
  const grid = useTableState('dashboard-spocs', [], {
    syncUrl: false,
    sort: u.sortBy ? { id: u.sortBy, desc: u.sortDir === 'desc' } : null,
    limit: 50,
  });
  const chips: Chips = useMemo(
    () => ({
      missing: u.missing as GapKey[],
      has: u.has as GapKey[],
      anyGap: u.anyGap,
      dupEmail: u.dupEmail,
      dupMobile: u.dupMobile,
    }),
    [u.missing, u.has, u.anyGap, u.dupEmail, u.dupMobile]
  );

  // Page 7 of a slice you just changed means nothing, so every filter change goes back to page 1.
  // One call per change: two setU() in a row would both build from the same URL and the second
  // would drop the first.
  const setSlice = (patch: Partial<typeof WS_DEFAULTS>) => setU({ ...patch, page: 1 });
  const setPage = (p: number) => setU({ page: Math.max(1, p) });
  const setOwner = (o: Owner) => setSlice({ owner: o });
  const setBuId = (v: string | null) => setSlice({ bu: v });
  const setSlId = (v: string | null) => setSlice({ sl: v });
  const setMark = (m: Mark) => setSlice({ mark: m });
  const setLimit = (n: number) => setSlice({ limit: n });
  /** a one-of chip: clicking the active one turns it off */
  const pick = <K extends 'worked' | 'wa'>(k: K, v: string) =>
    setSlice({ [k]: u[k] === v ? '' : v } as Partial<typeof WS_DEFAULTS>);
  /** one state per programme (CASPA): Has Skilling replaces No Skilling; clicking it again clears */
  const toggleProg = (v: string) => {
    const key = v.split(':')[0];
    const rest = prog.filter(p => p.split(':')[0] !== key);
    setSlice({ prog: prog.includes(v) ? rest : [...rest, v] });
  };
  const setChips = (next: Chips | ((c: Chips) => Chips)) => {
    const c = typeof next === 'function' ? next(chips) : next;
    setSlice({
      missing: c.missing,
      has: c.has,
      anyGap: c.anyGap,
      dupEmail: c.dupEmail,
      dupMobile: c.dupMobile,
    });
  };

  // the quick filters that are on, as removable chips beside the Quick filters button
  const GAP_NAME: Record<GapKey, string> = {
    email: 'email',
    phone: 'mobile',
    linkedin: 'LinkedIn',
  };
  const quickOn: { label: string; clear: () => void }[] = [
    ...chips.missing.map(k => ({
      label: `No ${GAP_NAME[k]}`,
      clear: () => setChips(c => toggleGap(c, 'missing', k)),
    })),
    ...chips.has.map(k => ({
      label: `Has ${GAP_NAME[k]}`,
      clear: () => setChips(c => toggleGap(c, 'has', k)),
    })),
    ...(chips.anyGap
      ? [{ label: 'Any gap', clear: () => setChips(c => ({ ...c, anyGap: false })) }]
      : []),
    ...(chips.dupEmail
      ? [{ label: 'Duplicate email', clear: () => setChips(c => ({ ...c, dupEmail: false })) }]
      : []),
    ...(chips.dupMobile
      ? [{ label: 'Repeated mobile', clear: () => setChips(c => ({ ...c, dupMobile: false })) }]
      : []),
    ...(worked
      ? [
          {
            label: WORKED_CHIPS.find(c => c.value === worked)?.label ?? 'Worked',
            clear: () => setSlice({ worked: '' }),
          },
        ]
      : []),
    ...(wa
      ? [
          {
            label: wa === 'sent' ? 'WhatsApp sent' : 'WhatsApp not sent',
            clear: () => setSlice({ wa: '' }),
          },
        ]
      : []),
    ...prog.map(v => ({
      label: PROG_CHIPS.find(c => c.value === v)?.label ?? v,
      clear: () => toggleProg(v),
    })),
  ];

  // the box types locally and the URL catches up, so a keystroke is not a history write
  const [text, setText] = useState(u.q);
  const pushSearch = useDebouncedCallback((v: string) => setSlice({ q: v.trim() }), 300);
  const onSearch = (v: string) => {
    setText(v);
    pushSearch(v);
  };

  const bus = useMasters('business-units').data ?? [];
  const sls = useMasters('service-lines').data ?? [];

  // CASPA (L17921): for developers (usertype 35) on the Enterprise BU (= sift's CSR, L935) or none —
  // the Designation filter starts on "Priority designations (P1–P4)". Only a default: they can
  // untick it, tick others beside it, or clear it (then desAll=1 keeps it cleared).
  const { user } = useAuth();
  const buName = buId ? bus.find(b => b.id === buId)?.name : undefined;
  const prioDefault = user?.caspaUserType === 35 && (!buId || buName === 'CSR');
  // CASPA: the id upload is for admins and usertype 35 only
  const canIdList = isSuperAdmin || user?.caspaUserType === 35;
  useEffect(() => {
    if (prioDefault && !u.desig.length && !u.desAll) setU({ desig: [DES_PRIORITY_TOKEN] });
  }, [prioDefault, u.desig.length, u.desAll, setU]);

  const canClients = can('clients.read');
  const canSpocs = can('spocs.read');

  // one cached request already serving the filter dropdowns; TOTAL and the tab sizes ride along
  const scope = useQuery({
    queryKey: ['spocs', 'filter-options'],
    queryFn: () => spocsApi.filterOptions(),
    staleTime: 10 * 60 * 1000,
    enabled: canSpocs,
  });

  // A lead, an admin or a new joiner owns nothing yet, so "Mine" would open on a screen of zeros
  // and the whole CRM would read as empty. Ask once — unfiltered, always for "me" — whether this
  // person owns anything at all, and start on Everyone if they do not.
  //
  // Derived, not set from an effect: setting owner inside an effect that watches the summary it
  // feeds is a cascading render and a circular dependency. Probing "me" separately breaks the
  // cycle, and while no filters are set it shares a cache entry with the summary below, so the
  // common case costs no extra request.
  const ownProbe = useQuery({
    queryKey: ['coverage', 'summary', { owner: 'me' }],
    queryFn: () => coverageApi.summary({ owner: 'me' }),
    enabled: canClients && ownerPick === null && !isSuperAdmin,
  });
  const ownsNothing =
    ownProbe.isSuccess &&
    (ownProbe.data.clients.total ?? 0) === 0 &&
    (ownProbe.data.spocs.total ?? 0) === 0;

  /** a choice always wins; a super admin starts on Everyone; otherwise the probe decides */
  const owner: Owner = ownerPick ?? (isSuperAdmin || ownsNothing ? 'all' : 'me');

  // ── records: the SPOC slice (owner + BU + SL + the active pill) ──
  const spocParams = useMemo(
    () => ({
      handledBy: owner === 'all' ? undefined : owner,
      businessUnitId: buId || undefined,
      serviceLineId: slId || undefined,
      leadStage:
        mark === 'premql' ? 'PRE_MQL' : mark === 'mql' ? 'MQL' : mark === 'sql' ? 'SQL' : undefined,
      callPriority: mark === 'call' ? 'true' : undefined,
      // chips: `any` is its own mode, so it replaces the specific gaps
      // the API takes these as CSV (validator.ts `csv()` splits on commas)
      missing: chips.anyGap ? 'any' : chips.missing.length ? chips.missing.join(',') : undefined,
      has: chips.has.length ? chips.has.join(',') : undefined,
      duplicateEmail: chips.dupEmail ? 'true' : undefined,
      duplicateMobile: chips.dupMobile ? 'true' : undefined,
      worked: worked || undefined,
      wa: wa || undefined,
      prog: prog.length ? prog.join(',') : undefined,
      segment: seg || undefined,
      idset: u.idset || undefined,
      mailStage: u.mailStage || undefined,
      waSt: u.waSt || undefined,
      waM: u.waM || undefined,
      waDf: u.waDf || undefined,
      waDt: u.waDt || undefined,
      // the panel's fields: arrays go as CSV, blanks are left out entirely
      ...Object.fromEntries(
        Object.entries(filters)
          .map(([k, v]) => [
            k,
            Array.isArray(v) ? (v.length ? v.join(',') : undefined) : v || undefined,
          ])
          .filter(([, v]) => v !== undefined)
      ),
      search: search || undefined,
      page: grid.state.page,
      limit: grid.state.limit,
      sortBy: grid.state.sort?.id,
      sortDir: grid.state.sort ? (grid.state.sort.desc ? 'desc' : 'asc') : undefined,
    }),
    [
      owner,
      buId,
      slId,
      mark,
      search,
      chips,
      worked,
      wa,
      prog,
      seg,
      u.idset,
      u.mailStage,
      u.waSt,
      u.waM,
      u.waDf,
      u.waDt,
      filters,
      grid.state.page,
      grid.state.limit,
      grid.state.sort,
    ]
  );
  // CASPA's WhatsApp filter: hidden until "💬 WhatsApp filter", open while any of it is set
  const [waOpen, setWaOpen] = useState(false);
  const waValue: WaFilterValue = { waSt: u.waSt, waM: u.waM, waDf: u.waDf, waDt: u.waDt };
  const showWaRow = waOpen || waFilterOn(waValue);

  // what the filter panel's facets narrow by: the same slice, without paging or order
  const facetParams = useMemo(() => {
    const rest: Record<string, unknown> = { ...spocParams };
    for (const k of ['page', 'limit', 'sortBy', 'sortDir']) delete rest[k];
    return rest;
  }, [spocParams]);
  // a new slice starts the grid at page 1 (and its scroll list over)
  const sliceKey = JSON.stringify(facetParams);
  const lastSlice = useRef(sliceKey);
  const gridActions = grid.actions;
  useEffect(() => {
    if (lastSlice.current === sliceKey) return;
    lastSlice.current = sliceKey;
    gridActions.setPage(1);
  }, [sliceKey, gridActions]);
  const spocList = spocHooks.useList(spocParams, { enabled: view === 'spocs' && canSpocs });
  const [exporting, setExporting] = useState(false);
  const [coverage, setCoverage] = useState(false);
  const [csrList, setCsrList] = useState(false);
  const [assignedRep, setAssignedRep] = useState(false);
  const [mailStatusOpen, setMailStatusOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [senderOpen, setSenderOpen] = useState(false);
  const [savedTplOpen, setSavedTplOpen] = useState(false);
  // the Filters dialog — a "filters on" chip opens it scrolled to that filter
  const [filterDlg, setFilterDlg] = useState<{ open: boolean; focus: string | null }>({
    open: false,
    focus: null,
  });
  // E1 📣 Campaigns hub (CASPA campaignOverlay). ?hub=wa-approvals (the 🔔 waiting popup) opens it on 💬 WhatsApp → ✅ Approvals
  const hubReq = useSearchParams().get('hub');
  const [hubOpen, setHubOpen] = useState(hubReq === 'wa-approvals');
  const [hubWa, setHubWa] = useState<'approvals' | undefined>(
    hubReq === 'wa-approvals' ? 'approvals' : undefined
  );
  const [hubReqSeen, setHubReqSeen] = useState(hubReq);
  if (hubReq !== hubReqSeen) {
    setHubReqSeen(hubReq);
    if (hubReq === 'wa-approvals') {
      setHubWa('approvals');
      setHubOpen(true);
    }
  }
  // E4 Create & Assign: open on its own, or with the SPOCs ticked in Saved Templates
  const [createOpen, setCreateOpen] = useState<
    { spocIds: string[]; category: string } | true | null
  >(null);
  // CASPA warms the SPOC Activity figures in the background when the dashboard opens, so the
  // 📋 SPOC Activity page then loads from its 15-minute cache
  useEffect(() => {
    const t = setTimeout(() => void spocActivityApi.get({}).catch(() => {}), 4000);
    return () => clearTimeout(t);
  }, []);

  // ── records: CASPA "Summary" — the SAME SPOC slice, grouped by client ──
  const [csort, setCsort] = useState<{ by: ClientSummarySort; dir: 'asc' | 'desc' }>({
    by: 'spocs',
    dir: 'desc',
  });
  const clientSumParams = useMemo(() => {
    const { sortBy: _b, sortDir: _d, ...rest } = spocParams;
    void _b;
    void _d;
    return { ...rest, sortBy: csort.by, sortDir: csort.dir };
  }, [spocParams, csort]);
  const clientList = useQuery({
    queryKey: ['spocs', 'client-summary', clientSumParams],
    queryFn: () => spocsApi.clientSummary(clientSumParams),
    enabled: view === 'clients' && canSpocs,
    placeholderData: keepPreviousData,
  });
  const onClientSort = (by: ClientSummarySort) =>
    setCsort(c => ({
      by,
      dir: c.by === by ? (c.dir === 'asc' ? 'desc' : 'asc') : TEXT_SORTS.has(by) ? 'asc' : 'desc',
    }));

  // the breakdown cards count the same slice the roster shows (CASPA with_stats)
  const drillParams = useMemo(() => {
    const { page: _p, limit: _l, sortBy: _b, sortDir: _d, ...rest } = spocParams;
    void _p;
    void _l;
    void _b;
    void _d;
    return rest;
  }, [spocParams]);

  // EVERY filter on the screen, for the cards, chips, pills and mini charts: the panel, the
  // chips, the pills, WhatsApp, ID lists, search — whatever narrows the grid narrows them, so a
  // number never counts rows the grid does not show. Sent as one query string read with the SPOC
  // list's rules (the list's `state` is the SPOC's; the cards' own `state` is the client's).
  // Owner, BU, SL and the segment tab go as the cards' own parameters, as before.
  const filterQs = useMemo(() => {
    const {
      handledBy: _o,
      businessUnitId: _b,
      serviceLineId: _s,
      segment: _g,
      ...rest
    } = drillParams as Record<string, unknown>;
    void _o;
    void _b;
    void _s;
    void _g;
    return new URLSearchParams(
      Object.entries(rest).flatMap(([k, v]) =>
        v === undefined || v === null || v === '' ? [] : [[k, String(v)]]
      )
    ).toString();
  }, [drillParams]);

  // cards + the funnel counts behind the pills — same owner / BU / SL slice, and every filter
  const summaryParams = useMemo(
    () => ({
      f: filterQs || undefined,
      owner,
      businessUnitId: buId || undefined,
      serviceLineId: slId || undefined,
      // (search rides in f, with the grid's meaning: person, e-mail or client)
      // the cards narrow with the grid; a card reading 47,619 above an IT-only grid is a lie
      segment: seg || undefined,
    }),
    [filterQs, owner, buId, slId, seg]
  );

  const [spocSummaryOpen, setSpocSummaryOpen] = useState(false);
  const summary = useQuery({
    queryKey: ['coverage', 'summary', summaryParams],
    queryFn: () => coverageApi.summary(summaryParams),
    enabled: canClients,
  });
  // the charts row — tenant-wide trends, so no scope params (see getCoverageTrends)
  const trends = useQuery({
    queryKey: ['coverage', 'trends'],
    queryFn: () => coverageApi.trends(),
    enabled: canClients,
  });
  const d = summary.data;

  // the segment tabs show the whole scope (filter-options) until anything narrows the list —
  // owner, BU, SL, panel, chips, pills, search — then they count under every filter but the tab
  const segParams = useMemo(() => {
    const { segment: _s, ...rest } = drillParams;
    void _s;
    return rest;
  }, [drillParams]);
  const segFiltered = !!filterQs || !!buId || !!slId || owner !== 'all';
  const segCounts = useQuery({
    queryKey: ['spocs', 'segments', segParams],
    queryFn: () => spocsApi.segments(segParams),
    enabled: canSpocs && segFiltered,
    placeholderData: keepPreviousData,
  });

  const list = view === 'spocs' ? spocList : clientList;
  const total = (view === 'spocs' ? spocList.data?.meta.total : clientList.data?.meta.total) ?? 0;
  const shown = (view === 'spocs' ? spocList.data?.data.length : clientList.data?.rows.length) ?? 0;
  const pages = Math.max(
    1,
    (view === 'spocs' ? spocList.data?.meta.pages : clientList.data?.meta.pages) ?? 1
  );

  const toggle = (m: Mark) => setMark(mark === m ? 'none' : m);
  const onSort = (key: SpocSort) =>
    setSlice({ sortBy: key, sortDir: sort.by === key && sort.dir === 'asc' ? 'desc' : 'asc' });
  const slice = [buId && `businessUnitId=${buId}`, slId && `serviceLineId=${slId}`]
    .filter(Boolean)
    .join('&');

  // mutate a lead / key-account from a row, then refresh the counts and both lists
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['coverage'] });
    void qc.invalidateQueries({ queryKey: spocHooks.keys.all });
  };
  const setLead = async (
    id: string,
    body: { stage?: LeadStage; callPriority?: boolean },
    msg: string
  ) => {
    try {
      await spocsApi.setLead(id, body);
      refresh();
      toast.success(msg);
    } catch {
      toast.error('Could not update the lead');
    }
  };
  const star = async (s: Spoc) => {
    try {
      await spocsApi.toggleKeyAccount(s.id);
      refresh();
      toast.success(s.keyAccountUser ? 'Removed from key accounts' : 'Marked key account');
    } catch {
      toast.error('Could not update');
    }
  };

  // ── the row actions, defined once — shown on the "⋯" button AND the right-click ──
  const spocMenu: RowMenu<Spoc> = s => [
    { label: 'Open SPOC', icon: Eye, onSelect: () => router.push(`/spocs/${s.id}`) },
    {
      label: 'Open client',
      icon: Building2,
      onSelect: () => router.push(`/clients/${s.client.id}`),
    },
    {
      label: 'Lead journey',
      icon: Route,
      onSelect: () =>
        setJourneyFor({ id: s.id, name: `${s.firstName} ${s.lastName ?? ''}`.trim() }),
    },
    {
      label: 'Client & SPOC history',
      icon: History,
      onSelect: () => setHistoryFor({ id: s.client.id, name: s.client.name }),
    },
    can('spocs.update') &&
      !!s.phone && {
        label: 'Send WhatsApp',
        icon: MessageCircle,
        onSelect: () =>
          setWaFor({
            id: s.id,
            name: s.firstName,
            designation: s.designation ?? null,
            client: s.client.name,
          }),
      },
    can('spocs.update') && {
      label: 'Mark Pre-MQL',
      icon: Target,
      separatorBefore: true,
      onSelect: () => void setLead(s.id, { stage: 'PRE_MQL' }, 'Marked Pre-MQL'),
    },
    can('spocs.update') && {
      label: 'Mark MQL',
      icon: Target,
      onSelect: () => void setLead(s.id, { stage: 'MQL' }, 'Marked MQL'),
    },
    can('spocs.update') && {
      label: 'Mark SQL',
      icon: TrendingUp,
      onSelect: () => void setLead(s.id, { stage: 'SQL' }, 'Marked SQL'),
    },
    can('spocs.update') && {
      label: s.callPriority ? 'Clear call-today' : 'Flag to call today',
      icon: Phone,
      onSelect: () => void setLead(s.id, { callPriority: !s.callPriority }, 'Call flag updated'),
    },
    can('spocs.update') &&
      s.leadStage !== 'NONE' && {
        label: 'Clear lead stage',
        onSelect: () => void setLead(s.id, { stage: 'NONE' }, 'Lead stage cleared'),
      },
    can('spocs.update') && {
      label: s.keyAccountUser ? 'Unstar key account' : 'Star key account',
      icon: Star,
      separatorBefore: true,
      onSelect: () => void star(s),
    },
    {
      label: 'Campaign messages',
      icon: History,
      onSelect: () => router.push(`/spocs/${s.id}#messages`),
    },
    can('outreach.manage') && {
      label: 'New campaign for client',
      icon: Megaphone,
      onSelect: () => router.push(`/campaigns/new?clientId=${s.client.id}`),
    },
    can('spocs.create') && {
      label: 'Add another SPOC here',
      icon: UserPlus,
      onSelect: () => openSpocDialog({ clientId: s.client.id }),
    },
  ];
  // the row's ⋯ menu reads the latest menu (it closes over this render's state)
  const spocMenuRef = useRef(spocMenu);
  useEffect(() => {
    spocMenuRef.current = spocMenu;
  });
  const canEditSpocs = can('spocs.update');
  const gridColumns = useMemo(
    () =>
      spocGridColumns({
        canEdit: canEditSpocs,
        isSuperAdmin,
        roleHidden,
        // an edit can move a gap chip (a blank e-mail just got filled), so the counts are
        // refreshed — never the list, which InlineCell patches in place (page and ticks survive)
        onEdited: () => void qc.invalidateQueries({ queryKey: ['coverage'] }),
        actions: s => (
          <RowActionsButton
            items={menuItems(spocMenuRef.current, s)}
            label={[s.firstName, s.lastName].filter(Boolean).join(' ')}
          />
        ),
      }),
    [canEditSpocs, isSuperAdmin, roleHidden, qc]
  );
  // the dashboard's basket keeps the ticks (survives paging and Back; its bar acts on them)
  const basketOf = (r: Spoc): BasketRow => ({
    id: r.id,
    firstName: r.firstName,
    lastName: r.lastName,
    handler: r.handler
      ? { id: r.handler.id, firstName: r.handler.firstName, lastName: r.handler.lastName }
      : null,
  });
  const gridSelection = {
    isSelected: (id: string) => picked.has(id),
    count: picked.size,
    onChange: (rows: Spoc[], on: boolean) => {
      const next = new Map(picked);
      for (const r of rows) {
        if (on) next.set(r.id, basketOf(r));
        else next.delete(r.id);
      }
      setPickedRows(next);
    },
  };

  const clientMenu: RowMenu<ClientSummaryRow> = c => [
    { label: 'Open client', icon: Eye, onSelect: () => router.push(`/clients/${c.id}`) },
    can('spocs.create') && {
      label: 'Add SPOC',
      icon: UserPlus,
      onSelect: () => openSpocDialog({ clientId: c.id }),
    },
    can('outreach.manage') && {
      label: 'New campaign',
      icon: Megaphone,
      onSelect: () => router.push(`/campaigns/new?clientId=${c.id}`),
    },
    can('clients.update') && {
      label: 'Edit',
      icon: Pencil,
      separatorBefore: true,
      onSelect: () => router.push(`/clients/${c.id}?edit=1`),
    },
  ];

  // the buttons over the records (both views)
  const tableActions = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {view === 'spocs' && can('spocs.export') && (
        <Button
          variant="outline"
          size="sm"
          disabled={exporting || !total}
          title={
            total > 50_000
              ? 'Exports the first 50,000 rows of this slice'
              : 'Every row of this slice, as CSV (opens in Excel)'
          }
          onClick={async () => {
            setExporting(true);
            try {
              const { page: _p, limit: _l, ...rest } = spocParams;
              void _p;
              void _l;
              await spocsApi.exportCsv(rest);
              toast.success(`Exported ${fmtNumber(Math.min(total, 50_000))} SPOCs`);
            } catch (e) {
              toast.error(e instanceof Error ? e.message : 'Export failed');
            } finally {
              setExporting(false);
            }
          }}
        >
          <Download /> {exporting ? 'Exporting…' : 'Export'}
        </Button>
      )}
      {/* CASPA's campaign + report buttons, folded into two menus (24 Dec declutter) */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm">
            <Megaphone /> Campaigns <ChevronDown className="opacity-70" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuItem onSelect={() => setHubOpen(true)}>
            <Megaphone /> All campaign panes
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setCreateOpen(true)}>
            <Plus /> Create campaign
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setHistoryOpen(true)}>
            <History /> Campaign history
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setMailStatusOpen(true)}>
            <MailCheck /> Mail status & coverage
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setSenderOpen(true)}>
            <Send /> Sender report
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setSavedTplOpen(true)}>
            <FileStack /> Saved templates
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/campaign-approvals">
              <CheckCheck /> Campaign approvals
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm">
            <BarChart3 /> Reports <ChevronDown className="opacity-70" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuItem asChild>
            <Link href="/spoc-activity">
              <Activity /> SPOC activity
            </Link>
          </DropdownMenuItem>
          {(isSuperAdmin || user?.caspaUserType === 8) && (
            <DropdownMenuItem asChild>
              <Link href="/sales-review">
                <TrendingUp /> Sales report
              </Link>
            </DropdownMenuItem>
          )}
          {(isSuperAdmin || can('clients.assign')) && (
            <DropdownMenuItem onSelect={() => setAssignedRep(true)}>
              <Compass /> Assigned report
            </DropdownMenuItem>
          )}
          {can('client_financials.read') && (
            <DropdownMenuItem onSelect={() => setCsrList(true)}>
              <IndianRupee /> CSR spent list
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {view === 'clients' && can('spocs.export') && (
        <Button
          variant="outline"
          size="sm"
          disabled={exporting || !total}
          title="CASPA Export Summary: every client of this slice, in this order, as CSV"
          onClick={async () => {
            setExporting(true);
            try {
              const { page: _p, limit: _l, ...rest } = clientSumParams;
              void _p;
              void _l;
              await spocsApi.exportClientSummary(rest);
              toast.success(`Exported ${fmtNumber(total)} clients`);
            } catch (e) {
              toast.error(e instanceof Error ? e.message : 'Export failed');
            } finally {
              setExporting(false);
            }
          }}
        >
          <Download /> {exporting ? 'Exporting…' : 'Export summary'}
        </Button>
      )}
      {view === 'clients' && (
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => setTableFull(f => !f)}
          aria-label={tableFull ? 'Exit full screen' : 'Full screen'}
          title={tableFull ? 'Exit full screen (Esc)' : 'Full screen'}
        >
          {tableFull ? <Minimize2 /> : <Maximize2 />}
        </Button>
      )}
    </div>
  );

  return (
    // the whole slice scrolls (the stats above can be tall); the table takes its natural
    // height and its header sticks to the top of this scroll area
    // overflow-x-hidden: a wide table must scroll inside its own box, never drag the cards with it
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto">
      {/* ── toolbar: records view · who · unit · line · search ── */}
      <div className="flex flex-wrap items-center gap-2" {...tourTarget('ws-toolbar')}>
        <Segmented
          value={view}
          onChange={v =>
            // the Clients view is CASPA's Summary of the same slice, so every filter carries over
            setSlice({ view: v })
          }
          options={[
            { value: 'spocs', label: 'SPOCs' },
            { value: 'clients', label: 'Clients' },
          ]}
        />
        <Segmented value={owner} onChange={setOwner} options={OWNERS} />
        <Combobox
          value={buId}
          onChange={setBuId}
          options={bus.filter(b => b.isActive).map(b => ({ value: b.id, label: b.name }))}
          placeholder="All business units"
          clearable
          className="w-40"
        />
        <Combobox
          value={slId}
          onChange={setSlId}
          options={sls.filter(s => s.isActive).map(s => ({ value: s.id, label: s.name }))}
          placeholder="All service lines"
          clearable
          className="w-40"
        />
        <div className="relative min-w-40 flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={text}
            onChange={e => onSearch(e.target.value)}
            placeholder={view === 'spocs' ? 'Search name, client…' : 'Search client…'}
            aria-label="Search"
            className="h-9 pl-8"
          />
        </div>
        <FilterPanel
          value={filters}
          onChange={setFilters}
          params={facetParams}
          open={filterDlg.open}
          onOpenChange={open => setFilterDlg(d => ({ ...d, open, ...(!open && { focus: null }) }))}
          focusKey={filterDlg.focus}
          idList={
            canIdList ? (
              <IdListFilter value={u.idset} onChange={idset => setSlice({ idset })} />
            ) : undefined
          }
        />
        <SavedViews current={u} onApply={setU} />
        <Button
          variant={focus ? 'default' : 'outline'}
          size="sm"
          onClick={toggleFocus}
          title={
            focus
              ? 'Show the cards, breakdowns and charts again'
              : 'Hide everything above — bring the table up'
          }
        >
          {focus ? <PanelTopOpen /> : <PanelTopClose />}
          {focus ? 'Show stats' : 'Focus table'}
        </Button>
      </div>

      {/* ── what the panel is currently narrowing to, and the way out of it ── */}
      {(activeFilters > 0 || !!u.idset || !!u.mailStage) && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">
            {activeFilters + (u.idset ? 1 : 0) + (u.mailStage ? 1 : 0)} filter
            {activeFilters + (u.idset ? 1 : 0) + (u.mailStage ? 1 : 0) === 1 ? '' : 's'} on
          </span>
          {FILTER_SUMMARY.map(({ key, label }) => {
            const v = filters[key];
            const n = Array.isArray(v) ? v.length : v ? 1 : 0;
            if (!n) return null;
            // ids say nothing to a person — show values only when they are words
            const words = (Array.isArray(v) ? v : [v]).map(x =>
              String(x) === DES_PRIORITY_TOKEN
                ? 'Priority designations'
                : decodeURIComponent(String(x)).replace(/^[A-Z]+:/, '')
            );
            const readable = !words.some(w => /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(w));
            const shown = readable
              ? `: ${words[0]}${n > 1 ? ` +${n - 1}` : ''}`
              : n > 1
                ? ` ×${n}`
                : '';
            return (
              <span
                key={key}
                className="inline-flex items-center rounded-full border border-primary/30 bg-primary/5 font-medium"
              >
                <button
                  type="button"
                  onClick={() => setFilterDlg({ open: true, focus: key })}
                  className="max-w-72 truncate rounded-l-full py-0.5 pr-1 pl-2.5 hover:bg-primary/10"
                  title={`${label}${readable ? `: ${words.join(', ')}` : ''} — click to change`}
                >
                  {label}
                  {shown}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFilters({ [key]: Array.isArray(v) ? [] : '' } as Partial<FilterValues>)
                  }
                  className="rounded-r-full py-0.5 pr-2 pl-1 hover:bg-primary/10"
                  aria-label={`Remove the ${label.toLowerCase()} filter`}
                  title={`Remove the ${label.toLowerCase()} filter`}
                >
                  <X className="size-3 opacity-60" />
                </button>
              </span>
            );
          })}
          <IdListFilter compact value={u.idset} onChange={idset => setSlice({ idset })} />
          {u.mailStage && (
            <button
              type="button"
              onClick={() => setSlice({ mailStage: '' })}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 font-medium hover:bg-muted/60"
              title="Remove the mail-status filter"
            >
              Mail status: {mailStageLabel(u.mailStage)}
              <X className="size-3 opacity-60" />
            </button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              setSlice({
                ...EMPTY_FILTERS,
                idset: '',
                mailStage: '',
                ...(prioDefault && { desAll: '1' }),
              })
            }
          >
            Clear filters
          </Button>
        </div>
      )}

      {/* ── CASPA's segment tabs, and the TOTAL / FILTERED pair beside them ── */}
      {
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Segment">
            {SEGMENTS.filter(t => t.value !== 'itexp' || isSuperAdmin).map(t => {
              const n = segFiltered ? segCounts.data?.[t.of] : scope.data?.segments[t.of];
              // a tab with nothing behind it is shown, not hidden: people ask where it went.
              // CASPA does the same with its IMPL_AVAILABLE / ITEXP_AVAILABLE flags.
              const empty =
                (segFiltered ? segCounts.isSuccess : scope.isSuccess) && n === 0 && t.value !== '';
              return (
                <button
                  key={t.value || 'all'}
                  type="button"
                  disabled={empty}
                  onClick={() => setSlice({ seg: t.value })}
                  data-active={seg === t.value}
                  title={
                    empty
                      ? `No SPOCs are marked ${t.label.toLowerCase()} — the CSR role did not come across in the migration`
                      : undefined
                  }
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                    'hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                    'data-[active=true]:border-primary data-[active=true]:bg-primary data-[active=true]:text-primary-foreground',
                    empty && 'cursor-not-allowed opacity-40 hover:bg-transparent'
                  )}
                >
                  {t.label}
                  {n !== undefined && <span className="tabular opacity-70">{fmtNumber(n)}</span>}
                </button>
              );
            })}
          </div>

          {/* CASPA leads with these two numbers: what you could see, and what you are seeing */}
          <div className="ml-auto flex items-center gap-4">
            <Figure2 label="Total" value={scope.data?.total} loading={scope.isLoading} />
            <Figure2
              label="Filtered"
              value={total}
              loading={list.isLoading}
              accent={
                scope.data !== undefined && total !== scope.data.total ? 'primary' : undefined
              }
            />
          </div>
        </div>
      }

      {!focus && (
        <>
          {/* ── action pills: funnel filters (live counts) + the CASPA surfaces ── */}
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Work this slice"
            {...tourTarget('ws-pills')}
          >
            <Pill
              label={owner === 'me' ? 'My call priority' : 'Call priority'}
              icon={Phone}
              count={d?.funnel.callPriority}
              loading={summary.isLoading}
              active={mark === 'call'}
              onClick={() => toggle('call')}
              tone="warning"
            />
            <Pill
              label={owner === 'me' ? 'My Pre-MQL' : 'Pre-MQL'}
              icon={Target}
              count={d?.funnel.preMql}
              loading={summary.isLoading}
              active={mark === 'premql'}
              onClick={() => toggle('premql')}
              tone="info"
            />
            <Pill
              label={owner === 'me' ? 'My MQL' : 'MQL'}
              icon={Target}
              count={d?.funnel.mql}
              loading={summary.isLoading}
              active={mark === 'mql'}
              onClick={() => toggle('mql')}
              tone="info"
            />
            <Pill
              label={owner === 'me' ? 'My SQL' : 'SQL'}
              icon={TrendingUp}
              count={d?.funnel.sql}
              loading={summary.isLoading}
              active={mark === 'sql'}
              onClick={() => toggle('sql')}
              tone="success"
            />
            {mark !== 'none' && (
              <Button variant="ghost" size="sm" onClick={() => setMark('none')}>
                Clear filter
              </Button>
            )}

            <span className="mx-1 h-5 w-px bg-border" aria-hidden />

            {/* quick filters: CASPA's two chip rows (data gaps · worked · programmes · duplicates),
                folded into one button on 24 Dec — the page was rows of chips before the table */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant={quickOn.length ? 'secondary' : 'outline'}
                  size="sm"
                  title="Missing / has e-mail · mobile · LinkedIn, worked or not, programmes, duplicates, WhatsApp"
                >
                  <Zap /> Quick filters
                  {quickOn.length > 0 && (
                    <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground tabular">
                      {quickOn.length}
                    </span>
                  )}
                  <ChevronDown className="opacity-60" />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="flex w-[min(880px,calc(100vw-2rem))] flex-col gap-3 p-3"
              >
                {/* ── CASPA's chip row: data gaps, with live counts ── */}
                {
                  <div
                    className="flex flex-wrap items-center gap-1.5"
                    role="group"
                    aria-label="Filter by data gaps"
                  >
                    <span className="text-xs font-medium text-muted-foreground">Missing</span>
                    <Chip
                      label="No email"
                      count={d?.reach.noEmail}
                      loading={summary.isLoading}
                      active={chips.missing.includes('email')}
                      onClick={() => setChips(c => toggleGap(c, 'missing', 'email'))}
                      tone="danger"
                    />
                    <Chip
                      label="No mobile"
                      count={d?.reach.noMobile}
                      loading={summary.isLoading}
                      active={chips.missing.includes('phone')}
                      onClick={() => setChips(c => toggleGap(c, 'missing', 'phone'))}
                      tone="danger"
                    />
                    <Chip
                      label="No LinkedIn"
                      count={d?.reach.noLinkedin}
                      loading={summary.isLoading}
                      active={chips.missing.includes('linkedin')}
                      onClick={() => setChips(c => toggleGap(c, 'missing', 'linkedin'))}
                      tone="danger"
                    />
                    <Chip
                      label="Any gap"
                      count={d?.reach.anyGap}
                      loading={summary.isLoading}
                      active={chips.anyGap}
                      onClick={() =>
                        setChips(c => ({
                          ...NO_CHIPS,
                          dupEmail: c.dupEmail,
                          dupMobile: c.dupMobile,
                          anyGap: !c.anyGap,
                        }))
                      }
                      tone="danger"
                    />

                    <span className="mx-1 h-4 w-px bg-border" aria-hidden />
                    <span className="text-xs font-medium text-muted-foreground">Has</span>
                    <Chip
                      label="Email"
                      count={d?.reach.email}
                      loading={summary.isLoading}
                      active={chips.has.includes('email')}
                      onClick={() => setChips(c => toggleGap(c, 'has', 'email'))}
                      tone="success"
                    />
                    <Chip
                      label="Mobile"
                      count={d?.reach.mobile}
                      loading={summary.isLoading}
                      active={chips.has.includes('phone')}
                      onClick={() => setChips(c => toggleGap(c, 'has', 'phone'))}
                      tone="success"
                    />
                    <Chip
                      label="LinkedIn"
                      count={d?.reach.linkedin}
                      loading={summary.isLoading}
                      active={chips.has.includes('linkedin')}
                      onClick={() => setChips(c => toggleGap(c, 'has', 'linkedin'))}
                      tone="success"
                    />
                    <Chip
                      label="Email & mobile"
                      count={d?.reach.emailAndMobile}
                      loading={summary.isLoading}
                      active={chips.has.includes('email') && chips.has.includes('phone')}
                      onClick={() => setChips(toggleHasBoth)}
                      tone="success"
                    />

                    <Chip
                      label="WhatsApp sent"
                      count={d?.reach.waSent}
                      loading={summary.isLoading}
                      active={wa === 'sent'}
                      onClick={() => pick('wa', 'sent')}
                      tone="success"
                    />
                    <Chip
                      label="Not sent"
                      count={d?.reach.waNotSent}
                      loading={summary.isLoading}
                      active={wa === 'not'}
                      onClick={() => pick('wa', 'not')}
                      tone="danger"
                    />
                    <Button
                      variant={showWaRow ? 'secondary' : 'ghost'}
                      size="xs"
                      onClick={() => setWaOpen(o => !o)}
                      title="Show / hide the WhatsApp filter: status, message, sent dates"
                    >
                      💬 WhatsApp filter {showWaRow ? '▾' : '▸'}
                    </Button>
                  </div>
                }

                {/* ── CASPA's second chip row: who has been worked, and what they run ── */}
                {
                  <div
                    className="flex flex-wrap items-center gap-1.5"
                    role="group"
                    aria-label="Filter by work done and programmes"
                  >
                    <span className="text-xs font-medium text-muted-foreground">Worked</span>
                    {WORKED_CHIPS.map(c => (
                      <Chip
                        key={c.value}
                        label={c.label}
                        count={
                          c.value === 'cyes'
                            ? d?.worked.clients
                            : c.value === 'cno'
                              ? d?.worked.notWorked
                              : c.value === 'yes'
                                ? d?.worked.spocs
                                : d?.worked.spocsNotWorked
                        }
                        loading={summary.isLoading}
                        active={worked === c.value}
                        onClick={() => pick('worked', c.value)}
                        tone={c.value === 'yes' || c.value === 'cyes' ? 'success' : 'danger'}
                        title={c.title}
                      />
                    ))}

                    <span className="mx-1 h-4 w-px bg-border" aria-hidden />
                    <span className="text-xs font-medium text-muted-foreground">
                      Programs (clients)
                    </span>
                    {PROG_CHIPS.map(c => (
                      <Chip
                        key={c.value}
                        label={c.label}
                        count={d?.programs[c.of]}
                        loading={summary.isLoading}
                        active={prog.includes(c.value)}
                        onClick={() => toggleProg(c.value)}
                        tone="info"
                        title={c.title}
                      />
                    ))}
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => setCoverage(true)}
                      title="CASPA Programs coverage: every CSR-list client with / without Skilling or Placement, with download"
                    >
                      🎯 Coverage list
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => setSpocSummaryOpen(true)}
                      title="CASPA SPOC Summary: SPOCs per designation or role, with email / mobile / LinkedIn gaps, with download"
                    >
                      📊 SPOC Summary
                    </Button>

                    <span className="mx-1 h-4 w-px bg-border" aria-hidden />
                    <Chip
                      label="Duplicate email"
                      count={d?.spocs.duplicateEmails}
                      loading={summary.isLoading}
                      active={chips.dupEmail}
                      onClick={() => setChips(c => ({ ...c, dupEmail: !c.dupEmail }))}
                      tone="warning"
                      title={`${fmtNumber(d?.spocs.duplicateRows ?? 0)} SPOC rows share ${fmtNumber(d?.spocs.duplicateEmails ?? 0)} addresses`}
                    />
                    <Chip
                      label="Repeated mobile"
                      count={d?.spocs.duplicateMobiles}
                      loading={summary.isLoading}
                      active={chips.dupMobile}
                      onClick={() => setChips(c => ({ ...c, dupMobile: !c.dupMobile }))}
                      tone="warning"
                      title={`${fmtNumber(d?.spocs.duplicateMobileRows ?? 0)} SPOC rows share ${fmtNumber(d?.spocs.duplicateMobiles ?? 0)} mobile numbers`}
                    />

                    {(chipsActive(chips) || worked || wa || prog.length > 0) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setSlice({
                            missing: [],
                            has: [],
                            anyGap: false,
                            dupEmail: false,
                            dupMobile: false,
                            worked: '',
                            wa: '',
                            prog: [],
                          })
                        }
                      >
                        Clear chips
                      </Button>
                    )}
                  </div>
                }
              </PopoverContent>
            </Popover>
            {quickOn.map(q => (
              <button
                key={q.label}
                type="button"
                onClick={q.clear}
                title="Remove this quick filter"
                className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary hover:bg-primary/20"
              >
                {q.label} <X className="size-3" />
              </button>
            ))}

            {/* the rest of CASPA's toolbar — real surfaces we already have */}
            <Button asChild variant="outline" size="sm" title="Approvals queue">
              <Link href="/spoc-releases">
                <CheckCheck /> Approvals
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" title="Email & WhatsApp campaigns">
              <Link href="/campaigns">
                <Megaphone /> Campaigns
              </Link>
            </Button>

            <span className="ml-auto" />
            {can('outreach.manage') && (
              <Button size="sm" asChild>
                <Link href={`/campaigns/new${slice ? `?${slice}` : ''}`}>
                  <Megaphone /> New campaign for these
                </Link>
              </Button>
            )}
          </div>

          {/* ── CASPA's WhatsApp filter row, and the summary bar for the SPOCs in view ── */}
          {(showWaRow || wa === 'sent') && (
            <div className="flex flex-col gap-2">
              {showWaRow && <WhatsAppFilterRow value={waValue} onChange={p => setSlice(p)} />}
              <WhatsAppBar
                params={facetParams}
                active={u.waSt}
                onPick={st => {
                  setWaOpen(true);
                  setSlice({ waSt: u.waSt === st ? '' : st });
                }}
              />
            </div>
          )}

          {/* ── headline cards (every number opens those records), then CASPA's breakdown cards ── */}
          <div
            className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-9"
            {...tourTarget('ws-figures')}
          >
            <Figure
              label="Total clients"
              value={d?.clients.total}
              loading={summary.isLoading}
              sub="in scope, with or without a SPOC"
              href="/clients"
            />
            <Figure
              label="Clients"
              value={d?.clients.withSpoc}
              loading={summary.isLoading}
              sub="distinct in view · with SPOC → Client Summary"
              tone="success"
              href={hrefWith({ view: 'clients', page: 1 })}
            />
            <Figure
              label="Clients without SPOC"
              value={d?.clients.withoutSpoc}
              loading={summary.isLoading}
              sub="no SPOC in this view"
              tone="danger"
              href="/clients?missing=spocs"
            />
            <Figure
              label="SPOCs"
              value={d?.spocs.total}
              loading={summary.isLoading}
              sub={`${d?.spocs.perClient ?? 0} avg per client`}
              href={hrefWith({ view: 'spocs', page: 1 })}
            />
            <Figure
              label="Unique emails"
              value={d?.spocs.uniqueEmails}
              loading={summary.isLoading}
              tone="info"
              href={hrefWith({ view: 'spocs', has: ['email'], page: 1 })}
              sub={`${fmtNumber(d?.spocs.duplicateEmails ?? 0)} repeated`}
              subHref={hrefWith({ view: 'spocs', dupEmail: true, page: 1 })}
              subTitle="Open the SPOCs whose email repeats"
            />
            {/* SL3 — CASPA's Unique mobiles card (getMobileStats): last 10 digits after cleaning */}
            <Figure
              label="Unique mobiles"
              value={d?.spocs.uniqueMobiles}
              loading={summary.isLoading}
              tone="info"
              href={hrefWith({ view: 'spocs', has: ['phone'], page: 1 })}
              sub={`${fmtNumber(d?.spocs.duplicateMobiles ?? 0)} repeated · ${fmtNumber(d?.spocs.blankMobiles ?? 0)} blank`}
              subHref={hrefWith({ view: 'spocs', dupMobile: true, page: 1 })}
              subTitle={`Open the ${fmtNumber(d?.spocs.duplicateMobileRows ?? 0)} SPOC rows on a repeated number`}
            />
            {/* SL2 — CASPA's assignment + call-status cards (getAssignEmpStats / getCallStatusStats) */}
            <Figure
              label="Assigned clients"
              value={d?.assignment?.clientsAssigned}
              loading={summary.isLoading}
              tone="success"
              href="/assignments"
              sub={`${fmtNumber(d?.assignment?.clientsUnassigned ?? 0)} unassigned · of clients with a SPOC`}
              subTitle={`Counted on the clients that have a SPOC in this view (CASPA's rule) — ${fmtNumber(d?.assignment?.spocsAssigned ?? 0)} SPOCs on assigned clients`}
            />
            <Figure
              label="Call status set"
              value={d?.callStatus?.withStatus}
              loading={summary.isLoading}
              tone="info"
              href={hrefWith({
                view: 'spocs',
                callStatus: Object.keys(CALL_STATUS_LABEL),
                page: 1,
              })}
              sub={`${fmtNumber(d?.callStatus?.noStatus ?? 0)} SPOCs not called yet`}
            />
            <Figure
              label="Categories"
              value={d?.categoriesRepresented}
              loading={summary.isLoading}
              sub="represented → Category Report"
              href="/category-report"
            />
          </div>
          {/* ── charts & breakdowns: folded by default (remembered) so the table sits near the top ── */}
          <button
            type="button"
            onClick={toggleInsights}
            aria-expanded={insights}
            className="flex w-fit items-center gap-1.5 rounded-md px-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <BarChart3 className="size-3.5" />
            {insights ? 'Hide charts & breakdowns' : 'Show charts & breakdowns'}
            <ChevronDown
              className={cn('size-3.5 transition-transform', insights && 'rotate-180')}
            />
          </button>
          {insights && (
            <>
              {!!d?.breakdowns.byCallStatus?.length && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-muted-foreground">Call outcomes:</span>
                  {d.breakdowns.byCallStatus.map(b => (
                    <Link
                      key={b.key}
                      href={hrefWith({ view: 'spocs', callStatus: [b.key], page: 1 })}
                      className="rounded-full border px-2 py-0.5 hover:bg-muted"
                      title={`${fmtNumber(b.clients)} clients`}
                    >
                      {CALL_STATUS_LABEL[b.key as CallStatus] ?? b.key}{' '}
                      <span className="font-semibold tabular">{fmtNumber(b.spocs)}</span>
                    </Link>
                  ))}
                </div>
              )}
              <div className="grid items-start gap-2 lg:grid-cols-2">
                <SwitchBreakdown
                  field={brkA}
                  onField={setBrkA}
                  summaryRows={d?.breakdowns ?? {}}
                  summaryLoading={summary.isLoading}
                  params={summaryParams}
                  drillParams={drillParams}
                  u={u}
                  hrefWith={hrefWith}
                />
                <SwitchBreakdown
                  field={brkB}
                  onField={setBrkB}
                  summaryRows={d?.breakdowns ?? {}}
                  summaryLoading={summary.isLoading}
                  params={summaryParams}
                  drillParams={drillParams}
                  u={u}
                  hrefWith={hrefWith}
                />
              </div>

              {/* ── charts row: trends we actually hold (CASPA's "Messages sent" / activity) ── */}
              <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
                <ChartCard title="Messages sent" hint="campaign sends · last 45 days">
                  <TrendChart
                    data={trends.data?.messagesByDay ?? []}
                    series={[{ key: 'value', label: 'Messages' }]}
                    variant="area"
                    height={150}
                    xFormatter={dayLabel}
                  />
                </ChartCard>
                <ChartCard title="Meetings" hint="held / booked · by month">
                  <ColumnChart
                    data={(trends.data?.meetingsByMonth ?? []).map(b => ({
                      label: b.bucket,
                      value: b.value,
                    }))}
                    series={[{ key: 'value', label: 'Meetings' }]}
                    xFormatter={monthLabel}
                    height={150}
                  />
                </ChartCard>
                <ChartCard title="SPOCs added" hint="pipeline growth · by month">
                  <ColumnChart
                    data={(trends.data?.spocsByMonth ?? []).map(b => ({
                      label: b.bucket,
                      value: b.value,
                    }))}
                    series={[{ key: 'value', label: 'SPOCs' }]}
                    xFormatter={monthLabel}
                    height={150}
                  />
                </ChartCard>
                <ChartCard title="Financial profile" hint="clients per CSR-spend band">
                  <ColumnChart
                    data={(trends.data?.financialBands ?? []).map(b => ({
                      label: b.bucket,
                      value: b.value,
                    }))}
                    series={[{ key: 'value', label: 'Clients' }]}
                    height={150}
                  />
                </ChartCard>
              </div>
            </>
          )}
        </>
      )}

      {/* ── the records, right here ── */}
      {/* ── what you can do with the rows you ticked ── */}
      {view === 'spocs' && (
        <BulkBar
          rows={[...picked.values()]}
          onPage={(spocList.data?.data ?? []).filter(r => picked.has(r.id)).length}
          total={total}
          canAssign={can('spocs.assign')}
          canCampaign={can('outreach.manage')}
          canEdit={can('spocs.update')}
          canExport={can('spocs.export')}
          onClear={clearPicked}
          onDone={() => {
            clearPicked();
            refresh();
          }}
          homeHref={hereHref}
          homeLabel={`SPOCs · page ${grid.state.page}`}
        />
      )}

      {view === 'spocs' ? (
        <DataTable<Spoc>
          id="dashboard-spocs"
          table={grid}
          query={spocList}
          columns={gridColumns}
          defaultColumnOrder={SPOC_GRID_ORDER}
          columnAccess={{ table: WS_ACCESS_TABLE, columns: gridColumns }}
          rowMenu={spocMenu}
          rowLabel={s => [s.firstName, s.lastName].filter(Boolean).join(' ')}
          rowHref={s => `/spocs/${s.id}`}
          searchable={false}
          title="SPOCs"
          titleHint="Every SPOC in this slice — right-click a row for its actions, click a heading to sort, Columns to choose and arrange"
          actions={tableActions}
          selection={gridSelection}
          resetKey={sliceKey}
          fetchAll={p => fetchAllPages(spocsApi.list, { ...(facetParams as ListParams), ...p })}
          exportName="dashboard-spocs"
          savedViews
          empty={{
            title: 'Nothing in this slice',
            description:
              mark !== 'none'
                ? 'No rows match this mark here. Clear the filter, or widen the owner to Everyone.'
                : chipsActive(chips)
                  ? 'No rows match these chips. Clear them, or widen the owner to Everyone.'
                  : 'Nothing for this owner, business unit or service line.',
          }}
        />
      ) : (
        <Panel
          title="Clients"
          description={
            list.isLoading
              ? 'Loading…'
              : `${fmtNumber(total)} clients · ${fmtNumber(clientList.data?.totals.spocs ?? 0)} SPOCs in this slice, grouped by client · click a header to sort`
          }
          actions={tableActions}
          className={cn(
            'flex min-w-0 flex-col',
            tableFull && 'fixed inset-0 z-50 m-0 min-h-0 flex-1 rounded-none bg-background p-3'
          )}
          // the sheet scrolls in its own box both ways (header sticks, columns slide under it);
          // the page around it stays put
          bodyClassName={
            tableFull
              ? 'min-h-0 flex-1 overflow-auto p-0'
              : 'max-h-[calc(100svh-9rem)] overflow-auto p-0'
          }
        >
          {list.isLoading ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))}
            </div>
          ) : !shown ? (
            <EmptyState
              compact
              title="Nothing in this slice"
              description={
                mark !== 'none'
                  ? 'No rows match this mark here. Clear the filter, or widen the owner to Everyone.'
                  : chipsActive(chips)
                    ? 'No rows match these chips. Clear them, or widen the owner to Everyone.'
                    : 'Nothing for this owner, business unit or service line.'
              }
            />
          ) : (
            <ClientSummaryTable
              rows={clientList.data?.rows ?? []}
              totals={clientList.data?.totals}
              menu={clientMenu}
              sort={csort}
              onSort={onClientSort}
              showCapital={(clientList.data?.rows ?? []).some(
                r => r.authorisedCapitalRs != null || r.authorisedCategory != null
              )}
              available={clientList.data?.available}
            />
          )}
        </Panel>
      )}

      {coverage && (
        <ProgrammeClientsDialog
          canDownload={isSuperAdmin || can('clients.assign')}
          onClose={() => setCoverage(false)}
        />
      )}
      {historyOpen && <CampaignHistoryDialog onClose={() => setHistoryOpen(false)} />}
      {senderOpen && (
        <SenderReportDialog params={facetParams} onClose={() => setSenderOpen(false)} />
      )}
      {savedTplOpen && (
        <SavedTemplatesDialog
          params={facetParams}
          onClose={() => setSavedTplOpen(false)}
          onUse={(spocIds, category) => {
            setSavedTplOpen(false);
            setCreateOpen({ spocIds, category });
          }}
        />
      )}
      {hubOpen && (
        <CampaignHubDialog
          params={facetParams}
          mailStage={u.mailStage}
          onStage={mailStage => setSlice({ mailStage })}
          initialWa={hubWa}
          onClose={() => {
            setHubOpen(false);
            setHubWa(undefined);
            if (hubReq) router.replace('/dashboard', { scroll: false });
          }}
        />
      )}
      {createOpen && (
        <CreateAssignDialog
          params={facetParams}
          preset={createOpen === true ? undefined : createOpen}
          onClose={() => setCreateOpen(null)}
        />
      )}
      {mailStatusOpen && (
        <MailStatusDialog
          params={facetParams}
          active={u.mailStage}
          onStage={mailStage => {
            setSlice({ mailStage });
            setMailStatusOpen(false);
          }}
          onClose={() => setMailStatusOpen(false)}
        />
      )}
      <SpocSummaryDialog
        open={spocSummaryOpen}
        onOpenChange={setSpocSummaryOpen}
        params={summaryParams}
        hrefWith={hrefWith}
      />
      {assignedRep && (
        <AssignedReportDialog
          params={(() => {
            const { page: _p, limit: _l, sortBy: _b, sortDir: _d, ...rest } = spocParams;
            void _p;
            void _l;
            void _b;
            void _d;
            return rest;
          })()}
          onClose={() => setAssignedRep(false)}
        />
      )}
      {csrList && (
        <CsrSpentDialog
          params={(() => {
            const { page: _p, limit: _l, sortBy: _b, sortDir: _d, ...rest } = spocParams;
            void _p;
            void _l;
            void _b;
            void _d;
            return rest;
          })()}
          onClose={() => setCsrList(false)}
        />
      )}
      {journeyFor && (
        <SpocJourneyDialog
          spocId={journeyFor.id}
          name={journeyFor.name}
          onClose={() => setJourneyFor(null)}
        />
      )}
      {historyFor && (
        <ClientHistoryDialog
          clientId={historyFor.id}
          name={historyFor.name}
          onClose={() => setHistoryFor(null)}
        />
      )}
      {waFor && (
        <WhatsAppSendDialog
          spocIds={[waFor.id]}
          preview={{ name: waFor.name, designation: waFor.designation, client: waFor.client }}
          onClose={() => setWaFor(null)}
        />
      )}
      {view === 'clients' && shown > 0 && (
        <Pager
          page={page}
          pages={pages}
          total={total}
          limit={limit}
          shown={shown}
          busy={list.isFetching}
          onPage={setPage}
          onLimit={setLimit}
        />
      )}
    </div>
  );
}

/**
 * A column header that sorts the whole result set on the server, not just this page.
 * First click sorts ascending; clicking the active column flips the direction.
 */
function SortHeader({
  col,
  label,
  sort,
  onSort,
  headerProps,
}: {
  col: SpocSort;
  label: string;
  sort: Sort;
  onSort: (key: SpocSort) => void;
  /** drag-reorder props spread onto the <th> (from SpocTable) */
  headerProps?: React.ThHTMLAttributes<HTMLTableCellElement>;
}) {
  const active = sort.by === col;
  return (
    <th
      scope="col"
      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
      {...headerProps}
    >
      <button
        type="button"
        onClick={() => onSort(col)}
        className="inline-flex items-center gap-1 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        title={`Sort by ${label}`}
      >
        {label}
        <ArrowUpDown
          className={cn('size-3', active ? 'text-primary' : 'text-muted-foreground/40')}
          aria-hidden
        />
        <span className="sr-only">
          {active ? `sorted ${sort.dir === 'asc' ? 'ascending' : 'descending'}` : 'not sorted'}
        </span>
      </button>
    </th>
  );
}

/** wrap a row so a right-click anywhere on it opens the same actions as the "⋯" button */
function RowContext({ items, children }: { items: RowMenuItem[]; children: React.ReactNode }) {
  if (!items.length) return <>{children}</>;
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-52">
        {items.map(it => (
          <div key={it.label}>
            {it.separatorBefore && <ContextMenuSeparator />}
            <ContextMenuItem
              variant={it.destructive ? 'destructive' : 'default'}
              onSelect={() => it.onSelect()}
            >
              {it.icon && <it.icon className={it.iconClass} />} {it.label}
            </ContextMenuItem>
          </div>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  );
}

function SpocTable({
  rows,
  cols,
  menu,
  canEdit,
  isSuperAdmin,
  onEdited,
  sort,
  onSort,
  picked,
  onToggleRow,
  onTogglePage,
  onReorder,
}: {
  rows: Spoc[];
  cols: SpocColumn[];
  menu: RowMenu<Spoc>;
  canEdit: boolean;
  /** a filled value is a super admin's to change; an empty one is anyone's to fill */
  isSuperAdmin: boolean;
  onEdited: () => void;
  sort: Sort;
  onSort: (key: SpocSort) => void;
  picked: Map<string, BasketRow>;
  onToggleRow: (s: Spoc) => void;
  onTogglePage: (rows: Spoc[]) => void;
  /** drag a header onto another to reorder the shown columns */
  onReorder?: (from: string, to: string) => void;
}) {
  const router = useRouter();
  const onThisPage = rows.filter(r => picked.has(r.id)).length;
  const allOn = rows.length > 0 && onThisPage === rows.length;
  const dragKey = useRef<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const dragProps = (key: string) =>
    onReorder
      ? {
          draggable: true,
          onDragStart: (e: React.DragEvent) => {
            dragKey.current = key;
            e.dataTransfer.effectAllowed = 'move';
          },
          onDragOver: (e: React.DragEvent) => {
            e.preventDefault();
            if (overKey !== key) setOverKey(key);
          },
          onDragLeave: () => setOverKey(o => (o === key ? null : o)),
          onDrop: (e: React.DragEvent) => {
            e.preventDefault();
            if (dragKey.current) onReorder(dragKey.current, key);
            dragKey.current = null;
            setOverKey(null);
          },
          'data-over': overKey === key || undefined,
          className: 'cursor-grab data-[over]:bg-primary/10',
          title: 'Drag to reorder',
        }
      : {};
  return (
    <table className="crm-sheet w-full">
      <thead className="sticky top-0 z-10 bg-background">
        <tr>
          <th scope="col" className="w-9">
            <Checkbox
              checked={allOn ? true : onThisPage > 0 ? 'indeterminate' : false}
              onCheckedChange={() => onTogglePage(rows)}
              aria-label={allOn ? 'Clear this page' : 'Select this page'}
            />
          </th>
          {cols.map(c =>
            c.sort ? (
              <SortHeader
                key={c.key}
                col={c.sort}
                label={c.label}
                sort={sort}
                onSort={onSort}
                headerProps={dragProps(c.key)}
              />
            ) : (
              <th key={c.key} scope="col" {...dragProps(c.key)}>
                {c.label}
              </th>
            )
          )}
          <th scope="col" className="w-10" aria-label="Actions" />
        </tr>
      </thead>
      <tbody>
        {rows.map(s => {
          const items = menuItems(menu, s);
          const name = [s.firstName, s.lastName].filter(Boolean).join(' ') || '—';
          return (
            <RowContext key={s.id} items={items}>
              <tr
                className={cn(
                  'cursor-default hover:bg-muted/50',
                  picked.has(s.id) && 'bg-primary/5'
                )}
                onDoubleClick={() => router.push(`/spocs/${s.id}`)}
              >
                <td data-no-row-click>
                  <Checkbox
                    checked={picked.has(s.id)}
                    onCheckedChange={() => onToggleRow(s)}
                    aria-label={`Select ${name}`}
                  />
                </td>
                {cols.map(c => (
                  <td key={c.key} className={c.className}>
                    {c.edit ? (
                      <InlineCell
                        spoc={s}
                        edit={c.edit}
                        canEdit={canEdit}
                        isSuperAdmin={isSuperAdmin}
                        onSaved={onEdited}
                      >
                        {c.cell(s)}
                      </InlineCell>
                    ) : (
                      c.cell(s)
                    )}
                    {/* the lead column doubles as the hint that the row has actions */}
                    {c.key === 'lead' && s.leadStage === 'NONE' && !s.callPriority && (
                      <span className="text-xs text-muted-foreground">
                        {canEdit ? 'right-click →' : ''}
                      </span>
                    )}
                  </td>
                ))}
                <td className="text-right">
                  <RowActionsButton items={items} label={name} />
                </td>
              </tr>
            </RowContext>
          );
        })}
      </tbody>
    </table>
  );
}

const TEXT_SORTS = new Set<ClientSummarySort>([
  'clientId',
  'sales',
  'state',
  'baseLocation',
  'clientName',
  'industry',
  'category',
  'itExpenses',
]);

/** CASPA "Summary" columns, in CASPA's order */
const SUMMARY_COLS: { key: ClientSummarySort; label: string; num?: boolean; title?: string }[] = [
  { key: 'clientId', label: 'Client ID', title: 'The CASPA client id' },
  { key: 'sales', label: 'Assigned Sales' },
  { key: 'state', label: 'State' },
  { key: 'baseLocation', label: 'Base Location' },
  { key: 'clientName', label: 'Client Name' },
  { key: 'industry', label: 'Industry' },
  { key: 'category', label: 'CSR Spent Category' },
  {
    key: 'authorisedCapital',
    label: 'Authorised Category',
    num: true,
    title: 'Authorised capital: CASPA’s figure, else the latest filed one',
  },
  { key: 'itExpenses', label: 'IT Expenses' },
  { key: 'spocs', label: 'SPOC Count', num: true, title: 'SPOCs of this client in the slice' },
  { key: 'withEmail', label: 'With Email', num: true },
  { key: 'withMobile', label: 'With Mobile', num: true },
  { key: 'withBoth', label: 'Email & Mobile', num: true },
  {
    key: 'campaigns',
    label: 'Campaigns',
    num: true,
    title: 'Email campaigns run on this client’s SPOCs',
  },
  {
    key: 'whatsapp',
    label: 'WhatsApp',
    num: true,
    title: 'WhatsApp messages sent to this client’s SPOCs',
  },
  { key: 'skilling', label: 'Skilling', num: true, title: 'Skilling programmes on record' },
  { key: 'placement', label: 'Placement', num: true, title: 'Placement executions on record' },
];

function ClientSummaryTable({
  rows,
  totals,
  menu,
  sort,
  onSort,
  showCapital,
  available,
}: {
  rows: ClientSummaryRow[];
  totals: ClientSummary['totals'] | undefined;
  menu: RowMenu<ClientSummaryRow>;
  sort: { by: ClientSummarySort; dir: 'asc' | 'desc' };
  onSort: (by: ClientSummarySort) => void;
  showCapital: boolean;
  available: ClientSummary['available'] | undefined;
}) {
  const router = useRouter();
  const [progFor, setProgFor] = useState<{
    id: string;
    name: string;
    kind: 'skilling' | 'placement';
  } | null>(null);
  // CASPA shows a column only when there is data behind it
  const cols = SUMMARY_COLS.filter(c =>
    c.key === 'authorisedCapital'
      ? showCapital
      : c.key === 'itExpenses' || c.key === 'skilling' || c.key === 'placement'
        ? !!available?.[c.key]
        : true
  );
  const max = rows.reduce((m, r) => Math.max(m, r.spocs), 0) || 1;
  const cell = (r: ClientSummaryRow, k: ClientSummarySort) => {
    switch (k) {
      case 'clientId':
        return <span className="tabular text-muted-foreground">{r.caspaId ?? '—'}</span>;
      case 'sales':
        return r.sales.length ? (
          r.sales.join(', ')
        ) : (
          <span className="text-muted-foreground">—</span>
        );
      case 'state':
        return r.state ?? '—';
      case 'baseLocation':
        return r.baseLocation ?? '—';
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
      case 'industry':
        return r.industry ?? '—';
      case 'category':
        return r.category ?? '—';
      case 'authorisedCapital': {
        // CASPA stores a rupee figure as text; shown in crore like the other amounts
        const n = r.authorisedCategory ? Number(r.authorisedCategory.replace(/[,\s]/g, '')) : NaN;
        if (Number.isFinite(n)) return crore(n);
        return (
          r.authorisedCategory ??
          (r.authorisedCapitalRs != null ? crore(r.authorisedCapitalRs) : '—')
        );
      }
      case 'itExpenses':
        return r.itExpenses ?? '—';
      case 'skilling':
        return r.skilling ? (
          <button
            type="button"
            className="font-medium text-primary hover:underline"
            onClick={() => setProgFor({ id: r.id, name: r.name, kind: 'skilling' })}
          >
            {fmtNumber(r.skilling)}
          </button>
        ) : (
          <span className="text-muted-foreground">0</span>
        );
      case 'placement':
        return r.placement ? (
          <button
            type="button"
            className="font-medium text-primary hover:underline"
            onClick={() => setProgFor({ id: r.id, name: r.name, kind: 'placement' })}
          >
            {fmtNumber(r.placement)}
          </button>
        ) : (
          <span className="text-muted-foreground">0</span>
        );
      case 'spocs':
        return (
          <span className="flex items-center justify-end gap-1.5">
            <span
              className="h-1.5 rounded bg-primary/40"
              style={{ width: `${Math.max(4, (r.spocs / max) * 48)}px` }}
              aria-hidden
            />
            {fmtNumber(r.spocs)}
          </span>
        );
      case 'withEmail':
        return fmtNumber(r.withEmail);
      case 'withMobile':
        return fmtNumber(r.withMobile);
      case 'withBoth':
        return <span className="font-medium">{fmtNumber(r.withBoth)}</span>;
      case 'campaigns':
        return r.campaigns ? (
          fmtNumber(r.campaigns)
        ) : (
          <span className="text-muted-foreground">0</span>
        );
      case 'whatsapp':
        return r.whatsapp ? (
          fmtNumber(r.whatsapp)
        ) : (
          <span className="text-muted-foreground">0</span>
        );
    }
  };
  const totalOf = (k: ClientSummarySort): string => {
    if (!totals) return '';
    const m: Partial<Record<ClientSummarySort, number>> = {
      spocs: totals.spocs,
      withEmail: totals.withEmail,
      withMobile: totals.withMobile,
      withBoth: totals.withBoth,
      campaigns: totals.campaigns,
      whatsapp: totals.whatsapp,
      skilling: totals.skilling,
      placement: totals.placement,
    };
    return m[k] != null ? fmtNumber(m[k]!) : '';
  };
  return (
    <>
      <table className="crm-sheet w-full">
        <thead className="sticky top-0 z-10 bg-background">
          <tr>
            {cols.map(c => (
              <th
                key={c.key}
                scope="col"
                className={cn(c.num && 'text-right')}
                title={c.title}
                aria-sort={
                  sort.by === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined
                }
              >
                <button
                  type="button"
                  onClick={() => onSort(c.key)}
                  className={cn(
                    'inline-flex items-center gap-0.5 hover:text-foreground',
                    sort.by === c.key && 'text-foreground'
                  )}
                >
                  {c.label}
                  <span className="text-[10px] text-muted-foreground">
                    {sort.by === c.key ? (sort.dir === 'asc' ? '▲' : '▼') : '⇅'}
                  </span>
                </button>
              </th>
            ))}
            <th scope="col" className="w-10" aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {rows.map(r => {
            const items = menuItems(menu, r);
            return (
              <RowContext key={r.id} items={items}>
                <tr
                  className="cursor-default hover:bg-muted/50"
                  onDoubleClick={() => router.push(`/clients/${r.id}`)}
                >
                  {cols.map(c => (
                    <td
                      key={c.key}
                      className={cn(
                        c.num ? 'text-right tabular' : 'max-w-[14rem] truncate',
                        !c.num && c.key !== 'clientName' && 'text-muted-foreground',
                        c.key === 'clientName' && 'max-w-[18rem]'
                      )}
                    >
                      {cell(r, c.key)}
                    </td>
                  ))}
                  <td className="text-right">
                    <RowActionsButton items={items} label={r.name} />
                  </td>
                </tr>
              </RowContext>
            );
          })}
        </tbody>
        {totals && (
          <tfoot className="sticky bottom-0 bg-muted/60 font-semibold">
            <tr>
              {cols.map((c, i) => (
                <td key={c.key} className={cn(c.num && 'text-right tabular')}>
                  {i === 0 ? `All · ${fmtNumber(totals.clients)} clients` : totalOf(c.key)}
                </td>
              ))}
              <td />
            </tr>
          </tfoot>
        )}
      </table>
      {progFor && (
        <ClientProgrammesDialog
          clientId={progFor.id}
          name={progFor.name}
          initial={progFor.kind}
          onClose={() => setProgFor(null)}
        />
      )}
    </>
  );
}

/** an action pill: its live count, and it toggles the table filter */
/** CASPA's footer: which rows these are, of how many, and how to reach the rest */

/** CASPA's footer: which rows these are, of how many, and how to reach the rest */
function Pager({
  page,
  pages,
  total,
  limit,
  shown,
  busy,
  onPage,
  onLimit,
}: {
  page: number;
  pages: number;
  total: number;
  limit: number;
  shown: number;
  busy: boolean;
  onPage: (p: number) => void;
  onLimit: (n: number) => void;
}) {
  const first = total === 0 ? 0 : (page - 1) * limit + 1;
  const last = (page - 1) * limit + shown;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
      <span aria-live="polite">
        {busy ? 'Loading…' : `${fmtNumber(first)}–${fmtNumber(last)} of ${fmtNumber(total)}`}
      </span>
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-1.5">
          <span>Rows</span>
          <select
            value={limit}
            onChange={e => onLimit(Number(e.target.value))}
            className="rounded-md border bg-card px-1.5 py-1 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            aria-label="Rows per page"
          >
            {PAGE_SIZES.map(n => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPage(page - 1)}
          disabled={page <= 1 || busy}
          aria-label="Previous page"
        >
          <ChevronLeft />
        </Button>
        <span className="tabular">
          {fmtNumber(page)} / {fmtNumber(pages)}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPage(page + 1)}
          disabled={page >= pages || busy}
          aria-label="Next page"
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}

/** a compact filter chip with its live count — CASPA's .quick-chip */

/**
 * CASPA's card strip: label, the number, one line of context. Deliberately dense — the whole
 * point of this screen is that the cards, the chips, the breakdowns and the first rows of the
 * grid are visible at once, without scrolling.
 */
// each headline card's icon (by its label) and the icon badge's colour (by the card's tone)
const FIGURE_ICON: Record<string, LucideIcon> = {
  'Total clients': Building2,
  Clients: Building,
  'Clients without SPOC': UserX,
  SPOCs: Users,
  'Unique emails': Mail,
  'Unique mobiles': Smartphone,
  'Assigned clients': UserCheck,
  'Call status set': PhoneCall,
  Categories: Shapes,
};
const FIGURE_BADGE: Record<'success' | 'danger' | 'info' | 'none', string> = {
  success: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
  danger: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
  info: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
  none: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400',
};

function Figure({
  label,
  value,
  sub,
  loading,
  tone,
  href,
  subHref,
  subTitle,
}: {
  label: string;
  value?: number;
  sub?: string;
  loading: boolean;
  tone?: 'success' | 'danger' | 'info';
  href?: string;
  /** a second link on the sub line (CASPA's "N repeated") — then the card is not one big link */
  subHref?: string;
  subTitle?: string;
}) {
  const colour =
    tone === 'success'
      ? 'text-success'
      : tone === 'danger'
        ? 'text-danger'
        : tone === 'info'
          ? 'text-info'
          : 'text-foreground';
  const Icon = FIGURE_ICON[label];
  const badge = Icon && (
    <span
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-lg',
        FIGURE_BADGE[tone ?? 'none']
      )}
      aria-hidden
    >
      <Icon className="size-4" />
    </span>
  );
  const body = (
    <>
      {badge}
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
          {label}
        </span>
        {loading ? (
          <Skeleton className="my-0.5 h-6 w-16" />
        ) : (
          <span className={cn('text-xl leading-tight font-semibold tabular', colour)}>
            {fmtNumber(value ?? 0)}
          </span>
        )}
        {sub && (
          <span className="truncate text-[10px] text-muted-foreground" title={sub}>
            {sub}
          </span>
        )}
      </span>
    </>
  );
  const cls =
    'flex min-w-0 items-center gap-2.5 rounded-lg border border-border bg-card px-2.5 py-2';
  if (subHref)
    return (
      <div className={cls}>
        {badge}
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
            {label}
          </span>
          {loading ? (
            <Skeleton className="my-0.5 h-6 w-16" />
          ) : (
            <Link
              href={href ?? '#'}
              className={cn(
                'w-fit text-xl leading-tight font-semibold tabular hover:underline',
                colour
              )}
            >
              {fmtNumber(value ?? 0)}
            </Link>
          )}
          <Link
            href={subHref}
            title={subTitle}
            className="w-fit truncate text-[10px] text-muted-foreground hover:text-foreground hover:underline"
          >
            {sub}
          </Link>
        </span>
      </div>
    );
  return href ? (
    <Link href={href} className={cn(cls, 'transition-colors hover:bg-muted/50')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/**
 * CASPA's "SPOCS BY …" strips, beside the cards. Every bar is a link, not a click handler:
 * a bar IS a filter, so it can be middle-clicked, copied, and Back comes home from wherever it
 * leads. The width is relative to the biggest bar, which is what makes the shape readable.
 */
interface MiniRow {
  key: string;
  label: string;
  spocs: number;
  /** omitted for breakdowns the /by endpoint serves (it counts SPOCs only) */
  clients?: number;
}

type WsState = Partial<typeof WS_DEFAULTS>;
interface SavedView {
  name: string;
  state: WsState;
}

/** named snapshots of the whole slice (filters + columns + sort), saved in this browser */
function SavedViews({ current, onApply }: { current: WsState; onApply: (s: WsState) => void }) {
  const KEY = 'ws:views';
  const [views, setViews] = useState<SavedView[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || '[]') as SavedView[];
    } catch {
      return [];
    }
  });
  const persist = (v: SavedView[]) => {
    setViews(v);
    try {
      localStorage.setItem(KEY, JSON.stringify(v));
    } catch {
      /* private mode — just not remembered */
    }
  };
  const save = () => {
    const name = window.prompt('Name this view')?.trim();
    if (!name) return;
    persist([...views.filter(x => x.name !== name), { name, state: current }]);
  };
  const remove = (name: string) => persist(views.filter(x => x.name !== name));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" title="Saved views">
          <Bookmark />
          Views{views.length ? ` (${views.length})` : ''}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuItem onSelect={save}>
          <Plus /> Save current view…
        </DropdownMenuItem>
        {views.length > 0 && <DropdownMenuSeparator />}
        {views.map(v => (
          <DropdownMenuItem
            key={v.name}
            className="group justify-between"
            onSelect={() => onApply({ ...v.state, page: 1 })}
          >
            <span className="truncate">{v.name}</span>
            <button
              type="button"
              aria-label={`Delete view ${v.name}`}
              onClick={e => {
                e.stopPropagation();
                e.preventDefault();
                remove(v.name);
              }}
              className="shrink-0 rounded p-0.5 text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// '2026-12-14' → '14 Dec' · '2026-12' → 'Dec 26'
const dayLabel = (b: string) => {
  const d = new Date(`${b}T00:00:00`);
  return Number.isNaN(+d) ? b : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
};
const monthLabel = (b: string) => {
  const [y, m] = b.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return Number.isNaN(+d) ? b : d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
};

/** a titled card around one chart in the workspace charts row */
function ChartCard({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-2.5">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          {title}
        </span>
        {hint && <span className="text-[10px] text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

// CASPA drew several "SPOCs by …" bars (category, state, designation, …). We keep two
// panels but let each pick its field, so all of them are reachable without clutter.
const BRK_FIELDS = [
  { v: 'category', label: 'Client category' },
  { v: 'state', label: 'State' },
  { v: 'csrCategory', label: 'CSR category' },
  { v: 'designation', label: 'Designation' },
  { v: 'salesStatus', label: 'Sales status' },
] as const;
type BrkField = (typeof BRK_FIELDS)[number]['v'];

/** one switchable "SPOCs by …" panel — the summary feeds category/state, /by feeds the rest */
function SwitchBreakdown({
  field,
  onField,
  summaryRows,
  summaryLoading,
  params,
  drillParams,
  u,
  hrefWith,
}: {
  field: BrkField;
  onField: (f: BrkField) => void;
  summaryRows: { byCategory?: CoverageBreakdown[]; byState?: CoverageBreakdown[] };
  summaryLoading: boolean;
  params: ListParams;
  drillParams: Record<string, string | number | boolean | undefined>;
  u: {
    clientCategoryId: string[];
    state: string[];
    designation: string;
    salesStatusId: string[];
    csrCategory: string[];
  };
  hrefWith: (patch: Record<string, unknown>) => string;
}) {
  const picker = (
    <select
      value={field}
      onChange={e => onField(e.target.value as BrkField)}
      className="rounded border border-border bg-background px-1 py-0.5 text-[10px] text-muted-foreground focus:outline-none"
      aria-label="Choose breakdown"
    >
      {BRK_FIELDS.map(f => (
        <option key={f.v} value={f.v}>
          {f.label}
        </option>
      ))}
    </select>
  );
  if (field === 'category' || field === 'state' || field === 'csrCategory')
    return (
      <BreakdownTable
        field={field}
        picker={picker}
        params={drillParams}
        u={u}
        hrefWith={hrefWith}
      />
    );
  return (
    <SwitchBars
      field={field as Exclude<BrkField, 'csrCategory'>}
      picker={picker}
      summaryRows={summaryRows}
      summaryLoading={summaryLoading}
      params={params}
      u={u}
      hrefWith={hrefWith}
    />
  );
}

/**
 * CASPA's breakdown card as a table: SPOCs · Clients · Camp C · Camp S · WA. Every number opens
 * those records (SPOCs → the roster, Clients / Camp C → the Client Summary), carrying the slice.
 */
function BreakdownTable({
  field,
  picker,
  params,
  u,
  hrefWith,
}: {
  field: 'category' | 'state' | 'csrCategory';
  picker: React.ReactNode;
  params: Record<string, string | number | boolean | undefined>;
  u: { clientCategoryId: string[]; state: string[]; csrCategory: string[] };
  hrefWith: (patch: Record<string, unknown>) => string;
}) {
  const q = useQuery({
    queryKey: ['spocs', 'breakdown', field, params],
    queryFn: () => spocsApi.breakdown(field, params),
    placeholderData: keepPreviousData,
  });
  const urlKey = field === 'category' ? 'clientCategoryId' : field;
  const active =
    (field === 'category' ? u.clientCategoryId : field === 'state' ? u.state : u.csrCategory)[0] ??
    '';
  const rows = q.data ?? [];
  const max = Math.max(1, ...rows.map(r => r.spocs));
  const cols: {
    k: 'spocs' | 'clients' | 'campC' | 'campS' | 'wa';
    label: string;
    title: string;
    patch: Record<string, unknown>;
  }[] = [
    { k: 'spocs', label: 'SPOCs', title: 'SPOCs in this slice', patch: { view: 'spocs' } },
    {
      k: 'clients',
      label: 'Clients',
      title: 'Clients with a SPOC in this slice',
      patch: { view: 'clients' },
    },
    {
      k: 'campC',
      label: 'Camp C',
      title: 'Clients with a SPOC in an email campaign',
      patch: { view: 'clients', reached: ['mailed'] },
    },
    {
      k: 'campS',
      label: 'Camp S',
      title: 'SPOCs in an email campaign',
      patch: { view: 'spocs', reached: ['mailed'] },
    },
    {
      k: 'wa',
      label: 'WA',
      title: 'SPOCs a WhatsApp went out to',
      patch: { view: 'spocs', reached: ['whatsapp'] },
    },
  ];
  // "Uncategorised" has no id to filter on; every other row (N/A and Not recorded too) can be opened
  const canOpen = (key: string) => key !== '';
  return (
    <div className="rounded-lg border border-border bg-card p-2.5">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          SPOCs by
        </span>
        {picker}
      </div>
      {q.isLoading ? (
        <div className="flex flex-col gap-1.5">
          {[0, 1, 2, 3].map(i => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </div>
      ) : !rows.length ? (
        <p className="py-2 text-xs text-muted-foreground">Nothing in this slice.</p>
      ) : (
        <div className="crm-scroll max-h-64 overflow-auto">
          <table className="crm-sheet w-full text-xs">
            <thead className="sticky top-0 z-10 bg-card">
              <tr>
                <th scope="col">{BRK_FIELDS.find(f => f.v === field)?.label}</th>
                {cols.map(c => (
                  <th key={c.k} scope="col" className="text-right" title={c.title}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.key || r.label} className={cn(r.key === active && 'bg-primary/10')}>
                  <td className="relative max-w-[14rem] truncate">
                    <span
                      className="absolute inset-y-1 left-0 rounded-r bg-primary/10"
                      style={{ width: `${(r.spocs / max) * 100}%` }}
                      aria-hidden
                    />
                    <span className="relative">{r.label}</span>
                  </td>
                  {cols.map(c => (
                    <td key={c.k} className="text-right tabular">
                      {r[c.k] > 0 && canOpen(r.key) ? (
                        <Link
                          href={hrefWith({ ...c.patch, [urlKey]: [r.key], page: 1 })}
                          className="hover:text-primary hover:underline"
                          title={`${c.title} · ${r.label}`}
                        >
                          {fmtNumber(r[c.k])}
                        </Link>
                      ) : (
                        <span className={cn(r[c.k] === 0 && 'text-muted-foreground')}>
                          {fmtNumber(r[c.k])}
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** designation / sales status: the SPOC-count bars from /by (no campaign columns in CASPA either) */
function SwitchBars({
  field,
  picker,
  summaryRows,
  summaryLoading,
  params,
  u,
  hrefWith,
}: {
  field: Exclude<BrkField, 'csrCategory'>;
  picker: React.ReactNode;
  summaryRows: { byCategory?: CoverageBreakdown[]; byState?: CoverageBreakdown[] };
  summaryLoading: boolean;
  params: ListParams;
  u: { clientCategoryId: string[]; state: string[]; designation: string; salesStatusId: string[] };
  hrefWith: (patch: Record<string, unknown>) => string;
}) {
  const fromSummary = field === 'category' || field === 'state';
  const remote = useQuery({
    queryKey: ['coverage', 'by', field, params],
    queryFn: () => coverageApi.by(field, params),
    enabled: !fromSummary,
  });
  const rows: MiniRow[] = fromSummary
    ? ((field === 'category' ? summaryRows.byCategory : summaryRows.byState) ?? [])
    : (remote.data ?? ([] as CoverageBar[])).map(r => ({
        key: r.key,
        label: r.label,
        spocs: r.count,
      }));
  const loading = fromSummary ? summaryLoading : remote.isLoading;
  const active =
    field === 'category'
      ? (u.clientCategoryId[0] ?? '')
      : field === 'state'
        ? (u.state[0] ?? '')
        : field === 'designation'
          ? u.designation
          : (u.salesStatusId[0] ?? '');
  const hrefFor = (r: MiniRow) => {
    const same = r.key === active;
    switch (field) {
      case 'category':
        return hrefWith({ clientCategoryId: same ? [] : [r.key], page: 1 });
      case 'state':
        return hrefWith({ state: same ? [] : [r.key], page: 1 });
      case 'designation':
        return hrefWith({ designation: same ? '' : r.key, page: 1 });
      case 'salesStatus':
        return hrefWith({ salesStatusId: same ? [] : [r.key], page: 1 });
    }
  };
  return (
    <MiniBars
      title="SPOCs by"
      control={picker}
      rows={rows}
      loading={loading}
      activeKey={active}
      hrefFor={hrefFor}
      disabled={r => !r.key}
    />
  );
}

function MiniBars({
  title,
  control,
  rows,
  loading,
  activeKey,
  hrefFor,
  disabled,
}: {
  title: React.ReactNode;
  /** a control (e.g. a field picker) shown where the "big → small" hint usually is */
  control?: React.ReactNode;
  rows?: MiniRow[];
  loading: boolean;
  activeKey: string;
  hrefFor: (r: MiniRow) => string;
  disabled?: (r: MiniRow) => boolean;
}) {
  const top = rows?.slice(0, 5) ?? [];
  const max = Math.max(1, ...top.map(r => r.spocs));
  return (
    <div className="rounded-lg border border-border bg-card p-2.5">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          {title}
        </span>
        {control ?? <span className="text-[10px] text-muted-foreground">big → small</span>}
      </div>
      {loading ? (
        <div className="flex flex-col gap-1.5">
          {[0, 1, 2, 3].map(i => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </div>
      ) : top.length === 0 ? (
        <p className="py-2 text-xs text-muted-foreground">Nothing in this slice.</p>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {top.map(r => {
            const off = disabled?.(r);
            const body = (
              <>
                <span className="relative z-10 truncate pr-2">{r.label}</span>
                <span className="relative z-10 tabular text-muted-foreground">
                  {fmtNumber(r.spocs)}
                  {r.clients != null && (
                    <span className="ml-1.5 text-[10px] opacity-70">/ {fmtNumber(r.clients)}</span>
                  )}
                </span>
                <span
                  aria-hidden
                  className="absolute inset-y-0 left-0 rounded-sm bg-primary/10"
                  style={{ width: `${Math.round((r.spocs / max) * 100)}%` }}
                />
              </>
            );
            const cls =
              'relative flex items-center justify-between overflow-hidden rounded-sm px-1.5 py-1 text-xs';
            return (
              <li key={`${r.key}-${r.label}`}>
                {off ? (
                  <div
                    className={cn(cls, 'text-muted-foreground')}
                    title="No category on file to filter by"
                  >
                    {body}
                  </div>
                ) : (
                  <Link
                    href={hrefFor(r)}
                    scroll={false}
                    data-active={r.key === activeKey}
                    className={cn(
                      cls,
                      'transition-colors hover:bg-muted/60 data-[active=true]:font-semibold data-[active=true]:text-primary'
                    )}
                    title={`${fmtNumber(r.spocs)} SPOCs across ${fmtNumber(r.clients)} clients`}
                  >
                    {body}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** a compact filter chip with its live count — CASPA's .quick-chip */
function Chip({
  label,
  count,
  loading,
  active,
  onClick,
  tone,
  title,
}: {
  label: string;
  count?: number;
  loading: boolean;
  active: boolean;
  onClick: () => void;
  tone: 'danger' | 'success' | 'warning' | 'info';
  title?: string;
}) {
  const ring =
    tone === 'danger'
      ? 'data-[active=true]:border-danger data-[active=true]:bg-danger/10'
      : tone === 'success'
        ? 'data-[active=true]:border-success data-[active=true]:bg-success/10'
        : tone === 'info'
          ? 'data-[active=true]:border-info data-[active=true]:bg-info/10'
          : 'data-[active=true]:border-warning data-[active=true]:bg-warning/10';
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      data-active={active}
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-xs font-medium transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        ring
      )}
    >
      {label}
      <span className="rounded-full bg-muted px-1.5 text-[11px] tabular">
        {loading ? '…' : fmtNumber(count ?? 0)}
      </span>
    </button>
  );
}

function Pill({
  label,
  icon: Icon,
  count,
  loading,
  active,
  disabled,
  onClick,
  tone,
}: {
  label: string;
  icon: typeof Phone;
  count?: number;
  loading: boolean;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  tone: 'warning' | 'info' | 'success';
}) {
  const toneRing =
    tone === 'warning'
      ? 'data-[active=true]:border-warning data-[active=true]:bg-warning/10'
      : tone === 'info'
        ? 'data-[active=true]:border-info data-[active=true]:bg-info/10'
        : 'data-[active=true]:border-success data-[active=true]:bg-success/10';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-active={active}
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-2 rounded-lg border bg-card px-3 py-1.5 text-[13px] font-medium transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40',
        toneRing
      )}
    >
      <Icon className="size-4 text-muted-foreground" aria-hidden />
      {label}
      <span className="rounded-full bg-muted px-1.5 py-0.5 text-xs tabular">
        {loading ? '…' : fmtNumber(count ?? 0)}
      </span>
    </button>
  );
}
