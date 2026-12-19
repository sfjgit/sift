// File: FilterPanel.tsx
// Path: src/features/workspace/FilterPanel.tsx
//
// CASPA's "Show filters" panel (16 Dec 2026).
//
// Theirs is forty-odd dropdowns in a modal. Same reach here, but three things differ:
//
//   • every choice goes into the URL, so a filtered view is a link, and Back comes home to it
//   • the dropdowns that aren't look-ups (state, district, city, seniority, CSR year) are built
//     from what the data actually contains, with counts, commonest first — see /spocs/filter-options
//   • picking one filter never empties another: the option lists are for your whole scope, not
//     for what is left after the filters you already set
//
// A field is a record in FIELDS below. Adding a filter is one entry plus one line in the API
// params — not a new block of JSX.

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
import { spocsApi, usersApi } from '@/lib/api/endpoints';
import { fmtNumber, fullName } from '@/lib/format';
import { CALL_STATUS_LABEL } from '@/types/callPriority';
import { cn } from '@/lib/utils';

export interface Choice {
  value: string;
  label: string;
  count?: number;
}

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
}: {
  label: string;
  options: Choice[];
  value: string[];
  onChange: (next: string[]) => void;
  loading?: boolean;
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
      <Popover>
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
                <p className="px-2 py-3 text-xs text-muted-foreground">Nothing matches.</p>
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
                  <span className="truncate">{o.label}</span>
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
}: {
  value: FilterValues;
  onChange: (patch: Partial<FilterValues>) => void;
}) {
  const active = countActive(value);

  // look-up-backed dropdowns. Called one by one on purpose: a helper that wraps a hook hides the
  // call order from React, and the lint rule that says so is right.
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

  // free-text dropdowns, built from the data itself
  const opts = useQuery({
    queryKey: ['spocs', 'filter-options'],
    queryFn: () => spocsApi.filterOptions(),
    staleTime: 10 * 60 * 1000,
  });

  const asChoices = (rows?: { id: string; label: string }[]): Choice[] =>
    (rows ?? []).map(r => ({ value: r.id, label: r.label }));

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
            {group(
              'Who owns it · what happened',
              <>
                <MultiPicker
                  label="SPOC by"
                  options={peopleChoices}
                  loading={people.isLoading}
                  value={value.handlerId}
                  onChange={v => onChange({ handlerId: v })}
                />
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
                <ModifiedFilter
                  from={value.modFrom}
                  to={value.modTo}
                  onChange={(modFrom, modTo) => onChange({ modFrom, modTo })}
                />
                <MultiPicker
                  label="Reached by"
                  options={REACHED_CHOICES}
                  value={value.reached}
                  onChange={v => onChange({ reached: v })}
                />
              </>
            )}

            {group(
              'The client',
              <>
                <MultiPicker
                  label="Industry"
                  options={asChoices(industry.data)}
                  loading={industry.isLoading}
                  value={value.industryId}
                  onChange={v => onChange({ industryId: v })}
                />
                <MultiPicker
                  label="Category"
                  options={asChoices(category.data)}
                  loading={category.isLoading}
                  value={value.clientCategoryId}
                  onChange={v => onChange({ clientCategoryId: v })}
                />
                <MultiPicker
                  label="Employee size"
                  options={asChoices(empSize.data)}
                  loading={empSize.isLoading}
                  value={value.employeeSizeId}
                  onChange={v => onChange({ employeeSizeId: v })}
                />
                <MultiPicker
                  label="CSR year"
                  options={opts.data?.csrFy ?? []}
                  loading={opts.isLoading}
                  value={value.csrFy}
                  onChange={v => onChange({ csrFy: v })}
                />
                <MultiPicker
                  label="CSR category"
                  options={[
                    ...(opts.data?.csrCategory ?? []),
                    { value: 'N/A', label: 'N/A (none)' },
                  ]}
                  loading={opts.isLoading}
                  value={value.csrCategory}
                  onChange={v => onChange({ csrCategory: v })}
                />
                <TextFilter
                  label="Group"
                  placeholder="e.g. Tata"
                  value={value.groupName}
                  onChange={v => onChange({ groupName: v })}
                />
                <YesNo
                  label="Listed"
                  value={value.listed}
                  onChange={v => onChange({ listed: v })}
                />
              </>
            )}

            {group(
              'Where they are',
              <>
                <MultiPicker
                  label="State"
                  options={opts.data?.state ?? []}
                  loading={opts.isLoading}
                  value={value.state}
                  onChange={v => onChange({ state: v })}
                />
                <MultiPicker
                  label="District"
                  options={opts.data?.district ?? []}
                  loading={opts.isLoading}
                  value={value.district}
                  onChange={v => onChange({ district: v })}
                />
                <MultiPicker
                  label="City"
                  options={opts.data?.city ?? []}
                  loading={opts.isLoading}
                  value={value.city}
                  onChange={v => onChange({ city: v })}
                />
                <TextFilter
                  label="Pincode"
                  placeholder="560100"
                  value={value.pincode}
                  onChange={v => onChange({ pincode: v })}
                />
              </>
            )}

            {group(
              'The person',
              <>
                <TextFilter
                  label="Designation contains"
                  placeholder="e.g. CIO"
                  value={value.designation}
                  onChange={v => onChange({ designation: v })}
                />
                <MultiPicker
                  label="Seniority"
                  options={opts.data?.seniority ?? []}
                  loading={opts.isLoading}
                  value={value.seniority}
                  onChange={v => onChange({ seniority: v })}
                />
                <MultiPicker
                  label="Role category"
                  options={asChoices(roleCat.data)}
                  loading={roleCat.isLoading}
                  value={value.roleCategoryId}
                  onChange={v => onChange({ roleCategoryId: v })}
                />
                <MultiPicker
                  label="Decision authority"
                  options={asChoices(decision.data)}
                  loading={decision.isLoading}
                  value={value.decisionAuthorityId}
                  onChange={v => onChange({ decisionAuthorityId: v })}
                />
                <MultiPicker
                  label="Org type"
                  options={asChoices(orgType.data)}
                  loading={orgType.isLoading}
                  value={value.orgTypeId}
                  onChange={v => onChange({ orgTypeId: v })}
                />
                <MultiPicker
                  label="SPOC revenue"
                  options={asChoices(revenue.data)}
                  loading={revenue.isLoading}
                  value={value.revenueBandId}
                  onChange={v => onChange({ revenueBandId: v })}
                />
              </>
            )}

            {group(
              'Sales & provenance',
              <>
                <MultiPicker
                  label="Sales status"
                  options={asChoices(salesStatus.data)}
                  loading={salesStatus.isLoading}
                  value={value.salesStatusId}
                  onChange={v => onChange({ salesStatusId: v })}
                />
                <MultiPicker
                  label="Source"
                  options={asChoices(source.data)}
                  loading={source.isLoading}
                  value={value.sourceId}
                  onChange={v => onChange({ sourceId: v })}
                />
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
