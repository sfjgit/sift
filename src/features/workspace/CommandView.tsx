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

import { resolveView } from '@/features/clients/businessViews';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  EyeOff,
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
  SlidersHorizontal,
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
import { WhatsAppIcon } from '@/components/icons/WhatsAppIcon';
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
import { SUMMARY_ORDER, summaryGridColumns, type SummaryPopup } from './clientSummaryGrid';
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
import { WhatsAppContactDialog } from '@/features/whatsapp/WhatsAppContactDialog';
import {
  ClientCampaignsDialog,
  ClientSpocsDialog,
  ClientWhatsappDialog,
} from '@/features/clients/popups/ClientPopups';
import { ClientHistoryDialog, SpocJourneyDialog } from '@/features/journey/Journey';
import { ClientProgrammesDialog, CsrSpentDialog } from '@/features/programmes/Programmes';
import { useDebouncedCallback } from 'use-debounce';
import { OpenHistory } from './CountCells';
import { callPriorityApi, coverageApi, spocActivityApi, spocsApi } from '@/lib/api/endpoints';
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
import { WS_ACCESS_TABLE } from './ColumnChooser';
import { SegmentTabs } from './SegmentTabs';
import { isDepTab, tabOf, tabPatch, useDepTabs, useTabUnits, withTab } from './segTabs';
import { useHiddenColumns } from '@/features/columnAccess/useHiddenColumns';
import {
  DES_PRIORITY_TOKEN,
  EMPTY_FILTERS,
  FilterPanel,
  countActive,
  type FilterValues,
} from './FilterPanel';
import { useAuth } from '@/features/auth/AuthProvider';
import { reportHref } from './dashboardSlice';
import { DEFAULT_SORT, WS_DEFAULTS, coverageParams, spocParamsFromState } from './params';
import { IdListFilter } from './IdListFilter';
import { ModifiedRow } from './ModifiedRow';
import { ScopeClientsDialog } from '@/features/clients/popups/ScopeClientsDialog';
import type { ScopeClientList } from '@/types/meetings';
import { MailStatusDialog, mailStageLabel } from '@/features/campaigns/MailStatus';
import { CreateAssignDialog, type CreatePreset } from '@/features/campaigns/CreateAssign';
import { CampaignHubDialog } from '@/features/campaigns/CampaignHub';
import type { WaTab } from '@/features/campaigns/WhatsAppTabs';
import { CampaignHistoryDialog } from '@/features/campaigns/CampaignHistory';
import { SenderReportDialog } from '@/features/campaigns/SenderReport';
import { SavedTemplatesDialog } from '@/features/campaigns/SavedTemplates';
import { WhatsAppBar, WhatsAppFilterRow, waFilterOn, type WaFilterValue } from './WhatsAppFilter';
import { type BasketRow, dropSelection, loadSelection, saveSelection } from '@/lib/nav/context';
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
const PAGE_SIZES = [25, 50, 100] as const;

// WS_DEFAULTS (the URL slice) + DEFAULT_SORT + spocParamsFromState now live in ./params so a
// real page (e.g. /campaigns) can read the same dashboard filters from the URL and build the
// same query params. One source of truth — see params.ts.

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

/** the row with its client's CIN on it, where the CIN Number column looks for it */
const withCin = (r: Spoc, cins: Record<string, string>): Spoc =>
  cins[r.client.id] && r.client.company
    ? { ...r, client: { ...r.client, company: { ...r.client.company, cin: cins[r.client.id] } } }
    : r;

export function CommandView() {
  const { can, isSuperAdmin, scopeOf } = usePermissions();
  const router = useRouter();
  const qc = useQueryClient();
  const { openSpocDialog } = useUi();

  // The screen's state IS the address bar. Back comes home to this exact view, any count can be
  // turned into a link with hrefWith(), and the view can be pasted to a colleague.
  const { state: u, set: setU, hrefWith } = useUrlState(WS_DEFAULTS);

  // '' = not chosen yet, so the ownership probe below may widen for a new joiner
  const ownerPick = (u.owner || null) as Owner | null;
  const view: ViewOf = (u.view as ViewOf) || (can('spocs.read') ? 'spocs' : 'clients');
  const buId = u.bu;
  const slId = u.sl;
  const mark = u.mark as Mark;
  const seg = u.seg as Segment;
  const units = useTabUnits();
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
  const [historyFor, setHistoryFor] = useState<{
    id: string;
    name: string;
    spocId?: string;
  } | null>(null);
  const openHistory = useCallback(
    (h: { clientId: string; clientName: string; spocId: string }) =>
      setHistoryFor({ id: h.clientId, name: h.clientName, spocId: h.spocId }),
    []
  );
  const [waFor, setWaFor] = useState<{
    id: string;
    name: string;
    designation: string | null;
    client: string;
    phone: string | null;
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
  // Two separate folds (user, 26 Dec: "hiding stats doesn't mean hide controls"):
  //  • Controls — segment tabs, funnel pills, quick filters, approvals / campaigns
  //  • Stats    — the figure cards and the charts & breakdowns under them
  // The top toolbar (view · owner · unit · line · search · Filters · Views) never folds.
  const [controls, toggleControls] = useRemembered('ws:controls', true);
  const [stats, toggleStats] = useRemembered('ws:stats', true);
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
    page: u.page,
    limit: 50,
  });
  // the Clients view's own grid state (CASPA Summary): most SPOCs first
  const cgrid = useTableState('dashboard-clients', [], {
    syncUrl: false,
    sort: { id: 'spocs', desc: true },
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
  // a tab of the other business unit does not come along (CASPA depSegSync)
  const setBuId = (v: string | null) =>
    setSlice({
      bu: v,
      subCategory: u.subCategory.filter(c => !isDepTab(c)),
      ...(v !== null &&
        v === units.b2g && { seg: '', desig: u.desig.filter(d => d !== DES_PRIORITY_TOKEN) }),
    });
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

  // CASPA (L17921): for developers (usertype 35) on the Enterprise BU (= sift's B2B, user-confirmed
  // mapping 21 Dec — CSR is a SERVICE LINE, never a BU) or none —
  // the Designation filter starts on "Priority designations (P1–P4)". Only a default: they can
  // untick it, tick others beside it, or clear it (then desAll=1 keeps it cleared).
  const { user } = useAuth();
  const bu = buId ? bus.find(b => b.id === buId) : undefined;
  // relevance: the columns of this business unit + service line, as the clients list has them
  const slPicked = slId ? sls.find(x => x.id === slId) : undefined;
  const buCode = (['B2B', 'B2G', 'B2I'] as const).find(c => c === bu?.code || c === bu?.name);
  const viewGroups = useMemo(
    () =>
      resolveView(
        buCode ?? 'ALL',
        slPicked?.code ? { code: slPicked.code, name: slPicked.name } : null
      ).groups,
    [buCode, slPicked?.code, slPicked?.name]
  );
  const prioDefault =
    user?.caspaUserType === 35 && (!buId || bu?.code === 'B2B' || bu?.name === 'B2B');
  // CASPA: the id upload is for admins and usertype 35 only
  const canIdList = isSuperAdmin || user?.caspaUserType === 35;
  /** the default filter is about to go on: nothing asks yet, or every number would be asked for twice */
  const settling = prioDefault && !u.desig.length && !u.desAll;
  useEffect(() => {
    if (settling) setU({ desig: [DES_PRIORITY_TOKEN] });
  }, [settling, setU]);

  const canClients = can('clients.read');
  const canSpocs = can('spocs.read');

  // A lead, an admin or a new joiner owns nothing yet, so "Mine" would open on a screen of zeros
  // and the whole CRM would read as empty. Ask once — unfiltered, always for "me" — whether this
  // person owns anything at all, and start on Everyone if they do not.
  //
  // Derived, not set from an effect: setting owner inside an effect that watches the summary it
  // feeds is a cascading render and a circular dependency. Probing "me" separately breaks the
  // cycle, and while no filters are set it shares a cache entry with the summary below, so the
  // common case costs no extra request.
  // Rows under "Mine" already answer it, so the question is only asked when that list comes back empty.
  const [mineEmpty, setMineEmpty] = useState(false);
  const ownProbe = useQuery({
    queryKey: ['coverage', 'summary', { owner: 'me' }],
    queryFn: () => coverageApi.summary({ owner: 'me' }),
    enabled: canClients && ownerPick === null && !isSuperAdmin && mineEmpty,
  });
  const ownsNothing =
    ownProbe.isSuccess &&
    (ownProbe.data.clients.total ?? 0) === 0 &&
    (ownProbe.data.spocs.total ?? 0) === 0;

  /** a choice always wins; a super admin starts on Everyone; otherwise the probe decides */
  const owner: Owner = ownerPick ?? (isSuperAdmin || ownsNothing ? 'all' : 'me');

  // ── records: the SPOC slice (owner + BU + SL + the active pill) ──
  // The one mapping of the URL slice → query params lives in ./params (spocParamsFromState) so a
  // real page can build the exact same params. We pass the resolved owner + the grid's paging,
  // order and per-column header filters.
  const spocParams = useMemo(
    () =>
      spocParamsFromState(u, {
        owner,
        headerFilters: grid.state.filters,
        search,
        page: grid.state.page,
        limit: grid.state.limit,
        sortBy: grid.state.sort?.id,
        sortDir: grid.state.sort ? (grid.state.sort.desc ? 'desc' : 'asc') : undefined,
      }),
    [u, owner, search, grid.state.filters, grid.state.page, grid.state.limit, grid.state.sort]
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
  // CASPA's filter-under-the-heading on the roster: each column's dropdown/box reads its values from
  // /spocs/facet (the same faceted source as the filter panel), scoped to THIS slice — the backend
  // drops the column being faceted, so each list shows the values still reachable under the rest.
  // `params` carries the popover's own value-search (q), so it wins over the base slice.
  const spocHeaderFilters = useMemo(
    () => ({
      facets: (field: string, params: ListParams) =>
        spocsApi.facet({ ...(facetParams as ListParams), ...params, key: field }),
    }),
    [facetParams]
  );
  // a new slice starts the grid at page 1 (and its scroll list over)
  const sliceKey = JSON.stringify(facetParams);
  const lastSlice = useRef(sliceKey);
  const gridActions = grid.actions;
  const cgridActions = cgrid.actions;
  useEffect(() => {
    if (lastSlice.current === sliceKey) return;
    lastSlice.current = sliceKey;
    gridActions.setPage(1);
    cgridActions.setPage(1);
  }, [sliceKey, gridActions, cgridActions]);
  // The grid owns its order and page; the address carries them too, so a reload, Back or a pasted
  // link opens the same rows. Written only when the grid itself changed, never on a filter change
  // (that goes through setSlice), and never onto a pop-up's address.
  const gridSort = grid.state.sort;
  const gridPage = grid.state.page;
  const gridKey = `${gridSort?.id ?? ''}|${gridSort?.desc ? 'desc' : 'asc'}|${gridPage}`;
  const lastGrid = useRef(gridKey);
  useEffect(() => {
    if (lastGrid.current === gridKey) return;
    const href = hrefWith({
      sortBy: gridSort?.id ?? DEFAULT_SORT.by,
      sortDir: gridSort ? (gridSort.desc ? 'desc' : 'asc') : DEFAULT_SORT.dir,
      page: gridPage,
    });
    if (href.split('?')[0] !== window.location.pathname) return;
    lastGrid.current = gridKey;
    if (href !== `${window.location.pathname}${window.location.search}`)
      window.history.replaceState(window.history.state, '', href);
  }, [gridKey, gridSort, gridPage, hrefWith]);
  const spocList = spocHooks.useList(spocParams, {
    enabled: view === 'spocs' && canSpocs && !settling,
  });
  // Paint-first: the roster renders from spocList at once; the per-row enrichment (campaign/WhatsApp
  // ticks, Calendly, assigned sales, comments, tasks, CASPA ids, programs, campaigns-run) is fetched
  // for just the visible ids and merged in a beat later. Every such column is optional on the row, so
  // the table is fully usable before this lands — it only fills those cells.
  const spocRowIds = useMemo(() => spocList.data?.data.map(r => r.id) ?? [], [spocList.data]);
  const seesAll = scopeOf('spocs.read') === 'ALL';
  const spocExtras = useQuery({
    queryKey: ['spocs', 'row-extras', 'roster', spocRowIds],
    queryFn: async () => {
      if (seesAll) return spocsApi.rowExtras(spocRowIds);
      // someone who sees only some SPOCs of a client: count the campaigns their pop-up will list
      const clientOf = new Map(spocList.data?.data.map(r => [r.id, r.client.id]));
      const [ex, n] = await Promise.all([
        spocsApi.rowExtras(spocRowIds),
        spocsApi.clientCampaignCounts([...new Set(clientOf.values())]),
      ]);
      return Object.fromEntries(
        Object.entries(ex).map(([id, x]) => [
          id,
          x.campaignsRun
            ? {
                ...x,
                campaignsRun: { ...x.campaignsRun, client: n[clientOf.get(id) ?? ''] ?? 0 },
              }
            : x,
        ])
      );
    },
    enabled: view === 'spocs' && spocRowIds.length > 0,
    staleTime: 60_000,
  });
  // the CIN Number column (off unless picked under Columns) has its own small request
  const cinShown = !!grid.state.columnVisibility.cin && !roleHidden.includes('cin');
  const cinClients = useMemo(
    () => [...new Set(spocList.data?.data.map(r => r.client.id) ?? [])],
    [spocList.data]
  );
  const cins = useQuery({
    queryKey: ['spocs', 'client-cins', cinClients],
    queryFn: () => spocsApi.clientCins(cinClients),
    enabled: view === 'spocs' && cinShown && cinClients.length > 0,
    staleTime: 60_000,
  });
  // from the answers only, not the query objects (new on every render): new rows redraw the grid
  const spocRows = useMemo(() => {
    const ex = spocExtras.data;
    if (!spocList.data || (!ex && !cins.data)) return spocList.data;
    return {
      ...spocList.data,
      data: spocList.data.data.map(r => {
        const row = ex?.[r.id] ? { ...r, ...ex[r.id] } : r;
        return cins.data ? withCin(row, cins.data) : row;
      }),
    };
  }, [spocList.data, spocExtras.data, cins.data]);
  const spocListMerged = {
    data: spocRows,
    isLoading: spocList.isLoading,
    isFetching: spocList.isFetching,
    isPlaceholderData: spocList.isPlaceholderData,
    error: spocList.error,
    refetch: spocList.refetch,
  };
  /** every row of the slice for the table's ⋯ export, with the columns that load after the list */
  const exportRows = async (p: ListParams) => {
    // the slice wins: the table's own (empty) search must not clear the dashboard's
    const rows = await fetchAllPages(spocsApi.list, { ...p, ...(facetParams as ListParams) });
    const extras: Awaited<ReturnType<typeof spocsApi.rowExtras>> = {};
    const found: Record<string, string> = {};
    const chunks: (() => Promise<unknown>)[] = [];
    for (let i = 0; i < rows.length; i += 100)
      chunks.push(async () =>
        Object.assign(extras, await spocsApi.rowExtras(rows.slice(i, i + 100).map(r => r.id)))
      );
    const ids = cinShown ? [...new Set(rows.map(r => r.client.id))] : [];
    for (let i = 0; i < ids.length; i += 500)
      chunks.push(async () =>
        Object.assign(found, await spocsApi.clientCins(ids.slice(i, i + 500)))
      );
    // three at a time: the screen's own requests keep their turn
    await Promise.all(
      [0, 1, 2].map(async () => {
        for (let next = chunks.shift(); next; next = chunks.shift()) await next();
      })
    );
    return rows.map(r => withCin(extras[r.id] ? { ...r, ...extras[r.id] } : r, found));
  };
  const [exporting, setExporting] = useState(false);
  const [csrList, setCsrList] = useState(false);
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
  const [hubWa, setHubWa] = useState<WaTab | undefined>(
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
  // E4 Create & Assign: open on its own, for one client, or with the SPOCs ticked here / in Saved Templates
  const [createOpen, setCreateOpen] = useState<CreatePreset | true | null>(null);

  // ── records: CASPA "Summary" — the SAME SPOC slice, grouped by client ──
  const [csort, setCsort] = useState<{ by: ClientSummarySort; dir: 'asc' | 'desc' }>({
    by: 'spocs',
    dir: 'desc',
  });
  const clientSumParams = useMemo(() => {
    const { sortBy: _b, sortDir: _d, page: _p, limit: _l, ...rest } = spocParams;
    void _b;
    void _d;
    void _p;
    void _l;
    return {
      ...rest,
      page: cgrid.state.page,
      limit: cgrid.state.limit,
      sortBy: (cgrid.state.sort?.id as ClientSummarySort | undefined) ?? csort.by,
      sortDir: cgrid.state.sort ? (cgrid.state.sort.desc ? 'desc' : 'asc') : csort.dir,
    };
  }, [spocParams, csort, cgrid.state.page, cgrid.state.limit, cgrid.state.sort]);
  const clientList = useQuery({
    queryKey: ['spocs', 'client-summary', clientSumParams],
    queryFn: () => spocsApi.clientSummary(clientSumParams),
    enabled: view === 'clients' && canSpocs && !settling,
    placeholderData: keepPreviousData,
  });
  /** the list on screen has answered: what waits behind it (choices, trends, small counts) may ask now */
  const listIn = !settling && (view === 'spocs' ? !spocList.isLoading : !clientList.isLoading);
  const mineRows = view === 'spocs' ? spocList.data?.meta.total : clientList.data?.meta.total;
  const mineShown = view === 'spocs' ? spocList : clientList;
  if (
    !mineEmpty &&
    owner === 'me' &&
    (canSpocs ? mineShown.isSuccess && !mineShown.isPlaceholderData && mineRows === 0 : canClients)
  )
    setMineEmpty(true);
  // one cached request already serving the filter dropdowns; TOTAL and the tab sizes ride along.
  // Heavy the first time, so the list goes first
  const scope = useQuery({
    queryKey: ['spocs', 'filter-options'],
    queryFn: () => spocsApi.filterOptions(),
    staleTime: 10 * 60 * 1000,
    enabled: canSpocs && listIn,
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
  // (coverageParams, shared with the Category Report page)
  const summaryParams = useMemo(() => coverageParams(spocParams, owner), [spocParams, owner]);
  const filterQs = String(summaryParams.f ?? '');
  // the reports count this same slice: they get the whole address, plus the table's own column filters
  const reportLink = (path: string) =>
    reportHref(path, hrefWith({ owner, page: 1 }), grid.state.filters);
  const categoryReportHref = reportLink('/category-report');
  const programsHref = reportLink('/programs');

  const [spocSummaryOpen, setSpocSummaryOpen] = useState(false);
  const [scopeList, setScopeList] = useState<ScopeClientList | null>(null);
  const summary = useQuery({
    queryKey: ['coverage', 'summary', summaryParams],
    queryFn: () => coverageApi.summary(summaryParams),
    enabled: canClients && !settling,
  });
  // the charts row — tenant-wide trends, so no scope params (see getCoverageTrends)
  const trends = useQuery({
    queryKey: ['coverage', 'trends'],
    queryFn: () => coverageApi.trends(),
    enabled: canClients && listIn,
  });
  const d = summary.data;

  // the segment tabs show the whole scope (filter-options) until anything narrows the list —
  // owner, BU, SL, panel, chips, pills, search — then they count under every filter but the tab
  const segParams = useMemo(() => {
    const { segment: _s, ...rest } = drillParams;
    void _s;
    return rest;
  }, [drillParams]);
  // 📋 SPOC Activity opens on the service line picked here, that line only (CASPA ?sl=…&lock=1)
  const activityLine = slPicked
    ? ({ KAAS: 'KaaS', TAAS: 'TaaS' }[slPicked.code ?? ''] ?? slPicked.code ?? slPicked.name)
    : '';
  const activityHref = activityLine
    ? `/spoc-activity?sl=${encodeURIComponent(activityLine)}&lock=1`
    : '/spoc-activity';
  // its figures take some seconds the first time, then the server keeps them 15 minutes: ask for them as CASPA does,
  // once the dashboard's own numbers have had their turn, or as soon as the pointer reaches the button
  const warmed = useRef<string | null>(null);
  const warmActivity = (line: string) => {
    if (warmed.current === line) return;
    warmed.current = line;
    void spocActivityApi.get(line ? { sl: line } : {}).catch(() => undefined);
  };
  useEffect(() => {
    const t = setTimeout(() => warmActivity(activityLine), 15_000);
    return () => clearTimeout(t);
  }, [activityLine]);
  const segFiltered = !!filterQs || !!buId || !!slId || owner !== 'all';
  const tab = tabOf(spocParams, units);
  // developers start on the priority designations when a tab brings them back to B2B
  const prioBack = user?.caspaUserType === 35 && !u.desAll;

  // the Leads board + Call priority open from the funnel buttons; carry the dashboard's owner and
  // its whole filter slice (panel filters + BU + SL + segment) so the board shows the same count
  // the button did — "every filter moves every number", in the pop-up too
  const sliceF = useMemo(() => {
    const sp = new URLSearchParams(filterQs);
    if (buId) sp.set('businessUnitId', buId);
    if (slId) sp.set('serviceLineId', slId);
    if (seg) sp.set('segment', seg);
    return sp.toString();
  }, [filterQs, buId, slId, seg]);
  const sliceQs = `owner=${owner}${sliceF ? `&f=${encodeURIComponent(sliceF)}` : ''}`;
  const leadsHref = (tab: string) => `/leads?tab=${tab}&${sliceQs}`;
  // the number on 📞 Call priority = the rows its list opens with (not the hand-set "call today" flag)
  const callCount = useQuery({
    queryKey: ['call-priority', 'count', owner, sliceF],
    queryFn: () =>
      callPriorityApi.count({
        owner: owner as 'me' | 'team' | 'all',
        ...(sliceF && { f: sliceF }),
      }),
    enabled: canSpocs && controls && listIn,
    placeholderData: keepPreviousData,
  });
  // on B2G the industry tabs lead back to B2B, so they count there
  const industryParams = useMemo(
    () => ({
      ...withTab(segParams, 'it', { b2g: units.b2g, b2b: units.b2b }, prioBack),
      segment: undefined,
    }),
    [segParams, units.b2g, units.b2b, prioBack]
  );
  const segCounts = useQuery({
    queryKey: ['spocs', 'segments', industryParams],
    queryFn: () => spocsApi.segments(industryParams),
    enabled: canSpocs && segFiltered && listIn,
    placeholderData: keepPreviousData,
  });
  const depTabs = useDepTabs(segParams, units, canSpocs && controls && listIn);
  const onB2g = !!units.b2g && buId === units.b2g;
  /** SPOCs behind a tab = what its click lists */
  const behind = (value: string): number | undefined => {
    if (isDepTab(value)) return depTabs.data?.counts[value];
    if (!value && onB2g) return depTabs.data?.counts.all;
    const of = SEGMENTS.find(t => t.value === value)!.of;
    return segFiltered ? segCounts.data?.[of] : scope.data?.segments[of];
  };

  const list = view === 'spocs' ? spocList : clientList;
  const total = (view === 'spocs' ? spocList.data?.meta.total : clientList.data?.meta.total) ?? 0;
  // CASPA's TOTAL / FILTERED pair counts SPOCs in both views; the Clients table says how many clients
  const filteredSpocs = view === 'spocs' ? total : (clientList.data?.totals.spocs ?? 0);
  const shown = (view === 'spocs' ? spocList.data?.data.length : clientList.data?.rows.length) ?? 0;
  const pages = Math.max(
    1,
    (view === 'spocs' ? spocList.data?.meta.pages : clientList.data?.meta.pages) ?? 1
  );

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
            name: `${s.firstName} ${s.lastName ?? ''}`.trim(),
            designation: s.designation ?? null,
            client: s.client.name,
            phone: s.phone ?? null,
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
      onSelect: () => setCreateOpen({ clientId: s.client.id, clientName: s.client.name }),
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
        groups: viewGroups,
        // an edit can move a gap chip (a blank e-mail just got filled), so the counts are
        // refreshed — never the list, which InlineCell patches in place (page and ticks survive)
        onEdited: () => void qc.invalidateQueries({ queryKey: ['coverage'] }),
        actions: s => (
          <RowActionsButton
            items={() => menuItems(spocMenuRef.current, s)}
            label={[s.firstName, s.lastName].filter(Boolean).join(' ')}
          />
        ),
      }),
    [canEditSpocs, isSuperAdmin, roleHidden, viewGroups, qc]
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
      onSelect: () => setCreateOpen({ clientId: c.id, clientName: c.name }),
    },
    can('clients.update') && {
      label: 'Edit',
      icon: Pencil,
      separatorBefore: true,
      onSelect: () => router.push(`/clients/${c.id}?edit=1`),
    },
  ];
  const clientMenuRef = useRef(clientMenu);
  useEffect(() => {
    clientMenuRef.current = clientMenu;
  });
  // Skilling / Placement counts open the client's programmes
  const [progFor, setProgFor] = useState<{
    id: string;
    name: string;
    kind: 'skilling' | 'placement';
  } | null>(null);
  // the SPOC, campaign and WhatsApp counts open their own lists
  const [summaryPop, setSummaryPop] = useState<{
    client: ClientSummaryRow;
    what: SummaryPopup;
  } | null>(null);
  const summaryRows = clientList.data?.rows;
  const summaryAvailable = clientList.data?.available;
  const summaryColumns = useMemo(
    () =>
      summaryGridColumns({
        available: summaryAvailable,
        showCapital: (summaryRows ?? []).some(
          r => r.authorisedCapitalRs != null || r.authorisedCategory != null
        ),
        maxSpocs: (summaryRows ?? []).reduce((m, r) => Math.max(m, r.spocs), 0),
        onProgrammes: (r, kind) => setProgFor({ id: r.id, name: r.name, kind }),
        onOpen: (client, what) => setSummaryPop({ client, what }),
        groups: viewGroups,
        actions: r => (
          <RowActionsButton items={() => menuItems(clientMenuRef.current, r)} label={r.name} />
        ),
      }),
    [summaryRows, summaryAvailable, viewGroups]
  );
  // the summary answers { rows, totals }; the grid reads { data, meta }
  const summaryQuery = {
    data: clientList.data ? { data: clientList.data.rows, meta: clientList.data.meta } : undefined,
    isLoading: clientList.isLoading,
    isFetching: clientList.isFetching,
    isPlaceholderData: clientList.isPlaceholderData,
    error: clientList.error,
    refetch: clientList.refetch,
  };

  // the buttons over the records (both views)
  // CASPA's campaign and report buttons (folded into two menus, 24 Dec). They sit in the button row, as in CASPA;
  // with that row folded away they move to the table's header, so they are never out of reach.
  const campaignButtons = (
    <>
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
          <DropdownMenuItem asChild>
            <Link href={`/campaigns${slice ? `?${slice}` : ''}`}>
              <FileStack /> Campaign list
            </Link>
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
      <Button
        size="sm"
        variant="outline"
        title="WhatsApp Pre-Campaign: who was messaged, results, create, templates, approvals, report"
        className="border-emerald-200 text-[#128C7E] hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
        onClick={() => {
          setHubWa('status');
          setHubOpen(true);
        }}
      >
        <WhatsAppIcon /> WhatsApp
      </Button>
    </>
  );
  const reportsMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <BarChart3 /> Reports <ChevronDown className="opacity-70" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuItem asChild>
          <Link href={activityHref} scroll={false}>
            <Activity /> SPOC activity
          </Link>
        </DropdownMenuItem>
        {(isSuperAdmin || user?.caspaUserType === 8) && (
          <DropdownMenuItem asChild>
            <Link href="/sales-review" scroll={false}>
              <TrendingUp /> Sales report
            </Link>
          </DropdownMenuItem>
        )}
        {(isSuperAdmin || can('clients.assign')) && (
          <DropdownMenuItem
            onSelect={() => router.push(reportLink('/assigned-report'), { scroll: false })}
          >
            <Compass /> Assigned report
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link href={programsHref} scroll={false}>
            <Target /> Programs
          </Link>
        </DropdownMenuItem>
        {can('client_financials.read') && (
          <DropdownMenuItem onSelect={() => setCsrList(true)}>
            <IndianRupee /> CSR spent list
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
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
      {!controls && (
        <>
          {campaignButtons}
          {reportsMenu}
        </>
      )}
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
    </div>
  );

  return (
    // the whole slice scrolls (the stats above can be tall); the table takes its natural
    // height and its header sticks to the top of this scroll area
    // overflow-x-hidden: a wide table must scroll inside its own box, never drag the cards with it
    <div className="flex min-w-0 flex-col gap-3 overflow-x-clip">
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
          ready={listIn}
          open={filterDlg.open}
          onOpenChange={open => setFilterDlg(d => ({ ...d, open, ...(!open && { focus: null }) }))}
          focusKey={filterDlg.focus}
          viewGroups={viewGroups}
          idList={
            canIdList ? (
              <IdListFilter value={u.idset} onChange={idset => setSlice({ idset })} />
            ) : undefined
          }
        />
        <SavedViews current={u} onApply={setU} />
        <div
          className="flex items-center rounded-lg border p-0.5"
          role="group"
          aria-label="Show or hide"
        >
          <FoldButton
            on={controls}
            onClick={toggleControls}
            icon={SlidersHorizontal}
            label="Controls"
            title="Segments, Call priority / MQL / SQL, Quick filters, Approvals, Campaigns"
          />
          <FoldButton
            on={stats}
            onClick={toggleStats}
            icon={BarChart3}
            label="Stats"
            title="The number cards, and the charts & breakdowns under them"
          />
        </div>
        {/* with the controls folded, the two numbers that matter stay in sight */}
        {!controls && (
          <div className="flex items-center gap-3">
            <Figure2 label="Total" value={scope.data?.total} loading={scope.isPending} />
            <Figure2 label="Filtered" value={filteredSpocs} loading={list.isLoading} />
          </div>
        )}
      </div>

      {/* ── what the panel is currently narrowing to, and the way out of it ── */}
      {u.client && (
        <p className="rounded-md bg-violet-500/10 px-3 py-1.5 text-[13px]">
          Showing only client <b>{u.clientName || 'picked in the CSR Spent list'}</b> ·{' '}
          <button
            type="button"
            className="font-semibold text-primary hover:underline"
            onClick={() => setSlice({ client: '', clientName: '' })}
          >
            Show all clients
          </button>
        </p>
      )}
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
                client: '',
                clientName: '',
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
      {controls && (
        <div className="flex flex-wrap items-center gap-2">
          <SegmentTabs
            value={tab}
            // a tab with nothing behind it is shown, not hidden: people ask where it went.
            // CASPA does the same with its IMPL_AVAILABLE / ITEXP_AVAILABLE flags.
            tabs={[
              ...SEGMENTS.filter(t => t.value !== 'itexp' || isSuperAdmin),
              ...(depTabs.data?.tabs ?? []).map(d => ({ value: d, label: d })),
            ].map(t => ({ ...t, count: behind(t.value) }))}
            onPick={v => setSlice(tabPatch(segParams, v, units, prioBack))}
          />

          {/* CASPA leads with these two numbers: what you could see, and what you are seeing */}
          <div className="ml-auto flex items-center gap-4">
            <Figure2 label="Total" value={scope.data?.total} loading={scope.isPending} />
            <Figure2
              label="Filtered"
              value={filteredSpocs}
              loading={list.isLoading}
              accent={
                scope.data !== undefined && filteredSpocs !== scope.data.total
                  ? 'primary'
                  : undefined
              }
            />
          </div>
        </div>
      )}

      {controls && (
        <>
          {/* ── action pills: funnel filters (live counts) + the CASPA surfaces ── */}
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Work this slice"
            {...tourTarget('ws-pills')}
          >
            {campaignButtons}
            {/* the rest of CASPA's toolbar: each opens full screen over the Dashboard (the
                pages are intercepted in dashboard/@modal), like CASPA's overlays */}
            <Button
              asChild
              variant="outline"
              size="sm"
              title="Campaign approvals: waiting for me, created by me, all (CASPA Approvals)"
              className="border-teal-200 text-teal-700 hover:bg-teal-50 dark:border-teal-900 dark:text-teal-300"
            >
              <Link href="/campaign-approvals" scroll={false}>
                <CheckCheck /> Approvals
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="sm"
              title="Calls, meetings and follow-ups logged against SPOCs"
              className="border-sky-200 text-sky-700 hover:bg-sky-50 dark:border-sky-900 dark:text-sky-300"
            >
              <Link
                href={activityHref}
                scroll={false}
                onMouseEnter={() => warmActivity(activityLine)}
              >
                <Activity /> SPOC Activity
              </Link>
            </Button>
            <Pill
              label={owner === 'me' ? 'My Call Priority' : 'Call Priority'}
              icon={Phone}
              count={callCount.data?.count}
              loading={callCount.isLoading}
              active={mark === 'call'}
              onClick={() => router.push(`/call-priority?${sliceQs}`, { scroll: false })}
              colour="rose"
            />
            <Pill
              label={owner === 'me' ? 'My Pre MQL' : 'Pre MQL'}
              icon={Target}
              count={d?.funnel.preMql}
              loading={summary.isLoading}
              active={mark === 'premql'}
              onClick={() => router.push(leadsHref('pre'), { scroll: false })}
              colour="fuchsia"
            />
            <Pill
              label={owner === 'me' ? 'My MQL' : 'MQL'}
              icon={Target}
              count={d?.funnel.mql}
              loading={summary.isLoading}
              active={mark === 'mql'}
              onClick={() => router.push(leadsHref('mql'), { scroll: false })}
              colour="orange"
            />
            <Pill
              label={owner === 'me' ? 'My SQL' : 'SQL'}
              icon={TrendingUp}
              count={d?.funnel.sql}
              loading={summary.isLoading}
              active={mark === 'sql'}
              onClick={() => router.push(leadsHref('sql'), { scroll: false })}
              colour="emerald"
            />
            {mark !== 'none' && (
              <Button variant="ghost" size="sm" onClick={() => setMark('none')}>
                Clear filter
              </Button>
            )}
            <Button
              asChild
              variant="outline"
              size="sm"
              title="Clients and SPOCs per category - click a number for those records"
              className="border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-900 dark:text-indigo-300"
            >
              <Link href={categoryReportHref} scroll={false}>
                <BarChart3 /> Category Report
              </Link>
            </Button>
            {reportsMenu}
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
                    <span className="text-xs font-medium text-muted-foreground">Missing data</span>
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
                    <span className="text-xs font-medium text-muted-foreground">Has data</span>
                    <Chip
                      label="Has email"
                      count={d?.reach.email}
                      loading={summary.isLoading}
                      active={chips.has.includes('email')}
                      onClick={() => setChips(c => toggleGap(c, 'has', 'email'))}
                      tone="success"
                    />
                    <Chip
                      label="Has mobile"
                      count={d?.reach.mobile}
                      loading={summary.isLoading}
                      active={chips.has.includes('phone')}
                      onClick={() => setChips(c => toggleGap(c, 'has', 'phone'))}
                      tone="success"
                    />
                    <Chip
                      label="Has LinkedIn"
                      count={d?.reach.linkedin}
                      loading={summary.isLoading}
                      active={chips.has.includes('linkedin')}
                      onClick={() => setChips(c => toggleGap(c, 'has', 'linkedin'))}
                      tone="success"
                    />
                    <Chip
                      label="Has email & mobile"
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
                      label="WhatsApp not sent"
                      count={d?.reach.waNotSent}
                      loading={summary.isLoading}
                      active={wa === 'not'}
                      onClick={() => pick('wa', 'not')}
                      tone="danger"
                    />
                    <Chip
                      label="No SPOC"
                      count={d?.clients.withoutSpoc}
                      loading={summary.isLoading}
                      active={false}
                      onClick={() => setScopeList('none')}
                      tone="danger"
                      title="Clients in this view with zero SPOC records: opens the list"
                    />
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
                    <Button variant="ghost" size="xs" asChild>
                      <Link
                        href={programsHref}
                        scroll={false}
                        title="Clients with / without Skilling Programs and Placement Execution"
                      >
                        <Target className="text-violet-600" /> Programs
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => setSpocSummaryOpen(true)}
                      title="CASPA SPOC Summary: SPOCs per designation or role, with email / mobile / LinkedIn gaps, with download"
                    >
                      <BarChart3 className="text-sky-600" /> SPOC Summary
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
          </div>
        </>
      )}

      {stats && (
        <>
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
              onOpen={() => setScopeList('all')}
            />
            <Figure
              label="Clients"
              value={d?.clients.withSpoc}
              loading={summary.isLoading}
              sub="distinct in view · with SPOC"
              tone="success"
              href={hrefWith({ view: 'clients', page: 1 })}
            />
            <Figure
              label="No SPOC"
              value={d?.clients.withoutSpoc}
              loading={summary.isLoading}
              sub="in scope, no SPOC in this view"
              tone="danger"
              onOpen={() => setScopeList('none')}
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
              sub={`${fmtNumber(d?.spocs.duplicateEmails ?? 0)} repeated · ${fmtNumber(d?.spocs.duplicateRows ?? 0)} rows · ${fmtNumber(d?.reach.noEmail ?? 0)} blank`}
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
              sub={`${fmtNumber(d?.spocs.duplicateMobiles ?? 0)} repeated · ${fmtNumber(d?.spocs.duplicateMobileRows ?? 0)} rows · ${fmtNumber(d?.spocs.blankMobiles ?? 0)} blank`}
              subHref={hrefWith({ view: 'spocs', dupMobile: true, page: 1 })}
              subTitle={`Open the ${fmtNumber(d?.spocs.duplicateMobileRows ?? 0)} SPOC rows on a repeated number`}
            />
            {/* SL2 — CASPA's assignment + call-status cards (getAssignEmpStats / getCallStatusStats) */}
            <Figure
              label="Assigned"
              value={d?.assignment?.clientsAssigned}
              loading={summary.isLoading}
              tone="success"
              onOpen={() => setScopeList('assigned')}
              sub={`${fmtNumber(d?.assignment?.clientsUnassigned ?? 0)} unassigned`}
              onSub={() => setScopeList('unassigned')}
              subTitle={`Counted on the clients that have a SPOC in this view (CASPA's rule) — ${fmtNumber(d?.assignment?.spocsAssigned ?? 0)} SPOCs on assigned clients`}
            />
            <Figure
              label="Called"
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
              sub="represented"
              href={categoryReportHref}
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
          onCampaign={spocIds => setCreateOpen({ spocIds, category: 'CSR', ticked: true })}
        />
      )}

      {/* ── CASPA's row above the table: the WhatsApp filter and its summary, then Modified ── */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button
          size="sm"
          variant={showWaRow ? 'secondary' : 'outline'}
          aria-expanded={showWaRow}
          disabled={waFilterOn(waValue)}
          onClick={() => setWaOpen(o => !o)}
          title="Show / hide the WhatsApp filter: status, message, sent dates"
        >
          <WhatsAppIcon className="text-[#25D366]" /> WhatsApp filter
          <ChevronDown className={cn('transition-transform', showWaRow && 'rotate-180')} />
        </Button>
        <ModifiedRow
          from={u.modFrom}
          to={u.modTo}
          onChange={(modFrom, modTo) => setSlice({ modFrom, modTo })}
        />
      </div>
      {showWaRow && <WhatsAppFilterRow value={waValue} onChange={p => setSlice(p)} />}
      {(showWaRow || wa === 'sent') && (
        <WhatsAppBar
          params={facetParams}
          active={u.waSt}
          onPick={st => {
            setWaOpen(true);
            setSlice({ waSt: u.waSt === st ? '' : st });
          }}
          onReport={() => {
            setHubWa('report');
            setHubOpen(true);
          }}
        />
      )}

      {view === 'spocs' ? (
        <OpenHistory value={openHistory}>
          <DataTable<Spoc>
            id="dashboard-spocs"
            columnPicker
            table={grid}
            query={spocListMerged}
            columns={gridColumns}
            defaultColumnOrder={SPOC_GRID_ORDER}
            columnAccess={{ table: WS_ACCESS_TABLE, columns: gridColumns }}
            rowMenu={spocMenu}
            rowLabel={s => [s.firstName, s.lastName].filter(Boolean).join(' ')}
            rowHref={s => `/spocs/${s.id}`}
            searchable={false}
            headerFilters={spocHeaderFilters}
            title="SPOCs"
            titleHint="Every SPOC in this slice — right-click a row for its actions, click a heading to sort, Columns to choose and arrange"
            actions={tableActions}
            selection={gridSelection}
            resetKey={sliceKey}
            fetchAll={exportRows}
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
        </OpenHistory>
      ) : (
        <DataTable<ClientSummaryRow>
          id="dashboard-clients"
          columnPicker
          table={cgrid}
          query={summaryQuery}
          columns={summaryColumns}
          defaultColumnOrder={SUMMARY_ORDER}
          rowMenu={clientMenu}
          rowLabel={r => r.name}
          rowHref={r => `/clients/${r.id}`}
          searchable={false}
          title="Clients"
          titleHint="CASPA's Summary: every client of this slice with its SPOC and reach counts — click a heading to sort"
          actions={tableActions}
          resetKey={sliceKey}
          banner={
            clientList.data?.totals && (
              <p className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">
                  All · {fmtNumber(clientList.data.totals.clients)} clients
                </span>
                <span>{fmtNumber(clientList.data.totals.spocs)} SPOCs</span>
                <span>{fmtNumber(clientList.data.totals.withEmail)} with email</span>
                <span>{fmtNumber(clientList.data.totals.withMobile)} with mobile</span>
                <span>{fmtNumber(clientList.data.totals.withBoth)} with both</span>
                <span>{fmtNumber(clientList.data.totals.campaigns)} campaigns</span>
                <span>{fmtNumber(clientList.data.totals.whatsapp)} WhatsApp</span>
              </p>
            )
          }
          fetchAll={async p => {
            const out: ClientSummaryRow[] = [];
            for (let pg = 1; pg <= 500; pg++) {
              const d = await spocsApi.clientSummary({
                ...clientSumParams,
                ...p,
                page: pg,
                limit: 100,
              });
              out.push(...d.rows);
              if (pg >= d.meta.pages) break;
            }
            return out;
          }}
          exportName="dashboard-clients"
          savedViews
          empty={{
            title: 'Nothing in this slice',
            description:
              'No client has a SPOC under these filters. Clear a filter, or widen the owner to Everyone.',
          }}
        />
      )}

      {summaryPop?.what === 'campaigns' ? (
        <ClientCampaignsDialog client={summaryPop.client} onClose={() => setSummaryPop(null)} />
      ) : summaryPop?.what === 'whatsapp' ? (
        <ClientWhatsappDialog client={summaryPop.client} onClose={() => setSummaryPop(null)} />
      ) : (
        summaryPop && (
          <ClientSpocsDialog
            client={summaryPop.client}
            params={drillParams}
            initial={summaryPop.what}
            onClose={() => setSummaryPop(null)}
          />
        )
      )}
      {scopeList && (
        <ScopeClientsDialog
          initial={scopeList}
          params={summaryParams as ListParams}
          onClose={() => setScopeList(null)}
        />
      )}
      {progFor && (
        <ClientProgrammesDialog
          clientId={progFor.id}
          name={progFor.name}
          initial={progFor.kind}
          onClose={() => setProgFor(null)}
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
          onClient={c => {
            setCsrList(false);
            setSlice({ view: 'clients', client: c.id, clientName: c.name });
          }}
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
          spocId={historyFor.spocId}
          params={drillParams}
          onClose={() => setHistoryFor(null)}
        />
      )}
      {waFor && (
        <WhatsAppContactDialog
          spocId={waFor.id}
          name={waFor.name}
          designation={waFor.designation}
          client={waFor.client}
          phone={waFor.phone}
          onClose={() => setWaFor(null)}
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

/** an action pill: its live count, and it toggles the table filter */
/** CASPA's footer: which rows these are, of how many, and how to reach the rest */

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
  'No SPOC': UserX,
  SPOCs: Users,
  'Unique emails': Mail,
  'Unique mobiles': Smartphone,
  Assigned: UserCheck,
  Called: PhoneCall,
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
  onOpen,
  subHref,
  onSub,
  subTitle,
}: {
  label: string;
  value?: number;
  sub?: string;
  loading: boolean;
  tone?: 'success' | 'danger' | 'info';
  href?: string;
  /** opens the records in a pop-up instead of a link */
  onOpen?: () => void;
  /** a second link on the sub line (CASPA's "N repeated") — then the card is not one big link */
  subHref?: string;
  onSub?: () => void;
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
        <span
          className="truncate text-[10px] font-semibold tracking-wide text-muted-foreground uppercase"
          title={label}
        >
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
          <span className="line-clamp-2 text-[10px] leading-tight text-muted-foreground">
            {sub}
          </span>
        )}
      </span>
    </>
  );
  const cls =
    'flex min-w-0 items-center gap-2.5 rounded-lg border border-border bg-card px-2.5 py-2';
  const numberCls = cn(
    'w-fit text-left text-xl leading-tight font-semibold tabular hover:underline',
    colour
  );
  const subCls =
    'line-clamp-2 text-left text-[10px] leading-tight text-muted-foreground hover:text-foreground hover:underline';
  if (subHref || onSub)
    return (
      <div className={cls}>
        {badge}
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
            {label}
          </span>
          {loading ? (
            <Skeleton className="my-0.5 h-6 w-16" />
          ) : onOpen ? (
            <button type="button" onClick={onOpen} className={numberCls}>
              {fmtNumber(value ?? 0)}
            </button>
          ) : (
            <Link href={href ?? '#'} className={numberCls}>
              {fmtNumber(value ?? 0)}
            </Link>
          )}
          {onSub ? (
            <button type="button" onClick={onSub} title={subTitle} className={subCls}>
              {sub}
            </button>
          ) : (
            <Link href={subHref ?? '#'} title={subTitle} className={subCls}>
              {sub}
            </Link>
          )}
        </span>
      </div>
    );
  return onOpen ? (
    <button
      type="button"
      onClick={onOpen}
      className={cn(cls, 'text-left transition-colors hover:bg-muted/50')}
    >
      {body}
    </button>
  ) : href ? (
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

/** the funnel buttons, each in its own soft colour (sift's palette, not a copy of CASPA's) so they read
 *  at a glance; filled when it is the filter in force */
const PILL_COLOUR = {
  rose: {
    idle: 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300',
    on: 'border-rose-600 bg-rose-600 text-white hover:bg-rose-700',
    badge: 'bg-rose-600 text-white',
  },
  fuchsia: {
    idle: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700 hover:bg-fuchsia-100 dark:border-fuchsia-900 dark:bg-fuchsia-950/40 dark:text-fuchsia-300',
    on: 'border-fuchsia-600 bg-fuchsia-600 text-white hover:bg-fuchsia-700',
    badge: 'bg-fuchsia-600 text-white',
  },
  orange: {
    idle: 'border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100 dark:border-orange-900 dark:bg-orange-950/40 dark:text-orange-300',
    on: 'border-orange-600 bg-orange-600 text-white hover:bg-orange-700',
    badge: 'bg-orange-600 text-white',
  },
  emerald: {
    idle: 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300',
    on: 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700',
    badge: 'bg-emerald-600 text-white',
  },
} as const;

function Pill({
  label,
  icon: Icon,
  count,
  loading,
  active,
  disabled,
  onClick,
  colour,
}: {
  label: string;
  icon: typeof Phone;
  count?: number;
  loading: boolean;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  colour: keyof typeof PILL_COLOUR;
}) {
  const c = PILL_COLOUR[colour];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      title={active ? `Showing ${label} — click to clear` : `Show only ${label}`}
      className={cn(
        'inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-[13px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40',
        active ? c.on : c.idle
      )}
    >
      <Icon className="size-4" aria-hidden />
      {label}
      <span
        className={cn(
          'min-w-5 rounded-full px-1.5 py-0.5 text-center text-xs tabular',
          active ? 'bg-white/90 text-foreground' : c.badge
        )}
      >
        {loading ? '…' : fmtNumber(count ?? 0)}
      </span>
    </button>
  );
}

/** a remembered on/off (this browser) */
function useRemembered(key: string, dflt: boolean) {
  const [on, setOn] = useState(() => {
    try {
      const v = localStorage.getItem(key);
      return v === null ? dflt : v === '1';
    } catch {
      return dflt;
    }
  });
  const toggle = () =>
    setOn(o => {
      try {
        localStorage.setItem(key, o ? '0' : '1');
      } catch {
        /* not remembered */
      }
      return !o;
    });
  return [on, toggle] as const;
}

/** one half of the Controls | Stats show/hide pair */
function FoldButton({
  on,
  onClick,
  icon: Icon,
  label,
  title,
}: {
  on: boolean;
  onClick: () => void;
  icon: LucideIcon;
  label: string;
  title: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      title={`${on ? 'Hide' : 'Show'}: ${title}`}
      className={cn(
        'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
        on
          ? 'bg-primary/10 text-primary'
          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
      )}
    >
      <Icon className="size-3.5" />
      {label}
      {on ? <EyeOff className="size-3 opacity-60" /> : <Eye className="size-3 opacity-60" />}
    </button>
  );
}
