// File: page.tsx
// Path: src/app/(app)/clients/page.tsx

'use client';

import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Eye,
  Pencil,
  PauseCircle,
  Play,
  Plus,
  Trash2,
  UserPlus,
  Users,
  BarChart3,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenuCheckboxItem, DropdownMenuLabel } from '@/components/ui/dropdown-menu';
import { useLookups } from '@/hooks/queries';
import { Kbd } from '@/components/ui/kbd';
import { HelpButton } from '@/features/help/HelpSheet';
import { useConfirm } from '@/components/common/ConfirmProvider';
import {
  DataTable,
  RowActionsButton,
  menuItems,
  useTableState,
  type RowMenu,
} from '@/components/data-table';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { usePermissions } from '@/features/auth/usePermissions';
import { tourTarget } from '@/features/tour/tour.constants';
import { useTour } from '@/features/tour/useTour';
import { clientsTour } from '@/features/tour/tours/catalog';
import {
  clientColumns,
  clientFilterKeys,
  clientFilters,
  CLIENT_LAYOUT_VERSION,
  columnGroupOf,
  QUICK_RUN_COLUMNS,
  withDefaultColumns,
  type RunStepHandler,
} from '@/features/clients/columns';
import { clientExportSheets } from '@/features/clients/exportSheets';
import { useProjectLabels } from '@/features/marks/SalesMarks';
import { BusinessViewSelect, useBusinessView } from '@/features/clients/BusinessViewSelect';
import { filterTopicOf } from '@/features/clients/businessViews';
import { useHiddenColumns } from '@/features/columnAccess/useHiddenColumns';
import { AssignClientsDialog } from '@/features/clients/AssignClientsDialog';
import { ClientDataSheet, type DataTab } from '@/features/clients/ClientDataSheet';
import { RunStepLauncher, type RunTarget } from '@/features/pipeline/RunStepLauncher';
import { clientHooks } from '@/hooks/queries';
import { useAction } from '@/hooks/useResource';
import { useHotkey } from '@/hooks/useHotkey';
import { usePageStats } from '@/hooks/usePageStats';
import { ClientStats } from '@/features/clients/ClientStats';
import { clientsApi } from '@/lib/api/endpoints';
import { fetchAllPages } from '@/lib/api/resource';
import { useUi } from '@/stores/ui';
import type { ClientListItem, ClientStatus } from '@/types/crm';
import type { ListParams } from '@/types/api';

// sort + filter from each column heading; value lists come with client counts
const CLIENT_HEADER_FILTERS = {
  facets: (field: string, params: ListParams) => clientsApi.facets(field, params),
};

function ClientsPage() {
  const router = useRouter();
  const confirm = useConfirm();
  const { can } = usePermissions();
  const { openClientDialog, openSpocDialog } = useUi();
  const table = useTableState('clients', clientFilterKeys, {
    // last updated first: a run starting or ending counts, so the client just run is on top
    sort: { id: 'updatedAt', desc: true },
    layoutVersion: CLIENT_LAYOUT_VERSION,
  });
  const [statsOpen, toggleStats] = usePageStats('clients');
  // "Missing" only sends gaps a client can have — a SPOC gap (email, phone) arriving from another
  // page or an old link is dropped instead of failing the whole list (ticket #12)
  const known = (f: Record<string, unknown>) => {
    const out: Record<string, unknown> = { ...f };
    const def = clientFilters.find(d => d.key === 'missing');
    const allowed = def && 'options' in def ? def.options.map(o => o.value) : null;
    const v = out.missing;
    if (allowed && typeof v === 'string') {
      const ok = v.split(',').filter(x => allowed.includes(x));
      if (ok.length) out.missing = ok.join(',');
      else delete out.missing;
    }
    return out;
  };
  const statsParams = useMemo(
    () => known({ search: table.state.search || undefined, ...table.state.filters }) as ListParams,
    [table.state.search, table.state.filters]
  );
  const query = clientHooks.useList(known(table.params) as typeof table.params);
  const [assigning, setAssigning] = useState<{ rows: ClientListItem[]; clear?: () => void } | null>(
    null
  );
  const [runTarget, setRunTarget] = useState<RunTarget | null>(null);
  const [dataSheet, setDataSheet] = useState<{ client: ClientListItem; tab: DataTab } | null>(null);
  const techCategories = useLookups('TECH_CATEGORY').data;
  const documentTypes = useLookups('DOCUMENT_TYPE').data;
  useTour(clientsTour, { ready: !query.isLoading });
  useHotkey('n', () => openClientDialog(true), can('clients.create'));

  const remove = useAction((id: string) => clientsApi.remove(id), {
    success: 'Client deleted',
    invalidate: [clientHooks.keys.all],
  });
  const removeClient = remove.mutate;
  const bulkStatus = useAction(
    ({ ids, status }: { ids: string[]; status: ClientStatus }) =>
      clientsApi.bulkStatus(ids, status),
    {
      success: r =>
        `${r.updated} updated${r.skipped.length ? `, ${r.skipped.length} skipped` : ''}`,
      invalidate: [clientHooks.keys.all, ['reports']],
    }
  );

  // one list for the "⋯" button and the right-click menu
  const rowMenu = useCallback<RowMenu<ClientListItem>>(
    c => [
      { label: 'Open', icon: Eye, onSelect: () => router.push(`/clients/${c.id}`) },
      can('clients.update') && {
        label: 'Edit',
        icon: Pencil,
        onSelect: () => router.push(`/clients/${c.id}?edit=1`),
      },
      can('spocs.create') && {
        label: 'Add SPOC',
        icon: UserPlus,
        onSelect: () => openSpocDialog({ clientId: c.id, clientName: c.name }),
      },
      can('clients.assign') && {
        label: 'Assign people',
        icon: Users,
        onSelect: () => setAssigning({ rows: [c] }),
      },
      can('clients.delete') && {
        label: 'Delete',
        icon: Trash2,
        destructive: true,
        separatorBefore: true,
        onSelect: async () => {
          if (
            await confirm({
              title: `Delete ${c.name}?`,
              description:
                'The client disappears from lists and reports. Its history is kept for audit.',
              destructive: true,
              confirmLabel: 'Delete client',
            })
          )
            removeClient(c.id);
        },
      },
    ],
    [can, confirm, openSpocDialog, removeClient, router]
  );
  const rowActions = useCallback(
    (c: ClientListItem) => <RowActionsButton items={menuItems(rowMenu, c)} label={c.name} />,
    [rowMenu]
  );

  // Run buttons in the step columns; emails also need outreach.generate
  const runHandler = useCallback(
    (stepKey: string): RunStepHandler | undefined =>
      can('step_runs.run') && (stepKey !== 'emails' || can('outreach.generate'))
        ? (c, key) => setRunTarget({ clientId: c.id, clientName: c.name, stepKey: key })
        : undefined,
    [can]
  );

  const canEditClients = can('clients.update');
  const projectLabels = useProjectLabels();
  // how the list is arranged — business unit + service line: its word for a record, its columns
  const { view } = useBusinessView(table);

  // every column (admins arrange access from these) → minus the ones my role may not see
  const allColumns = useMemo(
    () =>
      withDefaultColumns(
        clientColumns({
          actions: rowActions,
          onRunStep: runHandler,
          onOpenData: (client, tab) => setDataSheet({ client, tab }),
          techCategories,
          documentTypes,
          canEdit: canEditClients,
          projectLabels,
          noun: view.noun,
          showKind: view.bu === 'ALL',
        }),
        { defaults: view.columns, clientLabel: view.noun }
      ),
    [rowActions, runHandler, techCategories, documentTypes, canEditClients, projectLabels, view]
  );
  const defaultOrder = useMemo(() => [...view.columns], [view]);
  const { hidden: roleHidden } = useHiddenColumns('clients');
  // what belongs to this view; the other views' columns stay hidden, offered folded under
  // "From other views" in the column bar for the odd case someone needs one
  const columns = useMemo(
    () =>
      allColumns
        .filter(c => !roleHidden.includes(c.id ?? ''))
        .map(c => {
          const id = c.id ?? '';
          if (id === '__actions' || c.meta?.locked) return c;
          const mine =
            view.groups.includes(columnGroupOf(id)) &&
            !(
              id.startsWith('doc_') &&
              ((view.documents && !view.documents.includes(id.slice(4))) ||
                view.hiddenDocuments?.includes(id.slice(4)))
            );
          return mine ? c : { ...c, meta: { ...c.meta, otherView: true, defaultHidden: true } };
        }),
    [allColumns, roleHidden, view]
  );
  // the same for filters: this view's, and the rest folded
  const [viewFilters, otherFilters] = useMemo(() => {
    const mine = clientFilters.filter(f => view.groups.includes(filterTopicOf(f.key)));
    return [mine, clientFilters.filter(f => !mine.includes(f))];
  }, [view]);
  const canBulk = can('clients.approve') || can('clients.assign');

  return (
    <div className="space-y-3">
      {/* one row: title · status tabs · actions — the sheet gets the height */}
      <DataTable
        id="clients"
        headerFilters={CLIENT_HEADER_FILTERS}
        rowMenu={rowMenu}
        rowLabel={c => c.name}
        title={view.title}
        titleAddon={<BusinessViewSelect table={table} />}
        banner={
          statsOpen && (
            <ClientStats
              params={statsParams}
              filters={table.state.filters as Record<string, string>}
              setFilter={table.actions.setFilter}
              groups={view.groups}
            />
          )
        }
        titleHint="Every organisation you work with — its profile, CSR figures, offices, reports and who works it. Status (pending / active / inactive) is in Filters."
        moreItems={
          <>
            <DropdownMenuLabel>Clients</DropdownMenuLabel>
            <DropdownMenuCheckboxItem checked={statsOpen} onCheckedChange={toggleStats}>
              <BarChart3 /> Stats — counts for these clients
            </DropdownMenuCheckboxItem>
          </>
        }
        actions={
          <>
            <HelpButton module="clients" className="max-md:hidden" />
            {can('clients.create') && (
              <Button
                size="sm"
                className="max-md:h-9"
                onClick={() => openClientDialog(true)}
                {...tourTarget('clients-new')}
              >
                <Plus /> New<span className="max-sm:hidden"> client</span>
                <Kbd className="ml-1 border-white/20 bg-white/15 text-primary-foreground max-md:hidden">
                  N
                </Kbd>
              </Button>
            )}
          </>
        }
        filterPanel={{ title: 'Filter clients by' }}
        defaultColumnOrder={defaultOrder}
        columnLayout={{ key: view.key, label: view.label }}
        quickToggle={{
          ids: QUICK_RUN_COLUMNS,
          label: 'run buttons (Run all, Reports, Find offices)',
          icon: Play,
        }}
        columnAccess={{ table: 'clients', columns: allColumns }}
        table={table}
        query={query}
        columns={columns}
        filters={viewFilters}
        moreFilters={otherFilters}
        searchPlaceholder={view.search}
        rowHref={c => `/clients/${c.id}`}
        fetchAll={p => fetchAllPages(clientsApi.list, p)}
        exportName="clients"
        exportSheets={clientExportSheets}
        empty={{
          title: 'No clients yet',
          description: 'Add your first client to start tracking SPOCs, locations and activity.',
          action: can('clients.create') && (
            <Button size="sm" onClick={() => openClientDialog(true)}>
              <Plus /> New client
            </Button>
          ),
        }}
        bulkActions={
          canBulk
            ? (rows, clear) => (
                <>
                  {can('clients.assign') && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setAssigning({ rows, clear })}
                    >
                      <Users /> Assign
                    </Button>
                  )}
                  {can('clients.approve') && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          bulkStatus.mutate(
                            { ids: rows.map(r => r.id), status: 'ACTIVE' },
                            { onSuccess: clear }
                          )
                        }
                      >
                        <CheckCircle2 className="text-success" /> Activate
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          bulkStatus.mutate(
                            { ids: rows.map(r => r.id), status: 'INACTIVE' },
                            { onSuccess: clear }
                          )
                        }
                      >
                        <PauseCircle /> Deactivate
                      </Button>
                    </>
                  )}
                </>
              )
            : undefined
        }
      />

      {assigning && (
        <AssignClientsDialog
          clients={assigning.rows}
          open
          onOpenChange={o => !o && setAssigning(null)}
          onDone={assigning.clear}
        />
      )}
      <RunStepLauncher target={runTarget} onClose={() => setRunTarget(null)} />
      <ClientDataSheet
        client={dataSheet?.client ?? null}
        tab={dataSheet?.tab ?? 'reports'}
        onTabChange={tab => setDataSheet(d => (d ? { ...d, tab } : d))}
        onOpenChange={o => !o && setDataSheet(null)}
      />
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="clients.read">
      <ClientsPage />
    </RequirePermission>
  );
}
