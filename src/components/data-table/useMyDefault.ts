// File: useMyDefault.ts
// Path: src/components/data-table/useMyDefault.ts
//
// Two column defaults on a table (25 Nov 2026):
//   • Standard — ours (the page's default columns; per line-of-business view on Clients) = Reset;
//   • My default — the user's own, saved per table + layout key (e.g. "clients" + "B2I").
// "My default" is stored on the server as a hidden saved view named "__default:<key>", so it follows the
// user to any computer and never shows in the Templates list (ViewsMenu skips "__" names).

'use client';

import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Table } from '@tanstack/react-table';
import { toast } from 'sonner';
import { viewsApi } from '@/lib/api/endpoints';
import type { ApiError } from '@/lib/api/client';
import type { TableViewConfig } from './types';
import type { TableController } from './useTableState';
import { MY_DEFAULT_PREFIX, viewKeys } from './ViewsMenu';

export { MY_DEFAULT_PREFIX };

type Layout = Pick<TableViewConfig, 'columnVisibility' | 'columnOrder'>;

export function useMyDefault(tableId: string, layoutKey = 'all') {
  const qc = useQueryClient();
  const { data: views = [] } = useQuery({
    queryKey: viewKeys(tableId),
    queryFn: () => viewsApi.list<TableViewConfig>(tableId),
    staleTime: 60_000,
  });
  const name = `${MY_DEFAULT_PREFIX}${layoutKey}`;
  const mine = views.find(v => v.isOwner && v.name === name) ?? null;

  /** the columns on screen now (every column's on / off + the order) */
  const capture = useCallback(<T>(table: Table<T>): Layout => {
    const cols = table.getAllLeafColumns().filter(c => c.id !== '__select');
    return {
      columnOrder: cols.map(c => c.id),
      columnVisibility: Object.fromEntries(cols.map(c => [c.id, c.getIsVisible()])),
    };
  }, []);

  const save = useCallback(
    async <T>(table: Table<T>) => {
      const config = capture(table);
      try {
        if (mine) await viewsApi.update(mine.id, { config });
        else
          await viewsApi.create({
            module: tableId,
            name,
            config,
            isDefault: false,
            isShared: false,
          });
        await qc.invalidateQueries({ queryKey: viewKeys(tableId) });
        toast.success('Saved as your default columns');
      } catch (e) {
        toast.error((e as ApiError).message);
      }
    },
    [capture, mine, name, qc, tableId]
  );

  /** put my default columns on screen; false when I have none */
  const apply = useCallback(
    (
      controller: TableController,
      cfg: Layout | null = (mine?.config as Layout | undefined) ?? null
    ) => {
      if (!cfg?.columnVisibility) return false;
      controller.actions.setColumnOrder(cfg.columnOrder ?? []);
      controller.actions.setColumnVisibility(cfg.columnVisibility);
      return true;
    },
    [mine]
  );

  /** my default of another layout key (the view switch applies the new view's one) */
  const configFor = useCallback(
    (key: string) =>
      (views.find(v => v.isOwner && v.name === `${MY_DEFAULT_PREFIX}${key}`)?.config as
        | Layout
        | undefined) ?? null,
    [views]
  );

  return { hasMine: !!mine, save, apply, configFor };
}
