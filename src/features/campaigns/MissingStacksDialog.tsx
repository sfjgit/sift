// File: MissingStacksDialog.tsx
// Path: src/features/campaigns/MissingStacksDialog.tsx
//
// CASPA's "N of M client(s) need their Tech Stack / Training Programs first" (view_spoc_kaas_dashboard.php
// #ccMissOverlay, ccMissingPopup): before KaaS mails are written, the clients of the ticked SPOCs that lack a
// readable Tech Stack report or Training Programs. CASPA then sent them to its stack finder; that program isn't
// connected to sift yet, so here you choose who is written now and add the missing files on the client yourself.

'use client';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { fmtNumber } from '@/lib/format';

export interface KaasReady {
  notInScope: number;
  clients: {
    clientId: string;
    clientName: string;
    people: number;
    spocIds: string[];
    written: number;
    /** ok | missing | "unreadable: why" */
    tech: string;
    training: number;
  }[];
}
const lacks = (c: KaasReady['clients'][number]) => c.tech !== 'ok' || !c.training;
/** the SPOCs whose client has both, and those whose client has only one of the two */
export const splitReady = (r: KaasReady) => ({
  missing: r.clients.filter(lacks),
  ready: r.clients.filter(c => !lacks(c)).flatMap(c => c.spocIds),
  partly: r.clients
    .filter(c => lacks(c) && (c.tech === 'ok' || c.training))
    .flatMap(c => c.spocIds),
});
const spocs = (n: number) => `${fmtNumber(n)} SPOC${n === 1 ? '' : 's'}`;

function Has({ ok, text, why }: { ok: boolean; text: string; why?: string }) {
  return (
    <span className={ok ? 'text-success' : 'font-medium text-destructive'}>
      {text}
      {why && <span className="font-normal text-muted-foreground"> ({why})</span>}
    </span>
  );
}

export function MissingStacksDialog({
  data,
  estimate,
  off,
  onWrite,
  onClose,
}: {
  data: KaasReady;
  /** what writing this many SPOCs costs and takes */
  estimate: (n: number) => string;
  /** why nothing can be written yet */
  off: string | null;
  onWrite: (spocIds: string[], allowMissing: boolean) => void;
  onClose: () => void;
}) {
  const { missing, ready, partly } = splitReady(data);
  const some = [...ready, ...partly];
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {fmtNumber(missing.length)} of {fmtNumber(data.clients.length)} client(s) need their
            Tech Stack / Training Programs first
          </DialogTitle>
          <DialogDescription>
            The mails are written from these two. Add what is missing on the client, then generate
            again. A client with neither gets no mails.
          </DialogDescription>
        </DialogHeader>
        <div className="crm-box crm-scroll max-h-[50vh]">
          <table className="crm-sheet">
            <thead className="sticky top-0 z-10">
              <tr>
                <th>Client</th>
                <th className="text-right">SPOCs</th>
                <th>Tech Stack</th>
                <th>Training Programs</th>
              </tr>
            </thead>
            <tbody>
              {missing.map(c => (
                <tr key={c.clientId}>
                  <td>
                    <a
                      href={`/clients/${c.clientId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline"
                    >
                      {c.clientName}
                    </a>
                  </td>
                  <td className="text-right">{fmtNumber(c.people)}</td>
                  <td>
                    {c.tech === 'ok' ? (
                      <Has ok text="found" />
                    ) : c.tech === 'missing' ? (
                      <Has ok={false} text="NONE" />
                    ) : (
                      <Has
                        ok={false}
                        text="NOT READABLE"
                        why={c.tech.replace(/^unreadable:\s*/, '')}
                      />
                    )}
                  </td>
                  <td>
                    <Has
                      ok={!!c.training}
                      text={c.training ? `found (${fmtNumber(c.training)})` : 'NONE'}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {off && <p className="text-xs text-muted-foreground">{off}</p>}
        <DialogFooter className="sm:justify-between">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <span className="flex flex-wrap justify-end gap-2">
            {partly.length > 0 && (
              <Button
                variant="outline"
                disabled={!!off}
                title={`Also write the SPOCs whose client has only one of the two; their mails are marked "check before sending". ${estimate(some.length)}`}
                onClick={() => onWrite(some, true)}
              >
                Continue with what is there · {spocs(some.length)}
              </Button>
            )}
            <Button
              disabled={!!off || !ready.length}
              title={
                ready.length
                  ? `Only the SPOCs whose client has both. ${estimate(ready.length)}`
                  : 'No ticked SPOC has a client with both'
              }
              onClick={() => onWrite(ready, false)}
            >
              ✨ Write the complete ones · {spocs(ready.length)}
            </Button>
          </span>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
