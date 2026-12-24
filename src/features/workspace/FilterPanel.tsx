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
} from '@/components/ui/dialog';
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
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <Popover {...(open !== undefined && { open })} {...(onOpenChange && { onOpenChange })}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="w-full justify-between font-normal">
            <span className="truncate">
              {value.length === 0
                ? loading
                  ? 'Loading…'
                  : 'Any'
                : value.length === 1
                  ? (options.find(o => o.value === value[0])?.label ?? '1 selected')
                  : `${value.length} selected`}
            </span>
            <ChevronDown className="size-3.5 shrink-0 opacity-60" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64 overflow-hidden bg-popover p-0">
          <div className="border-b border-border p-2">
            <Input
              value={q}
              onChange={e => setQ(e.target.value)}
              placeholder={`Search ${label.toLowerCase()}…`}
              className="h-8"
            />
          </div>
          <ScrollArea className="h-64 bg-popover">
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
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <Input
        value={draft}
        placeholder={placeholder}
        className="h-8"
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
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="flex gap-1">
        {[
          { v: '', t: 'Any' },
          { v: 'yes', t: 'Yes' },
          { v: 'no', t: 'No' },
        ].map(o => (
          <Button
            key={o.v}
            type="button"
            size="sm"
            variant={value === o.v ? 'default' : 'outline'}
            className="h-8 flex-1 font-normal"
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

  // look-ups name the ids the facets return. Called one by one on purpose: a helper that wraps a
  // hook hides the call order from React, and the lint rule that says so is right.
  const industry = useLookups('INDUSTRY');
  const category = useLookups('CLIENT_CATEGORY');
  const empSize = useLookups('EMPLOYEE_SIZE');
  const salesStatus = useLookups('SALES_STATUS');
  const source = useLookups('SPOC_SOURCE');
  const roleCat = useLookups('SPOC_ROLE');
  const decision = useLookups('DECISION_AUTHORITY');
  const orgType = useLookups('ORG_TYPE');
  const revenue = useLookups('REVENUE_BAND');

  // people, for SPOC By / Assigned Sales
  const people = useQuery({
    queryKey: ['users', 'options', 'workspace-filters'],
    queryFn: () => usersApi.options({ for: 'filter', limit: 500 }),
    staleTime: 10 * 60 * 1000,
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
  type Item = { label: string; keys: Key[]; node: React.ReactNode; wide?: boolean };
  const it = (label: string, keys: Key[], node: React.ReactNode, wide?: boolean): Item => ({
    label,
    keys,
    node,
    wide,
  });
  const pk = (label: string, key: Key, more?: Parameters<typeof pick>[2]) =>
    it(label, [key], pick(label, key, more));

  const groups: { title: string; items: Item[] }[] = [
    ...(idList
      ? [{ title: 'Client / SPOC IDs', items: [it('Client / SPOC IDs', [], idList)] }]
      : []),
    {
      title: 'Who owns it · what happened',
      items: [
        pk('SPOC by', 'handlerId', { labels: peopleChoices }),
        it(
          'Assigned sales',
          ['assignedTo'],
          <MultiPicker
            label="Assigned sales"
            options={peopleChoices}
            loading={people.isLoading}
            value={value.assignedTo}
            onChange={v => onChange({ assignedTo: v })}
          />
        ),
        it(
          'Call status',
          ['callStatus'],
          <MultiPicker
            label="Call status"
            options={CALL_CHOICES}
            value={value.callStatus}
            onChange={v => onChange({ callStatus: v })}
          />
        ),
        it(
          'Reached by',
          ['reached'],
          <MultiPicker
            label="Reached by"
            options={REACHED_CHOICES}
            value={value.reached}
            onChange={v => onChange({ reached: v })}
          />
        ),
        it(
          'Modified',
          ['modFrom', 'modTo'],
          <ModifiedFilter
            from={value.modFrom}
            to={value.modTo}
            onChange={(modFrom, modTo) => onChange({ modFrom, modTo })}
          />,
          true
        ),
      ],
    },
    {
      title: 'The client',
      items: [
        pk('Industry', 'industryId', { labels: asChoices(industry.data) }),
        pk('Category', 'clientCategoryId', { labels: asChoices(category.data) }),
        pk('Sub category', 'subCategory'),
        pk('Employee size', 'employeeSizeId', { labels: asChoices(empSize.data) }),
        pk('CSR spent FY', 'csrFy', { fallback: opts.data?.csrFy ?? [] }),
        pk('CSR category', 'csrCategory', {
          fallback: opts.data?.csrCategory ?? [],
          extra: [{ value: 'N/A', label: 'N/A (none)' }],
        }),
        pk('Yr. incorporated', 'yrIn'),
        pk('Technology type', 'technologyType'),
        pk('Internship type', 'internshipType'),
        pk('Sector', 'sector'),
        pk('Sub sector', 'subSector'),
        it(
          'Listed',
          ['listed'],
          <YesNo label="Listed" value={value.listed} onChange={v => onChange({ listed: v })} />
        ),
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
      ],
    },
    {
      title: 'Where the client is',
      items: [
        pk('Country', 'cCountry'),
        pk('State', 'cState'),
        pk('District', 'cDistrict'),
        pk('Pincode', 'cPincode'),
        pk('Region', 'region'),
        pk('Implementing state', 'implementingState'),
      ],
    },
    {
      title: 'Technographics',
      items: TECHNOGRAPHICS.map(t =>
        it(
          t.label,
          [],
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
      title: 'Where the SPOC is',
      items: [
        pk('State', 'state', { fallback: opts.data?.state ?? [] }),
        pk('District', 'district', { fallback: opts.data?.district ?? [] }),
        pk('City', 'city', { fallback: opts.data?.city ?? [] }),
        it(
          'Pincode',
          ['pincode'],
          <TextFilter
            label="Pincode"
            placeholder="560100"
            value={value.pincode}
            onChange={v => onChange({ pincode: v })}
          />
        ),
        pk('Distance', 'distance'),
      ],
    },
    {
      title: 'The person',
      items: [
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
        it(
          'Designation contains',
          ['designation'],
          <TextFilter
            label="Designation contains"
            placeholder="e.g. CIO"
            value={value.designation}
            onChange={v => onChange({ designation: v })}
          />
        ),
        pk('Seniority', 'seniority', { fallback: opts.data?.seniority ?? [] }),
        pk('Role category', 'roleCategoryId', { labels: asChoices(roleCat.data) }),
        pk('Decision authority', 'decisionAuthorityId', { labels: asChoices(decision.data) }),
        pk('Org type', 'orgTypeId', { labels: asChoices(orgType.data) }),
        pk('SPOC revenue', 'revenueBandId', { labels: asChoices(revenue.data) }),
      ],
    },
    {
      title: 'Sales & provenance',
      items: [
        pk('SPOC status', 'salesStatusId', { labels: asChoices(salesStatus.data) }),
        pk('Source', 'sourceId', { labels: asChoices(source.data) }),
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
      ],
    },
  ];
  // technographics all write `tech`; mark the group, not each picker
  for (const g of groups)
    if (g.title === 'Technographics') g.items.forEach(i => (i.keys = ['tech']));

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
  const slug = (t: string) => `wf-g-${t.replace(/[^a-z]+/gi, '-').toLowerCase()}`;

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
        <DialogContent className="flex h-[min(88vh,54rem)] w-[min(1120px,96vw)] max-w-none flex-col gap-0 p-0 sm:max-w-none">
          <DialogHeader className="border-b px-5 pt-4 pb-3">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <SlidersHorizontal className="size-4.5" /> Filters
              {active > 0 && (
                <span className="rounded-full bg-primary/10 px-2 text-[13px] font-medium text-primary">
                  {active} on
                </span>
              )}
            </DialogTitle>
            <DialogDescription>
              Each list shows what is left under the other filters, with SPOC counts. Changes apply
              as you pick.
            </DialogDescription>
            <div className="mt-1 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={find}
                  onChange={e => setFind(e.target.value)}
                  placeholder="Find a filter — e.g. country, designation, CSR, call status…"
                  className="h-10 w-full rounded-lg border-[1.5px] bg-card pr-9 pl-9 text-[14px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                  aria-label="Find a filter"
                  autoFocus={!focusKey}
                />
                {find && (
                  <button
                    type="button"
                    onClick={() => setFind('')}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                    aria-label="Clear the search"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
              {active > 0 && (
                <Button variant="ghost" size="sm" onClick={() => onChange(EMPTY_FILTERS)}>
                  <X /> Clear all
                </Button>
              )}
            </div>
          </DialogHeader>

          <div className="flex min-h-0 flex-1">
            {/* the groups, with how many are on in each — click to jump */}
            <nav
              aria-label="Filter groups"
              className="hidden w-56 shrink-0 flex-col gap-0.5 overflow-y-auto border-r bg-muted/30 p-2 md:flex"
            >
              {shown.map(g => {
                const on = g.items.filter(isOn).length;
                return (
                  <button
                    key={g.title}
                    type="button"
                    onClick={() =>
                      document
                        .getElementById(slug(g.title))
                        ?.scrollIntoView({ block: 'start', behavior: 'smooth' })
                    }
                    className="flex items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13.5px] hover:bg-muted"
                  >
                    <span className="min-w-0 flex-1 truncate">{g.title}</span>
                    {on > 0 ? (
                      <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">
                        {on}
                      </span>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">{g.items.length}</span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-4">
              {!shown.length && (
                <p className="py-10 text-center text-[14px] text-muted-foreground">
                  No filter matches “{find}”.
                </p>
              )}
              {shown.map(g => (
                <section key={g.title} id={slug(g.title)} className="scroll-mt-2 space-y-2.5">
                  <h3 className="flex items-center gap-2 border-b pb-1 text-[12px] font-bold tracking-[0.06em] text-muted-foreground uppercase">
                    {g.title}
                  </h3>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3">
                    {g.items.map((i, n) => (
                      <div
                        key={`${i.label}-${n}`}
                        data-fkeys={i.keys.join(' ')}
                        className={cn(
                          'rounded-lg p-1.5 transition-shadow',
                          i.wide && 'sm:col-span-2',
                          isOn(i) && 'bg-primary/5',
                          flash && i.keys.includes(flash as Key) && 'ring-2 ring-primary'
                        )}
                      >
                        {i.node}
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between border-t px-5 py-3">
            <span className="text-[13px] text-muted-foreground">
              {active ? `${active} filter${active === 1 ? '' : 's'} on` : 'No filter on'}
            </span>
            <Button onClick={() => setOpen(false)}>Done</Button>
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

/** CASPA's "Modified" quick filter: All / Today / Yesterday / This week / This month / 30 days / range */
function ModifiedFilter({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}) {
  const day = (d: Date) => {
    const x = new Date(d.getTime() - d.getTimezoneOffset() * 60_000);
    return x.toISOString().slice(0, 10);
  };
  const now = new Date();
  const ago = (n: number) => day(new Date(now.getTime() - n * 86_400_000));
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const presets: [string, string, string][] = [
    ['Today', day(now), day(now)],
    ['Yesterday', ago(1), ago(1)],
    ['This week', day(monday), day(now)],
    ['This month', day(new Date(now.getFullYear(), now.getMonth(), 1)), day(now)],
    ['Last 30 days', ago(29), day(now)],
  ];
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">Modified</span>
      <div className="flex flex-wrap gap-1">
        {presets.map(([label, f, t]) => (
          <Button
            key={label}
            type="button"
            size="xs"
            variant={from === f && to === t ? 'default' : 'outline'}
            onClick={() => onChange(f, t)}
          >
            {label}
          </Button>
        ))}
        {(from || to) && (
          <Button type="button" size="xs" variant="ghost" onClick={() => onChange('', '')}>
            <X /> Any time
          </Button>
        )}
      </div>
      <div className="flex items-center gap-1">
        <Input
          type="date"
          value={from}
          onChange={e => onChange(e.target.value, to)}
          className="h-8"
          aria-label="Modified from"
        />
        <span className="text-xs text-muted-foreground">to</span>
        <Input
          type="date"
          value={to}
          onChange={e => onChange(from, e.target.value)}
          className="h-8"
          aria-label="Modified to"
        />
      </div>
    </div>
  );
}

/** kept for the toolbar's unit pickers, which read the same masters */
export const useUnitOptions = () => ({
  bus: useMasters('business-units').data ?? [],
  sls: useMasters('service-lines').data ?? [],
});
