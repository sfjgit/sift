// File: ReleaseRequestDialog.tsx
// Path: src/features/spocs/ReleaseRequestDialog.tsx
//
// Raise a release (give up) or takeover (claim) request on a SPOC — CASPA approve_spocs.php.
// The kind is fixed by who you are: if you own the SPOC you can release it, otherwise you can
// ask to take it over.

'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import { Field } from '@/components/forms/fields';
import { useAction } from '@/hooks/useResource';
import { spocReleaseApi } from '@/lib/api/endpoints';

export function ReleaseRequestDialog({
  spocId,
  spocName,
  kind,
  open,
  onOpenChange,
}: {
  spocId: string;
  spocName: string;
  kind: 'RELEASE' | 'TAKEOVER';
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [reason, setReason] = useState('');
  const raise = useAction(() => spocReleaseApi.raise(spocId, { kind, reason: reason.trim() }), {
    onSuccess: () => {
      toast.success('Request raised — a lead will decide');
      setReason('');
      onOpenChange(false);
    },
  });

  const release = kind === 'RELEASE';
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{release ? 'Release this SPOC' : 'Request takeover'}</DialogTitle>
          <DialogDescription>
            {release
              ? `Ask your lead to take ${spocName} off you. If approved, it moves to them to reassign.`
              : `Ask to take ${spocName} over from its current owner. A lead decides.`}
          </DialogDescription>
        </DialogHeader>
        <Field label="Reason" htmlFor="rel-reason" required>
          <Textarea
            id="rel-reason"
            rows={3}
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder={release ? 'Why you are giving it up…' : 'Why you should own it…'}
          />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={raise.isPending}>
            Cancel
          </Button>
          <Button
            disabled={raise.isPending || !reason.trim()}
            onClick={() => {
              if (!reason.trim()) return toast.error('Give a reason');
              raise.mutate(undefined);
            }}
          >
            {raise.isPending ? <Loader2 className="animate-spin" /> : null}
            {release ? 'Request release' : 'Request takeover'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
