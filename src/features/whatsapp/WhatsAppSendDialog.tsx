'use client';
// CASPA's WhatsApp icon pop-up (combined_spoc_dashboard.php waModal): pick one of the
// admin-approved messages and send it to one contact or to everyone ticked. sift never sends:
// the accepted ones are QUEUED as one WhatsApp campaign that n8n sends; the rest come back with
// CASPA's reason (no number, already sent this message, same mobile twice, not your contact).

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { WhatsAppIcon } from '@/components/icons/WhatsAppIcon';
import { WaPicker } from './WaPicker';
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
import type { WaSendResult } from '@/types/whatsapp';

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
      <DialogContent className="top-0 left-0 flex h-svh w-screen max-w-none translate-x-0 translate-y-0 flex-col rounded-none p-4 ring-0 sm:max-w-none md:px-6 data-open:zoom-in-100">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <WhatsAppIcon className="size-5 text-[#128C7E]" />
            {one
              ? `WhatsApp ${preview?.name ?? 'this contact'}`
              : `WhatsApp ${fmtNumber(spocIds.length)} contacts`}
          </DialogTitle>
          <DialogDescription>
            Only admin-approved messages can start a WhatsApp chat. Each is shown as it will arrive
            (scroll sideways for more); pick one - it is queued and sent within minutes.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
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
            <WaPicker list={list} value={pick} onChange={setPick} who={one ? preview : undefined} />
          )}
        </div>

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
