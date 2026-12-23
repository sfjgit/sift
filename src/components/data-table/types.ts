// File: types.ts
// Path: src/components/data-table/types.ts

import type { ColumnDef, RowData } from '@tanstack/react-table';
import type { MasterKind } from '@/lib/api/endpoints';
import type { LookupType } from '@/types/org';

declare module '@tanstack/react-table' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Header text in menus / exports (header can be a node) */
    label?: string;
    /** Backend sortBy value — column is sortable only when set */
    sortKey?: string;
    /** first click sorts high → low (newest year, biggest amount) */
    sortDescFirst?: boolean;
    align?: 'left' | 'right' | 'center';
    /** Hidden until the user turns it on */
    defaultHidden?: boolean;
    /** Can't be hidden / reordered (select, name) */
    locked?: boolean;
    /** Pin to the left edge while scrolling sideways */
    sticky?: boolean;
    width?: number;
    /** Band above the headers (CASPA style); neighbouring columns of one group share it */
    group?: string;
    groupTone?: GroupTone;
    /** Filter from the column heading (needs DataTable's headerFilters) */
    headerFilter?: HeaderFilter;
    /** not part of the current view (Clients: another line of business) — offered under "From other views" */
    otherView?: boolean;
    /** Plain value for CSV / Excel; defaults to the accessor value */
    exportValue?: (row: TData) => string | number | null | undefined;
  }
}

/** one value of a column with how many rows have it (GET …/facets) */
export interface Facet {
  value: string | null;
  label: string | null;
  count: number;
}

/**
 * What the funnel in a column heading offers (the key(s) are list filter keys):
 * - values: tick values from a list with counts (fixed values — status, industry, state…)
 * - options: a few fixed choices (no counts)
 * - text:   "contains" search
 * - range:  from / to numbers
 * - dates:  from / to days
 */
export type HeaderFilter =
  | { type: 'values'; key: string; facet: string; labels?: Record<string, string> }
  /** a few fixed choices without counts; multi = several at once */
  | { type: 'options'; key: string; options: { value: string; label: string }[]; multi?: boolean }
  | { type: 'text'; key: string; placeholder?: string }
  | { type: 'range'; minKey: string; maxKey: string; unit?: string }
  | { type: 'dates'; fromKey: string; toKey: string };

export type DataColumn<T> = ColumnDef<T, unknown>;

export type GroupTone = 'blue' | 'green' | 'rose' | 'violet' | 'amber' | 'slate';

/** shared by every filter: where it sits in the filter sheet and its one-line guide */
interface FilterBase {
  key: string;
  label: string;
  /** section in the filter sheet ("Ownership", "Pipeline"…) */
  group?: string;
  /** one-line guide under the control, and the chip tooltip */
  hint?: string;
}

/** one choice of a facet filter: the value on file and how many records have it */
export interface FacetValue {
  value: string;
  label: string;
  count?: number;
}

/** multi: several values, sent as "a,b,c" */
export type FilterDef = FilterBase &
  (
    | { type: 'select'; options: { value: string; label: string }[]; multi?: boolean }
    | { type: 'lookup'; lookupType: LookupType; multi?: boolean }
    | { type: 'master'; kind: MasterKind; multi?: boolean }
    | { type: 'user'; purpose?: 'assign' | 'filter'; multi?: boolean }
    | { type: 'client' }
    /** country → state → city; a level lists only what fits the picked parents (by their filter keys) */
    | {
        type: 'geo';
        level: 'country' | 'state' | 'city';
        multi?: boolean;
        countryKey?: string;
        stateKey?: string;
      }
    /**
     * the values actually on file, with record counts, under the other filters picked — asked
     * when the picker opens. `load` gets the draft of every other filter. Commas inside a value
     * travel as %2C, so "Mumbai, Maharashtra, India" stays one value.
     */
    | {
        type: 'facet';
        multi?: boolean;
        load: (params: Record<string, string>) => Promise<FacetValue[]>;
      }
    | { type: 'date'; placeholder?: string }
    | { type: 'text'; placeholder?: string }
    | { type: 'boolean'; trueLabel?: string; falseLabel?: string }
  );

export type Density = 'compact' | 'comfortable';

export interface SortState {
  id: string;
  desc: boolean;
}

/** Everything a saved view stores — opaque JSON on the backend. */
export interface TableViewConfig {
  search?: string;
  filters?: Record<string, string>;
  /** display labels for filter values that can't be resolved locally (users) */
  filterLabels?: Record<string, string>;
  sort?: SortState | null;
  columnVisibility?: Record<string, boolean>;
  columnOrder?: string[];
  density?: Density;
  limit?: number;
}

export interface TableState extends Required<Omit<TableViewConfig, 'sort'>> {
  page: number;
  sort: SortState | null;
}
