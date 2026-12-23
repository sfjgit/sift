'use client';
// CASPA's WhatsApp icon pop-up (combined_spoc_dashboard.php waModal): pick one of the
// admin-approved messages and send it to one contact or to everyone ticked. sift never sends:
// the accepted ones are QUEUED as one WhatsApp campaign that n8n sends; the rest come back with
// CASPA's reason (no number, already sent this message, same mobile twice, not your contact).

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image as ImageIcon, MessageCircle, Send } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Pill } from '@/components/common/badges';
import { Spinner } from '@/components/common/states';
import { whatsappApi } from '@/lib/api/endpoints';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { WaSendResult } from '@/types/whatsapp';

/** {{1}} name · {{2}} designation · {{3}} organisation, filled for the preview */
const fill = (
  body: string,
  who?: { name: string; designation?: string | null; client?: string | null }
) =>
  body
    .replace(/\{\{\s*1\s*\}\}/g, who?.name || 'Name')
    .replace(/\{\{\s*2\s*\}\}/g, who?.designation || 'Designation')
    .replace(/\{\{\s*3\s*\}\}/g, who?.client || 'Organisation');

export function WhatsAppSendDialog({
  spocIds,
  preview,
  onClose,
}: {
  spocIds: string[];
  /** for a 1:1 send: whose name fills the preview */
  preview?: { name: string; designation?: string | null; client?: string | null };
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const msgs = useQuery({ queryKey: ['whatsapp', 'messages'], queryFn: whatsappApi.messages });
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WaSendResult | null>(null);
  const list = msgs.data ?? [];
  const chosen = list.find(m => m.id === pick) ?? null;
  const one = spocIds.length === 1;

  const send = async () => {
    if (!chosen) return;
    setBusy(true);
    setError(null);
    try {
      const r = await whatsappApi.send(spocIds, chosen.id);
      setResult(r);
      void qc.invalidateQueries({ queryKey: ['spoc-messages'] });
      void qc.invalidateQueries({ queryKey: ['whatsapp'] });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not queue the message');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageCircle className="size-5 text-success" />
            {one
              ? `WhatsApp ${preview?.name ?? 'this contact'}`
              : `WhatsApp ${fmtNumber(spocIds.length)} contacts`}
          </DialogTitle>
          <DialogDescription>
            Only admin-approved messages can start a WhatsApp chat. Pick one; it is queued and sent
            within minutes.
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Pill tone={result.accepted ? 'success' : 'neutral'}>
                {fmtNumber(result.accepted)} queued
              </Pill>
              {result.refused.length > 0 && (
                <Pill tone="warning">{fmtNumber(result.refused.length)} not sent</Pill>
              )}
              <span className="text-muted-foreground">of {fmtNumber(result.total)}</span>
              {result.accepted > 0 && (
                <Link href="/whatsapp" className="ml-auto text-primary hover:underline">
                  Track it in My WhatsApp →
                </Link>
              )}
            </div>
            {result.refused.length > 0 && (
              <div className="crm-box crm-scroll max-h-72">
                <table className="crm-sheet">
                  <thead className="sticky top-0 z-10">
                    <tr>
                      <th scope="col">Contact</th>
                      <th scope="col">Why not sent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.refused.map(r => (
                      <tr key={r.spocId}>
                        <td>
                          <Link href={`/spocs/${r.spocId}`} className="hover:text-primary">
                            {r.name}
                          </Link>
                        </td>
                        <td className="text-muted-foreground">{r.text}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : msgs.isLoading ? (
          <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Spinner /> Loading approved messages…
          </p>
        ) : !list.length ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No approved message has room left right now. Ask the WhatsApp admin to approve one.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="crm-box crm-scroll max-h-[55vh]">
              <table className="crm-sheet">
                <thead className="sticky top-0 z-10">
                  <tr>
                    <th scope="col">Message</th>
                    <th scope="col">Line</th>
                    <th
                      scope="col"
                      className="text-right"
                      title="Sends left on the approved copies"
                    >
                      Room
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.map(m => (
                    <tr
                      key={m.id}
                      onClick={() => setPick(m.id)}
                      className={cn(
                        'cursor-pointer hover:bg-muted/50',
                        pick === m.id && 'bg-primary/10'
                      )}
                      aria-selected={pick === m.id}
                    >
                      <td className="font-medium">
                        <span className="flex items-center gap-1.5">
                          {m.template?.headerType === 'image' && (
                            <ImageIcon className="size-3.5 text-muted-foreground" />
                          )}
                          {m.name}
                        </span>
                      </td>
                      <td className="text-muted-foreground uppercase">{m.serviceLine ?? '—'}</td>
                      <td className="text-right tabular">{fmtNumber(m.room)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              {chosen?.template ? (
                <div className="flex flex-col gap-2">
                  <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                    Preview{one && preview ? ` · as ${preview.name} sees it` : ''}
                  </span>
                  {chosen.imageUrl && chosen.template.headerType === 'image' && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={chosen.imageUrl}
                      alt=""
                      className="max-h-40 w-fit rounded-md border object-contain"
                    />
                  )}
                  <div className="max-w-md rounded-lg rounded-tl-none bg-success/10 px-3 py-2 text-sm whitespace-pre-wrap">
                    {fill(chosen.template.body, one ? preview : undefined)}
                    {chosen.template.footer && (
                      <p className="mt-1 text-xs text-muted-foreground">{chosen.template.footer}</p>
                    )}
                  </div>
                  {chosen.summary && (
                    <p className="text-xs text-muted-foreground">{chosen.summary}</p>
                  )}
                </div>
              ) : (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  Pick a message to see it.
                </p>
              )}
            </div>
          </div>
        )}

        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          {result ? (
            <Button onClick={onClose}>Done</Button>
          ) : (
            <>
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button disabled={!chosen || busy} onClick={send}>
                {busy ? <Spinner /> : <Send />} Send{!one && ` to ${fmtNumber(spocIds.length)}`}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
