// File: useDefaultView.ts
// Path: src/components/data-table/useDefaultView.ts
//
// "Make this my default view" — the list a user lands on when they open the page with no
// filters in the link.
//
// This is NOT a new mechanism: a saved template already carries filters, sort, columns and
// density, and ViewsMenu already opens the owner's template marked `isDefault` on mount. All
// this hook does is give that one template a fixed name and a one-click save, so a user does
// not have to know that "save a template, then star it" is how you pin a landing view.
// It stays a normal template: it shows in Templates, can be renamed, re-pointed or deleted
// there like any other.

'use client';

import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { viewsApi } from '@/lib/api/endpoints';
import type { ApiError } from '@/lib/api/client';
import type { TableViewConfig } from './types';
import type { TableController } from './useTableState';
import { viewKeys } from './ViewsMenu';

/** the template that holds a user's landing view for one table */
export const DEFAULT_VIEW_NAME = 'My default view';

export function useDefaultView(module: string) {
  const qc = useQueryClient();
  const { data: views = [] } = useQuery({
    queryKey: viewKeys(module),
    queryFn: () => viewsApi.list<TableViewConfig>(module),
    staleTime: 60_000,
  });
  const mine = views.find(v => v.isOwner && v.name === DEFAULT_VIEW_NAME) ?? null;
  /** another template is already starred — saving here would move the star */
  const otherDefault = views.find(v => v.isOwner && v.isDefault && v.id !== mine?.id) ?? null;

  const save = useCallback(
    async (controller: TableController, what: string) => {
      const config = controller.captureView();
      try {
        if (mine) await viewsApi.update(mine.id, { config, isDefault: true });
        else
          await viewsApi.create({
            module,
            name: DEFAULT_VIEW_NAME,
            config,
            isDefault: true,
            isShared: false,
          });
        // one landing view per table: take the star off whatever held it
        if (otherDefault) await viewsApi.update(otherDefault.id, { isDefault: false });
        await qc.invalidateQueries({ queryKey: viewKeys(module) });
        toast.success(`${what} opens by default now`, {
          description: 'Change it any time from Templates.',
        });
      } catch (e) {
        toast.error((e as ApiError).message);
      }
    },
    [mine, otherDefault, module, qc]
  );

  const clear = useCallback(async () => {
    if (!mine) return;
    try {
      await viewsApi.remove(mine.id);
      await qc.invalidateQueries({ queryKey: viewKeys(module) });
      toast.success('Default view cleared');
    } catch (e) {
      toast.error((e as ApiError).message);
    }
  }, [mine, module, qc]);

  return { current: mine, hasMine: !!mine, save, clear };
}
