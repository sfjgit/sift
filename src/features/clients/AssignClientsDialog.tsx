// File: AssignClientsDialog.tsx
// Path: src/features/clients/AssignClientsDialog.tsx
//
// Who works a client. One client: the people list becomes exactly what is
// picked. Several clients: add / remove / replace the picked people.
// Assigned people see the client and can run the pipeline for it; the SPOCs
// each of them finds stay theirs. Needs clients.assign; the picker only lists
// people inside that scope.
// A B2B client also has its own salespeople for KaaS and for TaaS (CASPA assign_kaas / assign_taas): "For" picks
// whose list is edited. Those people work the client's SPOCs in Call Priority under that service line.

'use client';

import { useState } from 'react';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Field } from '@/components/forms/fields';
import { Segmented } from '@/components/ui/segmented';
import { FormDialog } from '@/components/forms/FormDialog';
import { UserPicker } from '@/components/pickers/pickers';
import { UserAvatar } from '@/components/common/UserAvatar';
import { clientHooks } from '@/hooks/queries';
import { useAction } from '@/hooks/useResource';
import { clientsApi } from '@/lib/api/endpoints';
import { fullName } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Person } from '@/types/api';
import type { ClientListItem } from '@/types/crm';

/** whose list: the client's own Assigned Sales (CSR), or its KaaS / TaaS salespeople */
export type AssignLine = 'CSR' | 'KAAS' | 'TAAS';
export const lineSalesQuery = (id: string) =>
  queryOptions({
    queryKey: [...clientHooks.keys.all, 'line-sales', id],
    queryFn: () => clientsApi.lineSales(id),
  });

type Mode = 'add' | 'remove' | 'replace';

const MODES: { value: Mode; label: string; hint: string }[] = [
  { value: 'add', label: 'Add', hint: 'Keep who is there, add these people' },
  { value: 'remove', label: 'Remove', hint: 'Take these people off' },
  { value: 'replace', label: 'Replace', hint: 'Only these people from now on' },
];

export function AssignClientsDialog({
  clients,
  line: startLine = 'CSR',
  open,
  onOpenChange,
  onDone,
}: {
  clients: (Pick<ClientListItem, 'id' | 'name' | 'assignments'> & {
    businessUnit?: { name: string } | null;
  })[];
  line?: AssignLine;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onDone?: () => void;
}) {
  const single = clients.length === 1 ? clients[0]! : null;
  const [line, setLine] = useState<AssignLine>(startLine);
  // KaaS / TaaS lists exist for B2B clients; of a mixed pick the others are skipped (and counted)
  const hasLines = clients.some(c => c.businessUnit?.name === 'B2B');
  const lines = useQuery({
    ...lineSalesQuery(single?.id ?? ''),
    enabled: !!single && line !== 'CSR',
  });
  const loading = !!single && line !== 'CSR' && !lines.data;
  // what was picked, per list; until then the list as it is now (several clients: one pick for any list)
  const slot = single ? line : 'CSR';
  const [picked, setPicked] = useState<Partial<Record<AssignLine, Person[]>>>({});
  const current: Person[] = !single
    ? []
    : line === 'CSR'
      ? // the dialog edits Assigned Sales; developers (CASPA assign_to) stay as they are
        single.assignments.filter(a => a.role !== 'DEVELOPER').map(a => a.user)
      : (lines.data?.[line] ?? []);
  const people = picked[slot] ?? current;
  const setPeople = (next: (p: Person[]) => Person[]) =>
    setPicked(x => ({ ...x, [slot]: next(x[slot] ?? current) }));
  const [mode, setMode] = useState<Mode>('add');
  const [note, setNote] = useState('');

  const save = useAction(
    (): Promise<{ added: number; removed: number; notB2b?: number }> =>
      line !== 'CSR'
        ? clientsApi.saveLineSales({
            clientIds: clients.map(c => c.id),
            line,
            userIds: people.map(p => p.id),
            mode: single ? 'replace' : mode,
            note: note || undefined,
          })
        : single
          ? clientsApi.setAssignments(
              single.id,
              people.map(p => p.id),
              note || undefined
            )
          : clientsApi.bulkAssign(
              clients.map(c => c.id),
              people.map(p => p.id),
              mode,
              note || undefined
            ),
    {
      success: r =>
        (r.added || r.removed ? `${r.added} added, ${r.removed} removed` : 'Nothing changed') +
        (r.notB2b ? ` · ${r.notB2b} not B2B, skipped` : ''),
      invalidate: [clientHooks.keys.all],
      onSuccess: () => {
        onOpenChange(false);
        onDone?.();
      },
    }
  );

  const add = (id: string | null, label?: string) => {
    if (!id || people.some(p => p.id === id)) return;
    const [firstName = label ?? '', ...rest] = (label ?? '').split(' ');
    setPeople(p => [...p, { id, firstName, lastName: rest.join(' ') }]);
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={single ? `Who works ${single.name}?` : `Assign ${clients.length} clients`}
      description={
        line === 'CSR'
          ? 'Assigned people see the client and can run the pipeline for it. The SPOCs each person finds are theirs — others don’t see them; managers see their team’s.'
          : `The ${line === 'KAAS' ? 'KaaS' : 'TaaS'} salespeople of the client: its ${line === 'KAAS' ? 'KaaS' : 'TaaS'} SPOCs come up in their Call Priority. The client’s own Assigned Sales stay as they are.`
      }
      submitLabel="Save"
      busy={save.isPending}
      submitDisabled={loading || (!single && !people.length)}
      onSubmit={() => save.mutate(undefined)}
    >
      {hasLines && (
        <Field
          label="For"
          hint={
            !single && line !== 'CSR' ? 'Only the B2B clients of your pick are changed.' : undefined
          }
        >
          <Segmented<AssignLine>
            value={line}
            onChange={setLine}
            options={[
              { value: 'CSR', label: 'The client (CSR)' },
              { value: 'KAAS', label: 'KaaS' },
              { value: 'TAAS', label: 'TaaS' },
            ]}
            className="self-start"
          />
        </Field>
      )}
      <Field label="People" hint="Only people you are allowed to assign are listed.">
        <div className="space-y-2">
          <UserPicker
            purpose="client_assign"
            value={null}
            onChange={(v, o) => add(v, o?.label)}
            placeholder="Add a person…"
          />
          {people.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5">
              {people.map(p => (
                <li
                  key={p.id}
                  className="inline-flex items-center gap-1.5 rounded-full border bg-surface py-0.5 pr-1 pl-0.5 text-[14px]"
                >
                  <UserAvatar person={p} size="xs" />
                  {fullName(p)}
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    aria-label={`Remove ${fullName(p)}`}
                    onClick={() => setPeople(x => x.filter(y => y.id !== p.id))}
                  >
                    <X />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">
              {loading
                ? lines.isError
                  ? 'Could not load who works it. Close and try again.'
                  : 'Loading…'
                : single && line !== 'CSR'
                  ? 'Nobody yet.'
                  : single
                    ? 'Nobody — only its creator, SPOC handlers and admins will see it.'
                    : 'Pick at least one person.'}
            </p>
          )}
        </div>
      </Field>

      {!single && (
        <Field label="What to do">
          <div role="radiogroup" className="grid gap-1.5 sm:grid-cols-3">
            {MODES.map(m => (
              <button
                key={m.value}
                type="button"
                role="radio"
                aria-checked={mode === m.value}
                onClick={() => setMode(m.value)}
                className={cn(
                  'flex flex-col items-start gap-0.5 rounded-lg border bg-surface px-3 py-2 text-left text-[14px] font-medium transition-colors hover:border-primary/40',
                  mode === m.value && 'border-primary bg-primary/5 ring-1 ring-primary/30'
                )}
              >
                {m.label}
                <span className="text-xs font-normal text-muted-foreground">{m.hint}</span>
              </button>
            ))}
          </div>
        </Field>
      )}

      <Field label="Note (optional)" hint="Sent to the people you add.">
        <Textarea value={note} onChange={e => setNote(e.target.value)} rows={2} maxLength={500} />
      </Field>
    </FormDialog>
  );
}
