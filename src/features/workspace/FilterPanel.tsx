// File: FilterPanel.tsx
// Path: src/features/workspace/FilterPanel.tsx
//
// CASPA's "Show filters" panel (16 Dec 2026).
//
// Theirs is forty-odd dropdowns in a modal. Same reach here, and two things differ:
//
//   • every choice goes into the URL, so a filtered view is a link, and Back comes home to it
//   • like CASPA's filter_options, each dropdown is FACETED: when it opens it asks /spocs/facet for
//     the values left under all the OTHER filters set, with SPOC counts, commonest first. Its own
//     filter is left out, so ticking a second value never hides the first.
//
// A filter is one FacetPicker plus one key in FilterValues / EMPTY_FILTERS and the workspace's
// URL defaults — the API params are built from FilterValues generically.

'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FULLSCREEN_DIALOG,
} from '@/components/ui/dialog';
import { CONTROL } from '@/components/caspa/kit';
import { useLookups, useMasters } from '@/hooks/queries';
import {
  desigLine,
  isPriorityDesignation,
  type DesigLine,
} from '@/features/campaigns/desigPriority';
import { spocsApi, usersApi } from '@/lib/api/endpoints';
import { fmtNumber, fullName } from '@/lib/format';
import { CALL_STATUS_LABEL } from '@/types/callPriority';
import { cn } from '@/lib/utils';

export interface Choice {
  value: string;
  label: string;
  count?: number;
  /** ★ — e.g. a designation the priority choice already covers */
  star?: boolean;
}

/**
 * CASPA's "Priority designations (P1–P4)" (view_spoc_csr_dashboard.php L441–487): a TOPIC word
 * AND a LEVEL word. The server (spocClientFilters.ts) holds the same two patterns and does the
 * filtering; these only put the ★ beside the designations it covers.
 */
export const DES_PRIORITY_TOKEN = '__priority__';
const DES_PRIORITY_LABEL = '★ Priority designations';
// SL12: the ★ rule follows the one service line the roster is filtered to (KaaS / OEM, TaaS), else CSR's

/** the slice of the workspace URL state this panel owns */
export interface FilterValues {
  industryId: string[];
  clientCategoryId: string[];
  employeeSizeId: string[];
  csrFy: string[];
  groupName: string;
  listed: string;
  state: string[];
  district: string[];
  city: string[];
  pincode: string;
  designation: string;
  seniority: string[];
  roleCategoryId: string[];
  decisionAuthorityId: string[];
  orgTypeId: string[];
  revenueBandId: string[];
  sourceId: string[];
  salesStatusId: string[];
  erp: string;
  /** CASPA f_spoc_sales (SPOC By) and f_assigned_sales (the client's Assigned Sales) */
  handlerId: string[];
  assignedTo: string[];
  /** CASPA call_status; NONE = never called */
  callStatus: string[];
  /** CASPA "Modified" quick filter (mod_from / mod_to), YYYY-MM-DD */
  modFrom: string;
  modTo: string;
  /** CASPA breakdown drills: mailed = Camp S, whatsapp = WA */
  reached: string[];
  /** CASPA csr_category band; "N/A" = none */
  csrCategory: string[];
  /** CASPA's client filters: the client's own address (f_state, f_district, f_pincode, f_c_country) */
  cState: string[];
  cDistrict: string[];
  cPincode: string[];
  cCountry: string[];
  /** tbl_csr attributes (f_region … f_d_sub_sector) */
  region: string[];
  internshipType: string[];
  technologyType: string[];
  subCategory: string[];
  sector: string[];
  subSector: string[];
  implementingState: string[];
  yrIn: string[];
  /** the SPOC's km from our nearest office, CASPA's buckets */
  distance: string[];
  /** technographics, "ERP:SAP" pairs (f_tg_*) */
  tech: string[];
  /** CASPA f_spoc_designation: exact designations (commas sent as %2C) and/or DES_PRIORITY_TOKEN */
  desig: string[];
}

export const EMPTY_FILTERS: FilterValues = {
  industryId: [],
  clientCategoryId: [],
  employeeSizeId: [],
  csrFy: [],
  groupName: '',
  listed: '',
  state: [],
  district: [],
  city: [],
  pincode: '',
  designation: '',
  seniority: [],
  roleCategoryId: [],
  decisionAuthorityId: [],
  orgTypeId: [],
  revenueBandId: [],
  sourceId: [],
  salesStatusId: [],
  erp: '',
  handlerId: [],
  assignedTo: [],
  callStatus: [],
  modFrom: '',
  modTo: '',
  reached: [],
  csrCategory: [],
  cState: [],
  cDistrict: [],
  cPincode: [],
  cCountry: [],
  region: [],
  internshipType: [],
  technologyType: [],
  subCategory: [],
  sector: [],
  subSector: [],
  implementingState: [],
  yrIn: [],
  distance: [],
  tech: [],
  desig: [],
};

const REACHED_CHOICES = [
  { value: 'mailed', label: 'In an email campaign' },
  { value: 'whatsapp', label: 'WhatsApp sent' },
];

type Key = keyof FilterValues;

export const countActive = (v: FilterValues): number =>
  (Object.keys(EMPTY_FILTERS) as Key[])
    .filter(k => k !== 'modTo' || !v.modFrom)
    .reduce((n, k) => {
      const x = v[k];
      return n + (Array.isArray(x) ? (x.length ? 1 : 0) : x ? 1 : 0);
    }, 0);

/** CASPA's "n values selected": every ticked value, not every filter */
export const countValues = (v: FilterValues): number =>
  (Object.keys(EMPTY_FILTERS) as Key[])
    .filter(k => k !== 'modTo' || !v.modFrom)
    .reduce((n, k) => {
      const x = v[k];
      return n + (Array.isArray(x) ? x.length : x ? 1 : 0);
    }, 0);

/** CASPA .filter-label */
export const CAPTION =
  'text-[11px] font-bold tracking-wide whitespace-nowrap text-muted-foreground uppercase';

/** one multi-select dropdown, searchable, with the counts the data gave us */
function MultiPicker({
  label,
  options,
  value,
  onChange,
  loading,
  open,
  onOpenChange,
}: {
  label: string;
  options: Choice[];
  value: string[];
  onChange: (next: string[]) => void;
  loading?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [q, setQ] = useState('');
  const on = new Set(value);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = needle ? options.filter(o => o.label.toLowerCase().includes(needle)) : options;
    return list.slice(0, 200);
  }, [options, q]);

  return (
    <div className="flex flex-col gap-1">
      <span className={CAPTION}>{label}</span>
      <Popover {...(open !== undefined && { open })} {...(onOpenChange && { onOpenChange })}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={label}
            className={cn(
              CONTROL,
              'flex items-center justify-between gap-2 text-left',
              value.length > 0 && 'font-semibold text-amber-700 dark:text-amber-400'
            )}
          >
            <span className="truncate">
              {value.length === 0
                ? loading
                  ? 'Loading…'
                  : 'All'
                : value.length === 1
                  ? (options.find(o => o.value === value[0])?.label ?? '1 selected')
                  : `${value.length} selected`}
            </span>
            <ChevronDown className="size-3.5 shrink-0 opacity-60" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[max(16rem,var(--radix-popover-trigger-width))] overflow-hidden bg-popover p-0"
        >
          <div className="border-b border-border p-2">
            <Input
              value={q}
              onChange={e => setQ(e.target.value)}
              placeholder={`Search ${label.toLowerCase()}…`}
              className="h-8"
            />
          </div>
          <ScrollArea className="h-64 bg-popover [&_[data-slot=scroll-area-viewport]>div]:!block">
            <div className="p-1">
              {shown.length === 0 && (
                <p className="px-2 py-3 text-xs text-muted-foreground">
                  {loading ? 'Counting…' : 'Nothing matches.'}
                </p>
              )}
              {shown.map(o => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() =>
                    onChange(
                      on.has(o.value) ? value.filter(v => v !== o.value) : [...value, o.value]
                    )
                  }
                  className="flex w-full items-center gap-2 rounded-sm px-2 py-1 text-left text-sm hover:bg-muted/60"
                >
                  <Check
                    className={cn(
                      'size-3.5 shrink-0',
                      on.has(o.value) ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                  <span className="truncate">
                    {o.star && (
                      <span className="text-amber-500" title="Included in Priority designations">
                        ★{' '}
                      </span>
                    )}
                    {o.label}
                  </span>
                  {o.count !== undefined && (
                    <span className="ml-auto text-[11px] tabular text-muted-foreground">
                      {fmtNumber(o.count)}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </ScrollArea>
          {value.length > 0 && (
            <div className="border-t border-border p-1">
              <Button variant="ghost" size="sm" className="w-full" onClick={() => onChange([])}>
                Clear {label.toLowerCase()}
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}

/**
 * A MultiPicker whose choices are CASPA-style facets: fetched when it opens, under every other
 * filter in `params`, with SPOC counts. `labels` names ids (look-ups, people); `fallback` is what
 * shows before the first open; `prefix` keeps several pickers in one URL key ("ERP:" in `tech`).
 */
function FacetPicker({
  label,
  facet,
  params,
  value,
  onChange,
  labels,
  fallback,
  extra,
  prefix = '',
  commaSafe = false,
  decorate,
}: {
  label: string;
  facet: string;
  params: object;
  value: string[];
  onChange: (next: string[]) => void;
  labels?: Choice[];
  fallback?: Choice[];
  extra?: Choice[];
  prefix?: string;
  /** values may hold commas: keep them as %2C so the comma-joined URL and API lists survive */
  commaSafe?: boolean;
  decorate?: (c: Choice) => Choice;
}) {
  const [open, setOpen] = useState(false);
  const q = useQuery({
    queryKey: ['spocs', 'facet', facet, params],
    queryFn: () => spocsApi.facet({ ...params, key: facet }),
    enabled: open,
    staleTime: 60_000,
  });
  const mine = prefix ? value.filter(v => v.startsWith(prefix)) : value;
  const options: Choice[] = useMemo(() => {
    const names = new Map((labels ?? []).map(c => [c.value, c.label]));
    const src: Choice[] = q.data ?? fallback ?? labels ?? [];
    const enc = (v: string) => (commaSafe ? v.replaceAll(',', '%2C') : v);
    const list = src.map(o => {
      const c: Choice = {
        value: prefix + enc(o.value),
        label: names.get(o.value) ?? o.label,
        ...(o.count !== undefined && { count: o.count }),
      };
      return decorate ? decorate(c) : c;
    });
    for (const e of extra ?? []) if (!list.some(o => o.value === e.value)) list.push(e);
    // a value already picked stays on the list even when the other filters leave it at nought
    for (const v of mine)
      if (!list.some(o => o.value === v)) {
        const raw = v.slice(prefix.length).replaceAll('%2C', ',');
        list.push({ value: v, label: names.get(raw) ?? raw, count: 0 });
      }
    return list;
  }, [q.data, fallback, labels, extra, prefix, mine, commaSafe, decorate]);

  return (
    <MultiPicker
      label={label}
      options={options}
      value={mine}
      loading={open && q.isFetching}
      open={open}
      onOpenChange={setOpen}
      onChange={next =>
        onChange(prefix ? [...value.filter(v => !v.startsWith(prefix)), ...next] : next)
      }
    />
  );
}

/** CASPA's technographic columns (f_tg_*). "AI Digital Transformation" is left out: the
 *  ai_dt column does not exist in CASPA's database, so it has nothing to filter on. */
const TECHNOGRAPHICS: { code: string; label: string }[] = [
  { code: 'ERP', label: 'ERP' },
  { code: 'CLOUD', label: 'Cloud' },
  { code: 'CYBER_SECURITY', label: 'Cyber Security' },
  { code: 'INFRA', label: 'Infra' },
  { code: 'DNI', label: 'Data and Insight' },
  { code: 'APPLICATION', label: 'Application' },
  { code: 'CRM', label: 'CRM' },
  { code: 'LMS', label: 'LMS' },
  { code: 'HRMS', label: 'HRMS' },
  { code: 'TESTING', label: 'Testing' },
];

function TextFilter({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  return (
    <div className="flex flex-col gap-1">
      <span className={CAPTION}>{label}</span>
      <Input
        value={draft}
        placeholder={placeholder}
        className={CONTROL}
        onChange={e => setDraft(e.target.value)}
        onBlur={() => draft !== value && onChange(draft.trim())}
        onKeyDown={e => {
          if (e.key === 'Enter') onChange(draft.trim());
        }}
      />
    </div>
  );
}

function YesNo({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className={CAPTION}>{label}</span>
      <div className="flex gap-1">
        {[
          { v: '', t: 'All' },
          { v: 'yes', t: 'Yes' },
          { v: 'no', t: 'No' },
        ].map(o => (
          <Button
            key={o.v}
            type="button"
            size="sm"
            variant={value === o.v ? 'default' : 'outline'}
            className="h-9 flex-1 font-normal"
            onClick={() => onChange(o.v)}
          >
            {o.t}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** which clients-list view group a client filter belongs to (relevance, 25 Dec 2026) */
const FILTER_TOPIC: Partial<Record<string, string>> = {
  industryId: 'Company',
  clientCategoryId: 'Company',
  subCategory: 'Company',
  employeeSizeId: 'Company',
  yrIn: 'Company',
  listed: 'Company',
  groupName: 'Company',
  csrFy: 'CSR',
  csrCategory: 'CSR',
};

export function FilterPanel({
  value,
  onChange,
  params,
  idList,
  open: openProp,
  onOpenChange,
  focusKey,
  viewGroups,
  ready = true,
}: {
  value: FilterValues;
  onChange: (patch: Partial<FilterValues>) => void;
  /** the workspace's current list params (every filter, tab and chip) — the facets narrow by them */
  params: object;
  /** CASPA's "Client / SPOC IDs" upload — admins and developers only, so it comes in from outside */
  idList?: React.ReactNode;
  /** controlled from outside when a "filters on" chip opens the dialog on one filter */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** the filter (a FilterValues key) to scroll to and highlight */
  focusKey?: string | null;
  /** the business unit + service line view's groups (clients/businessViews.ts): a company or
   *  CSR filter that can't apply there is not offered — unless it is already on */
  viewGroups?: readonly string[];
  /** false while the screen behind it still loads its rows: the choices are fetched after them,
   *  unless the panel is open or a filter is on (its chip needs the name) */
  ready?: boolean;
}) {
  const [openSelf, setOpenSelf] = useState(false);
  const open = openProp ?? openSelf;
  const setOpen = (o: boolean) => (onOpenChange ? onOpenChange(o) : setOpenSelf(o));
  const [find, setFind] = useState('');
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setFind('');
  }
  const slMasters = useMasters('service-lines').data;
  const slParam = (params as { serviceLineId?: string | string[] }).serviceLineId;
  const slIds = Array.isArray(slParam) ? slParam : slParam ? String(slParam).split(',') : [];
  const slOne = slIds.length === 1 ? slMasters?.find(m => m.id === slIds[0]) : undefined;
  const desLine = desigLine(slOne ? (slOne.code ?? slOne.name) : null);
  const active = countActive(value);
  const picked = countValues(value);
  const enabled = ready || open || active > 0;

  // look-ups name the ids the facets return. Called one by one on purpose: a helper that wraps a
  // hook hides the call order from React, and the lint rule that says so is right.
  const industry = useLookups('INDUSTRY', { enabled });
  const category = useLookups('CLIENT_CATEGORY', { enabled });
  const empSize = useLookups('EMPLOYEE_SIZE', { enabled });
  const salesStatus = useLookups('SALES_STATUS', { enabled });
  const source = useLookups('SPOC_SOURCE', { enabled });
  const roleCat = useLookups('SPOC_ROLE', { enabled });
  const decision = useLookups('DECISION_AUTHORITY', { enabled });
  const orgType = useLookups('ORG_TYPE', { enabled });
  const revenue = useLookups('REVENUE_BAND', { enabled });

  // people, for SPOC By / Assigned Sales
  const people = useQuery({
    queryKey: ['users', 'options', 'workspace-filters'],
    queryFn: () => usersApi.options({ for: 'filter', limit: 500 }),
    staleTime: 10 * 60 * 1000,
    enabled,
  });
  const peopleChoices: Choice[] = (people.data ?? []).map(u => ({
    value: u.id,
    label: fullName(u),
  }));

  // what shows before a dropdown is first opened (whole-scope values with counts)
  const opts = useQuery({
    queryKey: ['spocs', 'filter-options'],
    queryFn: () => spocsApi.filterOptions(),
    staleTime: 10 * 60 * 1000,
    enabled: ready || open, // heavy, and no chip needs it
  });

  const asChoices = (rows?: { id: string; label: string }[]): Choice[] =>
    (rows ?? []).map(r => ({ value: r.id, label: r.label }));

  /** one faceted dropdown bound to one FilterValues key */
  const pick = (
    label: string,
    key: Key,
    more: { labels?: Choice[]; fallback?: Choice[]; extra?: Choice[] } = {}
  ) => (
    <FacetPicker
      label={label}
      facet={key}
      params={params}
      value={value[key] as string[]}
      onChange={v => onChange({ [key]: v } as Partial<FilterValues>)}
      {...more}
    />
  );

  // every filter as data: its label, the FilterValues keys it sets, and its control — so the
  // dialog can search them, count what is on per group, and scroll to one when a chip is clicked
  type Item = { label: string; keys: Key[]; node: React.ReactNode };
  const it = (label: string, keys: Key[], node: React.ReactNode): Item => ({
    label,
    keys,
    node,
  });
  const pk = (label: string, key: Key, more?: Parameters<typeof pick>[2]) =>
    it(label, [key], pick(label, key, more));

  // CASPA's three groups in its own order; what sift has on top of it closes each group
  const groups: { title: string; items: Item[] }[] = [
    {
      title: 'Client',
      items: [
        pk('Assigned Sales', 'assignedTo', { labels: peopleChoices }),
        pk('Client Category', 'clientCategoryId', { labels: asChoices(category.data) }),
        pk('CSR Spent FY', 'csrFy', { fallback: opts.data?.csrFy ?? [] }),
        pk('CSR Category', 'csrCategory', {
          fallback: opts.data?.csrCategory ?? [],
          extra: [{ value: 'N/A', label: 'N/A (none)' }],
        }),
        pk('Sub Category', 'subCategory'),
        it(
          'Group',
          ['groupName'],
          <TextFilter
            label="Group"
            placeholder="e.g. Tata"
            value={value.groupName}
            onChange={v => onChange({ groupName: v })}
          />
        ),
        pk('Industry', 'industryId', { labels: asChoices(industry.data) }),
        pk('State', 'cState'),
        pk('District', 'cDistrict'),
        pk('Pincode', 'cPincode'),
        pk('Country', 'cCountry'),
        pk('Region', 'region'),
        it(
          'Listed',
          ['listed'],
          <YesNo label="Listed" value={value.listed} onChange={v => onChange({ listed: v })} />
        ),
        pk('Technology Type', 'technologyType'),
        pk('Internship Type', 'internshipType'),
        pk('Emp Size', 'employeeSizeId', { labels: asChoices(empSize.data) }),
        pk('Yr. Incorporated', 'yrIn'),
        pk('Implementing State', 'implementingState'),
        pk('Sector', 'sector'),
        pk('Sub Sector', 'subSector'),
      ],
    },
    {
      title: 'Technographics',
      items: TECHNOGRAPHICS.map(t =>
        it(
          t.label,
          ['tech'],
          <FacetPicker
            key={t.code}
            label={t.label}
            facet={`tech:${t.code}`}
            prefix={`${t.code}:`}
            params={params}
            value={value.tech}
            onChange={v => onChange({ tech: v })}
          />
        )
      ),
    },
    {
      title: 'SPOC',
      items: [
        pk('State', 'state', { fallback: opts.data?.state ?? [] }),
        pk('District', 'district', { fallback: opts.data?.district ?? [] }),
        it(
          'Pincode',
          ['pincode'],
          <TextFilter
            label="Pincode"
            placeholder="e.g. 560100"
            value={value.pincode}
            onChange={v => onChange({ pincode: v })}
          />
        ),
        it(
          'ERP',
          ['erp'],
          <TextFilter
            label="ERP"
            placeholder="e.g. SAP"
            value={value.erp}
            onChange={v => onChange({ erp: v })}
          />
        ),
        pk('Distance', 'distance'),
        it(
          'Designation',
          ['desig'],
          <FacetPicker
            label="Designation"
            facet="desig"
            params={params}
            value={value.desig}
            onChange={v => onChange({ desig: v })}
            commaSafe
            extra={DES_PRIORITY_EXTRA}
            decorate={starPriority(desLine)}
          />
        ),
        pk('SPOC By', 'handlerId', { labels: peopleChoices }),
        pk('SPOC Status', 'salesStatusId', { labels: asChoices(salesStatus.data) }),
        it(
          'Modified Date',
          ['modFrom', 'modTo'],
          <ModifiedFilter
            from={value.modFrom}
            to={value.modTo}
            onChange={(modFrom, modTo) => onChange({ modFrom, modTo })}
          />
        ),
        ...(idList ? [it('Client ID / SPOC ID', [], idList)] : []),
        it(
          'Call Status',
          ['callStatus'],
          <MultiPicker
            label="Call Status"
            options={CALL_CHOICES}
            value={value.callStatus}
            onChange={v => onChange({ callStatus: v })}
          />
        ),
        it(
          'Reached By',
          ['reached'],
          <MultiPicker
            label="Reached By"
            options={REACHED_CHOICES}
            value={value.reached}
            onChange={v => onChange({ reached: v })}
          />
        ),
        pk('City', 'city', { fallback: opts.data?.city ?? [] }),
        it(
          'Designation Contains',
          ['designation'],
          <TextFilter
            label="Designation Contains"
            placeholder="e.g. CIO"
            value={value.designation}
            onChange={v => onChange({ designation: v })}
          />
        ),
        pk('Seniority', 'seniority', { fallback: opts.data?.seniority ?? [] }),
        pk('Role Category', 'roleCategoryId', { labels: asChoices(roleCat.data) }),
        pk('Decision Authority', 'decisionAuthorityId', { labels: asChoices(decision.data) }),
        pk('Org Type', 'orgTypeId', { labels: asChoices(orgType.data) }),
        pk('SPOC Revenue', 'revenueBandId', { labels: asChoices(revenue.data) }),
        pk('Source', 'sourceId', { labels: asChoices(source.data) }),
      ],
    },
  ];
  const isOn = (i: Item) =>
    i.keys.some(k => {
      const x = value[k];
      return Array.isArray(x) ? x.length > 0 : !!x;
    });
  const needle = find.trim().toLowerCase();
  const fits = (i: Item) =>
    !viewGroups ||
    isOn(i) ||
    i.keys.every(k => !FILTER_TOPIC[k] || viewGroups.includes(FILTER_TOPIC[k]!));
  const shown = groups
    .map(g => ({
      ...g,
      items: g.items.filter(
        i => fits(i) && (!needle || `${g.title} ${i.label}`.toLowerCase().includes(needle))
      ),
    }))
    .filter(g => g.items.length);
  // a chip was clicked: scroll its filter into view and ring it for a moment
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => {
    if (!open || !focusKey) return;
    const t = setTimeout(() => {
      const el = document.querySelector(`[data-fkeys~="${focusKey}"]`);
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      setFlash(focusKey);
    }, 150);
    const u = setTimeout(() => setFlash(null), 2600);
    return () => {
      clearTimeout(t);
      clearTimeout(u);
    };
  }, [open, focusKey]);

  return (
    <>
      <Button variant={active ? 'default' : 'outline'} size="sm" onClick={() => setOpen(true)}>
        <SlidersHorizontal />
        Filters
        {active > 0 && (
          <span className="ml-0.5 rounded-full bg-background/25 px-1.5 text-[11px] tabular">
            {active}
          </span>
        )}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className={FULLSCREEN_DIALOG}>
          <DialogHeader className="shrink-0 flex-row flex-wrap items-center gap-x-4 gap-y-2 border-b px-6 py-3 pr-14">
            <div className="mr-auto">
              <DialogTitle className="text-lg">Filters</DialogTitle>
              <DialogDescription className="text-[13px]">
                {picked
                  ? `${picked} value${picked === 1 ? '' : 's'} selected`
                  : 'No filters selected'}
              </DialogDescription>
            </div>
            <div className="relative w-72">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={find}
                onChange={e => setFind(e.target.value)}
                placeholder="Find a filter…"
                aria-label="Find a filter"
                className="h-9 pl-8"
                autoFocus={!focusKey}
              />
            </div>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
            {!shown.length && (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No filter matches “{find}”.
              </p>
            )}
            {shown.map(g => (
              <section
                key={g.title}
                aria-label={`${g.title} filters`}
                className="border-b py-4 first:pt-0 last:border-b-0"
              >
                <h3 className="mb-3 text-xs font-bold tracking-wider text-amber-700 uppercase dark:text-amber-400">
                  {g.title} filters
                </h3>
                <div className="grid grid-cols-2 gap-x-4 gap-y-4 md:grid-cols-4 xl:grid-cols-6">
                  {g.items.map(i => (
                    <div
                      key={i.label}
                      data-fkeys={i.keys.join(' ')}
                      className={cn(
                        'min-w-0 rounded-md transition-shadow',
                        i.keys.includes('modFrom') && 'col-span-2',
                        flash &&
                          i.keys.includes(flash as Key) &&
                          'ring-2 ring-primary ring-offset-4 ring-offset-background'
                      )}
                    >
                      {i.node}
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2 border-t px-6 py-3">
            <span className="mr-auto text-[13px] text-muted-foreground max-sm:hidden">
              Each list counts the SPOCs left under the other filters. Changes apply as you pick.
            </span>
            <Button
              className="bg-red-600 text-white hover:bg-red-700"
              disabled={!active}
              onClick={() => onChange(EMPTY_FILTERS)}
            >
              Clear filters
            </Button>
            <Button
              className="bg-amber-600 text-white hover:bg-amber-700"
              onClick={() => setOpen(false)}
            >
              Show results
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

const DES_PRIORITY_EXTRA: Choice[] = [{ value: DES_PRIORITY_TOKEN, label: DES_PRIORITY_LABEL }];
const starPriority =
  (line: DesigLine) =>
  (c: Choice): Choice =>
    c.value !== DES_PRIORITY_TOKEN && isPriorityDesignation(line, c.label)
      ? { ...c, star: true }
      : c;

const CALL_CHOICES: Choice[] = [
  { value: 'NONE', label: 'Never called' },
  ...Object.entries(CALL_STATUS_LABEL).map(([value, label]) => ({ value, label })),
];

/** CASPA's Modified Date: from, to, ✕. The quick ranges are the "Modified:" row above the table. */
function ModifiedFilter({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}) {
  return (
    <div role="group" aria-label="Modified Date" className="flex flex-col gap-1">
      <span className={CAPTION}>Modified Date</span>
      <div className="flex items-center gap-1">
        <Input
          type="date"
          value={from}
          onChange={e => onChange(e.target.value, to)}
          className={cn(CONTROL, 'min-w-0')}
          aria-label="Modified from"
        />
        <Input
          type="date"
          value={to}
          onChange={e => onChange(from, e.target.value)}
          className={cn(CONTROL, 'min-w-0')}
          aria-label="Modified to"
        />
        {(from || to) && (
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="Clear the modified dates"
            onClick={() => onChange('', '')}
          >
            <X />
          </Button>
        )}
      </div>
    </div>
  );
}

/** kept for the toolbar's unit pickers, which read the same masters */
export const useUnitOptions = () => ({
  bus: useMasters('business-units').data ?? [],
  sls: useMasters('service-lines').data ?? [],
});
