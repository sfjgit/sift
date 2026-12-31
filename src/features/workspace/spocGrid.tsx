// File: spocGrid.tsx
// Path: src/features/workspace/spocGrid.tsx
//
// The dashboard's SPOC roster on the shared DataTable (24 Dec 2026) — so it has everything the
// Clients table has: the column bar (find, add, hide, drag to reorder, Standard / My default /
// Save as my default, templates, access by role), click-to-sort and drag headings, row height,
// scroll or pages and page size, full screen, focus, right-click / ⋯ menus, ticks, export and
// the phone cards. The columns themselves stay in ./columns.tsx (CASPA's spread and order);
// this file only turns each into a DataTable column and keeps the in-place editing.

import { Children, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';
import type { DataColumn, GroupTone } from '@/components/data-table';
import type { Spoc } from '@/types/crm';
import { ALL_COLUMNS, DEFAULT_COLUMNS, fitsView, type SpocColumn } from './columns';
import { InlineCell } from './InlineEdit';

const TONE: Record<SpocColumn['group'], GroupTone> = {
  SPOC: 'blue',
  Contact: 'green',
  Client: 'violet',
  Sales: 'amber',
  'Data quality': 'slate',
};

/** the text a cell shows — for CSV / Excel, where a link or a badge has no place */
export function nodeText(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join(' ').trim();
  if (isValidElement(node)) {
    const el = node as ReactElement<{ children?: ReactNode }>;
    // components (badges, reach lines) don't expose their text without rendering — skip them
    if (typeof el.type !== 'string' && el.type !== Fragment) return '';
    return Children.toArray(el.props.children).map(nodeText).join(' ').trim();
  }
  return '';
}

/** the order a fresh grid opens with: CASPA's spread first, then the rest in chooser order */
export const SPOC_GRID_ORDER = [
  ...DEFAULT_COLUMNS,
  ...ALL_COLUMNS.map(c => c.key).filter(k => !DEFAULT_COLUMNS.includes(k)),
  '__actions',
];

export function spocGridColumns({
  canEdit,
  isSuperAdmin,
  onEdited,
  actions,
  roleHidden,
  groups,
}: {
  canEdit: boolean;
  /** a filled value is a super admin's to change; an empty one is anyone's to fill */
  isSuperAdmin: boolean;
  onEdited: () => void;
  actions: (s: Spoc) => ReactNode;
  /** columns this role may not see (Column access) */
  roleHidden: string[];
  /** the business unit + service line view's groups: other columns fold away (relevance) */
  groups?: readonly string[];
}): DataColumn<Spoc>[] {
  return [
    ...ALL_COLUMNS.filter(c => !roleHidden.includes(c.key)).map(
      c =>
        ({
          id: c.key,
          header: c.label,
          enableHiding: c.key !== 'name',
          meta: {
            label: c.label,
            sortKey: c.sort,
            group: c.group,
            groupTone: TONE[c.group],
            defaultHidden: !DEFAULT_COLUMNS.includes(c.key) || !fitsView(c.key, groups),
            otherView: !fitsView(c.key, groups) || undefined,
            locked: c.key === 'name' || undefined,
            sticky: c.key === 'name' || undefined,
            headerFilter: c.headerFilter,
            // the name and the client are links, which nodeText cannot read
            exportValue: s =>
              (c.key === 'name'
                ? `${s.firstName} ${s.lastName ?? ''}`.trim()
                : c.key === 'client'
                  ? s.client.name
                  : nodeText(c.cell(s))) || null,
          },
          cell: ({ row }) => {
            const s = row.original;
            return (
              <div className={c.className}>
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
                {c.key === 'lead' && canEdit && s.leadStage === 'NONE' && !s.callPriority && (
                  <span className="text-xs text-muted-foreground">right-click →</span>
                )}
              </div>
            );
          },
        }) satisfies DataColumn<Spoc>
    ),
    {
      id: '__actions',
      header: '',
      enableHiding: false,
      meta: { locked: true, label: 'Actions', width: 44 },
      cell: ({ row }) => <div data-no-row-click>{actions(row.original)}</div>,
    } satisfies DataColumn<Spoc>,
  ];
}
