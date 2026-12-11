// File: AssignActions.tsx
// Path: src/features/assignments/AssignActions.tsx
//
// CASPA's four buttons on the assignment report, with its words: "Assign Client",
// "Transfer Client + SPOCs", "Remove Assignment", "Reassign SPOC Owner".
//
// Three of them already had endpoints here, so they call those rather than getting a second
// implementation — one place that assigns a client, not two that can drift. Only the transfer
// is new, because moving a client and its SPOCs in two steps is how a client ends up with a new
// owner whose SPOCs still belong to whoever left.

'use client';

import { useState } from 'react';
import { ArrowLeftRight, Loader2, UserMinus, UserPlus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Field } from '@/components/forms/fields';
import { FormCanvas } from '@/components/forms/FormCanvas';
import { UserMultiPicker, UserPicker } from '@/components/pickers/pickers';
import { useAction } from '@/hooks/useResource';
import { assignmentsApi, clientsApi, spocsApi } from '@/lib/api/endpoints';

export type AssignAction = 'assign_client' | 'transfer' | 'remove_assignment' | 'reassign_spoc';

const TITLE: Record<AssignAction, string> = {
  assign_client: 'Assign Client',
  transfer: 'Transfer Client + SPOCs',
  remove_assignment: 'Remove Assignment',
  reassign_spoc: 'Reassign SPOC Owner',
};

export function AssignActionBar({
  action,
  ids,
  onDone,
  onClose,
}: {
  action: AssignAction | null;
  /** the ticked rows — clients for the first three, SPOCs for the last */
  ids: string[];
  onDone: () => void;
  onClose: () => void;
}) {
  const [userIds, setUserIds] = useState<string[]>([]);
  const [oneUser, setOneUser] = useState<string | null>(null);
  const [withSpocs, setWithSpocs] = useState(true);
  const [note, setNote] = useState('');

  const reset = () => {
    setUserIds([]);
    setOneUser(null);
    setWithSpocs(true);
    setNote('');
  };
  const finish = (msg: string) => {
    toast.success(msg);
    reset();
    onDone();
    onClose();
  };

  const assign = useAction(
    (mode: 'add' | 'remove') => clientsApi.bulkAssign(ids, userIds, mode, note.trim() || undefined),
    { onSuccess: (_r, mode) => finish(mode === 'add' ? 'Clients assigned' : 'Assignment removed') }
  );
  const transfer = useAction<void, { clients: number; newlyAssigned: number; spocs: number }>(
    () =>
      assignmentsApi.transfer({
        clientIds: ids,
        toUserId: oneUser!,
        withSpocs,
        note: note.trim() || undefined,
      }),
    { onSuccess: r => finish(`${r.clients} transferred · ${r.spocs} SPOCs moved`) }
  );
  const reassign = useAction<void>(
    () => spocsApi.bulkAssign(ids, oneUser!, note.trim() || undefined),
    { onSuccess: () => finish('SPOC owner changed') }
  );

  if (!action) return null;
  const many = action === 'assign_client' || action === 'remove_assignment';
  const busy = assign.isPending || transfer.isPending || reassign.isPending;

  const go = () => {
    if (many && !userIds.length) return toast.error('Pick at least one person');
    if (!many && !oneUser) return toast.error('Pick who it goes to');
    if (action === 'assign_client') assign.mutate('add');
    else if (action === 'remove_assignment') assign.mutate('remove');
    else if (action === 'transfer') transfer.mutate(undefined);
    else reassign.mutate(undefined);
  };

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{TITLE[action]}</DialogTitle>
          <DialogDescription>
            {ids.length} {action === 'reassign_spoc' ? 'SPOC' : 'client'}
            {ids.length === 1 ? '' : 's'} selected.
          </DialogDescription>
        </DialogHeader>

        <FormCanvas className="space-y-3">
          {many ? (
            <Field
              label={action === 'remove_assignment' ? 'Take these people off' : 'Assign to'}
              htmlFor="aa-users"
            >
              <UserMultiPicker
                id="aa-users"
                purpose="client_assign"
                value={userIds}
                onChange={setUserIds}
                placeholder="Search people…"
              />
            </Field>
          ) : (
            <Field label="Give them to" htmlFor="aa-user">
              <UserPicker
                id="aa-user"
                purpose="client_assign"
                value={oneUser}
                onChange={setOneUser}
                clearable
              />
            </Field>
          )}

          {action === 'transfer' && (
            <div className="flex items-center gap-2 rounded-lg border bg-surface/60 px-3 py-2.5">
              <Switch id="aa-spocs" checked={withSpocs} onCheckedChange={setWithSpocs} />
              <label htmlFor="aa-spocs" className="flex-1 text-[13px]">
                Move the SPOCs at these clients too
                <span className="block text-xs text-muted-foreground">
                  Leave this on unless you mean to split a client from its people.
                </span>
              </label>
            </div>
          )}

          <Field label="Note" htmlFor="aa-note" hint="Kept on the record and on the history tab">
            <Textarea
              id="aa-note"
              rows={2}
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Why this moved — optional"
            />
          </Field>
        </FormCanvas>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            onClick={go}
            disabled={busy}
            variant={action === 'remove_assignment' ? 'destructive' : 'default'}
          >
            {busy ? <Loader2 className="animate-spin" /> : null}
            {TITLE[action]}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** the row of buttons above a table, enabled only once something is ticked */
export function AssignButtons({
  kind,
  count,
  onPick,
}: {
  kind: 'clients' | 'spocs';
  count: number;
  onPick: (a: AssignAction) => void;
}) {
  const off = count === 0;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[13px] text-muted-foreground">
        {count ? `${count} selected` : 'Tick rows to act on them'}
      </span>
      {kind === 'clients' ? (
        <>
          <Button
            size="sm"
            variant="outline"
            disabled={off}
            onClick={() => onPick('assign_client')}
          >
            <UserPlus /> Assign Client
          </Button>
          <Button size="sm" variant="outline" disabled={off} onClick={() => onPick('transfer')}>
            <ArrowLeftRight /> Transfer Client + SPOCs
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={off}
            onClick={() => onPick('remove_assignment')}
          >
            <UserMinus /> Remove Assignment
          </Button>
        </>
      ) : (
        <Button size="sm" variant="outline" disabled={off} onClick={() => onPick('reassign_spoc')}>
          <Users /> Reassign SPOC Owner
        </Button>
      )}
    </div>
  );
}
