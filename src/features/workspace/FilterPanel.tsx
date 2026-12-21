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

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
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

export function FilterPanel({
  value,
  onChange,
  params,
  idList,
}: {
  value: FilterValues;
  onChange: (patch: Partial<FilterValues>) => void;
  /** the workspace's current list params (every filter, tab and chip) — the facets narrow by them */
  params: object;
  /** CASPA's "Client / SPOC IDs" upload — admins and developers only, so it comes in from outside */
  idList?: React.ReactNode;
}) {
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

  const group = (title: string, children: React.ReactNode) => (
    <div className="flex flex-col gap-2">
      <p className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
      </p>
      <div className="grid grid-cols-2 gap-2">{children}</div>
    </div>
  );

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant={active ? 'default' : 'outline'} size="sm">
          <SlidersHorizontal />
          Filters
          {active > 0 && (
            <span className="ml-0.5 rounded-full bg-background/25 px-1.5 text-[11px] tabular">
              {active}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="flex-row items-center justify-between border-b border-border px-4 py-3">
          <SheetTitle>Filters{active > 0 && ` · ${active} on`}</SheetTitle>
          {active > 0 && (
            <Button variant="ghost" size="sm" onClick={() => onChange(EMPTY_FILTERS)}>
              <X /> Clear all
            </Button>
          )}
        </SheetHeader>

        <ScrollArea className="min-h-0 flex-1">
          <div className="flex flex-col gap-5 p-4">
            <p className="text-[11px] text-muted-foreground">
              Each list shows what is left under the other filters set, with SPOC counts.
            </p>
            {idList && group('Client / SPOC IDs', idList)}
            {group(
              'Who owns it · what happened',
              <>
                {pick('SPOC by', 'handlerId', { labels: peopleChoices })}
                <MultiPicker
                  label="Assigned sales"
                  options={peopleChoices}
                  loading={people.isLoading}
                  value={value.assignedTo}
                  onChange={v => onChange({ assignedTo: v })}
                />
                <MultiPicker
                  label="Call status"
                  options={CALL_CHOICES}
                  value={value.callStatus}
                  onChange={v => onChange({ callStatus: v })}
                />
                <MultiPicker
                  label="Reached by"
                  options={REACHED_CHOICES}
                  value={value.reached}
                  onChange={v => onChange({ reached: v })}
                />
                <ModifiedFilter
                  from={value.modFrom}
                  to={value.modTo}
                  onChange={(modFrom, modTo) => onChange({ modFrom, modTo })}
                />
              </>
            )}

            {group(
              'The client',
              <>
                {pick('Industry', 'industryId', { labels: asChoices(industry.data) })}
                {pick('Category', 'clientCategoryId', { labels: asChoices(category.data) })}
                {pick('Sub category', 'subCategory')}
                {pick('Employee size', 'employeeSizeId', { labels: asChoices(empSize.data) })}
                {pick('CSR spent FY', 'csrFy', { fallback: opts.data?.csrFy ?? [] })}
                {pick('CSR category', 'csrCategory', {
                  fallback: opts.data?.csrCategory ?? [],
                  extra: [{ value: 'N/A', label: 'N/A (none)' }],
                })}
                {pick('Yr. incorporated', 'yrIn')}
                {pick('Technology type', 'technologyType')}
                {pick('Internship type', 'internshipType')}
                {pick('Sector', 'sector')}
                {pick('Sub sector', 'subSector')}
                <YesNo
                  label="Listed"
                  value={value.listed}
                  onChange={v => onChange({ listed: v })}
                />
                <TextFilter
                  label="Group"
                  placeholder="e.g. Tata"
                  value={value.groupName}
                  onChange={v => onChange({ groupName: v })}
                />
              </>
            )}

            {group(
              'Where the client is',
              <>
                {pick('State', 'cState')}
                {pick('District', 'cDistrict')}
                {pick('Pincode', 'cPincode')}
                {pick('Country', 'cCountry')}
                {pick('Region', 'region')}
                {pick('Implementing state', 'implementingState')}
              </>
            )}

            {group(
              'Technographics',
              <>
                {TECHNOGRAPHICS.map(t => (
                  <FacetPicker
                    key={t.code}
                    label={t.label}
                    facet={`tech:${t.code}`}
                    prefix={`${t.code}:`}
                    params={params}
                    value={value.tech}
                    onChange={v => onChange({ tech: v })}
                  />
                ))}
              </>
            )}

            {group(
              'Where the SPOC is',
              <>
                {pick('State', 'state', { fallback: opts.data?.state ?? [] })}
                {pick('District', 'district', { fallback: opts.data?.district ?? [] })}
                {pick('City', 'city', { fallback: opts.data?.city ?? [] })}
                <TextFilter
                  label="Pincode"
                  placeholder="560100"
                  value={value.pincode}
                  onChange={v => onChange({ pincode: v })}
                />
                {pick('Distance', 'distance')}
              </>
            )}

            {group(
              'The person',
              <>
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
                <TextFilter
                  label="Designation contains"
                  placeholder="e.g. CIO"
                  value={value.designation}
                  onChange={v => onChange({ designation: v })}
                />
                {pick('Seniority', 'seniority', { fallback: opts.data?.seniority ?? [] })}
                {pick('Role category', 'roleCategoryId', { labels: asChoices(roleCat.data) })}
                {pick('Decision authority', 'decisionAuthorityId', {
                  labels: asChoices(decision.data),
                })}
                {pick('Org type', 'orgTypeId', { labels: asChoices(orgType.data) })}
                {pick('SPOC revenue', 'revenueBandId', { labels: asChoices(revenue.data) })}
              </>
            )}

            {group(
              'Sales & provenance',
              <>
                {pick('SPOC status', 'salesStatusId', { labels: asChoices(salesStatus.data) })}
                {pick('Source', 'sourceId', { labels: asChoices(source.data) })}
                <TextFilter
                  label="ERP"
                  placeholder="e.g. SAP"
                  value={value.erp}
                  onChange={v => onChange({ erp: v })}
                />
              </>
            )}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

/** the priority choice is named even before the list is first fetched */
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
    <div className="col-span-2 flex flex-col gap-1">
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
