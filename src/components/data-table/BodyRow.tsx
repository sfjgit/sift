// File: BodyRow.tsx
// Path: src/components/data-table/BodyRow.tsx
//
// One row of the grid, drawn again only when something ON THE ROW changed: its
// record, its tick, its place, or the columns. Drawing 50 rows × 30 columns takes
// a noticeable part of a second, and one filter click makes the screen around the
// table change many times (the button, each count, "loading") — without this every
// one of those drew the whole grid again and the screen froze (31 Dec 2026).
//
// So a cell may only use its row and what its column was built with. A page whose
// cells need something else must build its columns again (useMemo) when it changes.

'use client';

import { memo, type MouseEvent } from 'react';
import { flexRender, type Row } from '@tanstack/react-table';
import { tourTarget } from '@/features/tour/tour.constants';
import { cn } from '@/lib/utils';

const BAND_BG = 'bg-[color-mix(in_oklch,var(--card),var(--primary)_3.5%)]';
const HOVER_BG = 'hover:bg-[color-mix(in_oklch,var(--card),var(--primary)_9%)]';
const STICKY_HOVER =
  'group-hover/row:bg-[color-mix(in_oklch,var(--card),var(--primary)_9%)] group-data-[state=selected]/row:bg-[color-mix(in_oklch,var(--card),var(--accent)_60%)]';

interface BodyRowProps<T> {
  row: Row<T>;
  /** place in the list: every second row is tinted, the first one is a tour stop */
  index: number;
  selected: boolean;
  /** the columns as built, and the shown ones in order — a change of either redraws */
  columns: unknown;
  shown: string;
  /** the column that stays put when scrolling sideways, and how far from the edge */
  firstDataCol: string | undefined;
  stickyLeft: string;
  selectWidth: string;
  sheet: boolean;
  compact: boolean;
  clickable: boolean;
  /** both must be stable (they read the latest state themselves) */
  onOpen: (row: T, e: MouseEvent) => void;
  onMenu: (row: Row<T>, e: MouseEvent) => void;
}

function BodyRowInner<T>({
  row,
  index,
  selected,
  firstDataCol,
  stickyLeft,
  selectWidth,
  sheet,
  compact,
  clickable,
  onOpen,
  onMenu,
}: BodyRowProps<T>) {
  const band = sheet && index % 2 === 1;
  return (
    <tr
      onClick={e => onOpen(row.original, e)}
      onContextMenu={e => onMenu(row, e)}
      data-state={selected ? 'selected' : undefined}
      {...(index === 0 ? tourTarget('table-row') : {})}
      className={cn(
        'group/row transition-colors',
        clickable && 'cursor-pointer',
        band && BAND_BG,
        sheet ? HOVER_BG : 'hover:bg-accent/40',
        'data-[state=selected]:bg-accent/60'
      )}
    >
      {row.getVisibleCells().map(cell => {
        const meta = cell.column.columnDef.meta;
        const isSelect = cell.column.id === '__select';
        const sticky = meta?.sticky || cell.column.id === firstDataCol;
        return (
          <td
            key={cell.id}
            data-col={cell.column.id}
            className={cn(
              'border-b align-middle group-last/row:border-b-0',
              sheet
                ? 'h-12 max-w-80 truncate border-r px-4 py-1.5 last:border-r-0'
                : cn('px-4', compact ? 'h-9 py-1' : 'h-12 py-2'),
              meta?.align === 'right' && 'text-right tabular',
              meta?.align === 'center' && 'text-center',
              isSelect && cn(selectWidth, 'px-0 pl-3'),
              sticky &&
                cn(
                  'sticky z-[1] font-medium',
                  band ? BAND_BG : 'bg-card',
                  sheet
                    ? STICKY_HOVER
                    : 'group-hover/row:bg-[color-mix(in_oklch,var(--card),var(--accent)_40%)] group-data-[state=selected]/row:bg-[color-mix(in_oklch,var(--card),var(--accent)_60%)]'
                ),
              isSelect ? 'left-0' : sticky && stickyLeft
            )}
          >
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </td>
        );
      })}
    </tr>
  );
}

/** the table makes new Row objects around the same records, so compare the record, not the Row */
const sameRow = <T,>(a: BodyRowProps<T>, b: BodyRowProps<T>) =>
  a.row.original === b.row.original &&
  a.row.id === b.row.id &&
  a.index === b.index &&
  a.selected === b.selected &&
  a.columns === b.columns &&
  a.shown === b.shown &&
  a.firstDataCol === b.firstDataCol &&
  a.stickyLeft === b.stickyLeft &&
  a.selectWidth === b.selectWidth &&
  a.sheet === b.sheet &&
  a.compact === b.compact &&
  a.clickable === b.clickable &&
  a.onOpen === b.onOpen &&
  a.onMenu === b.onMenu;

export const BodyRow = memo(BodyRowInner, sameRow) as typeof BodyRowInner;
