// File: PersonalMails.tsx
// Path: src/features/campaigns/PersonalMails.tsx
//
// F2 + F3 — CASPA's personalised-mail generation (?api=ptpl_readiness / ptpl_generate and its queue):
//   GenerateDialog   pick the model, see what each client has (reports, programmes, CSR figures) — run the CSR
//                    figures step for the ones missing them, or Continue without — then queue one job per SPOC.
//   PtplQueuePane    my queue: waiting / writing / done / skipped / failed, cost, ⏸ pause, ▶ resume, 🗑 clear.
// The server writes the mails with the person's own Claude key and saves them as Saved Templates (E6), which
// Create & Assign then uses. CSR only, like CASPA.

'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { api, toApiError } from '@/lib/api/client';
import { pipelineApi } from '@/lib/api/endpoints';
import { fmtDateTime, fmtNumber } from '@/lib/format';

interface Readiness {
  notInScope: number;
  clients: {
    clientId: string;
    clientName: string;
    people: number;
    spocIds: string[];
    written: number;
    reports: number;
    programmes: number;
    figures: number;
  }[];
}
interface Models {
  default: string;
  models: { id: string; label: string; inPer1M: number; outPer1M: number }[];
}
interface Queue {
  counts: Record<string, number>;
  costUsd: number;
  jobs: {
    id: string;
    spocId: string;
    status: string;
    why: string | null;
    model: string;
    costUsd: number;
    createdAt: string;
    finishedAt: string | null;
    spocName: string | null;
    designation: string | null;
    clientName: string | null;
  }[];
}

const STATUS: Record<string, string> = {
  queued: 'Waiting',
  paused: 'Paused',
  running: 'Writing…',
  done: 'Done',
  skipped: 'Skipped',
  failed: 'Failed',
  cancelled: 'Cleared',
};

export function GenerateDialog({ spocIds, onClose }: { spocIds: string[]; onClose: () => void }) {
  const qc = useQueryClient();
  const models = useQuery({
    queryKey: ['personal-mails', 'models'],
    queryFn: () => api.get<Models>('/personal-mails/models'),
  });
  const ready = useQuery({
    queryKey: ['personal-mails', 'readiness', spocIds],
    queryFn: () => api.post<Readiness>('/personal-mails/readiness', { spocIds }),
  });
  const key = useQuery({
    queryKey: ['me', 'ai-key'],
    queryFn: () => api.get<{ hasOwn: boolean; masked: string }>('/me/ai-key'),
  });
  const [model, setModel] = useState('');
  const [regenerate, setRegenerate] = useState(false);
  const [started, setStarted] = useState<Set<string>>(new Set());
  const pick = model || models.data?.default || '';
  const missing = (ready.data?.clients ?? []).filter(c => !c.programmes && !c.figures);

  const harvest = useMutation({
    mutationFn: (clientId: string) => pipelineApi.start({ stepKey: 'figures', clientId }),
    onSuccess: (_r, clientId) => {
      setStarted(s => new Set(s).add(clientId));
      toast.success('CSR figures run started — queue the mails once it has finished');
    },
    onError: e => toast.error(toApiError(e).message),
  });
  const queue = useMutation({
    mutationFn: (allowMissing: boolean) =>
      api.post<{
        queued: number;
        skipped: { notInScope: number; alreadyQueued: number; alreadyWritten: number };
      }>('/personal-mails/queue', {
        spocIds,
        model: pick,
        allowMissing,
        regenerate,
      }),
    onSuccess: r => {
      const s = r.skipped;
      toast.success(
        `${fmtNumber(r.queued)} queued` +
          (s.alreadyWritten ? ` · ${s.alreadyWritten} already have mails` : '') +
          (s.alreadyQueued ? ` · ${s.alreadyQueued} already in the queue` : '') +
          (s.notInScope ? ` · ${s.notInScope} not yours` : '')
      );
      qc.invalidateQueries({ queryKey: ['personal-mails', 'queue'] });
      onClose();
    },
    onError: e => toast.error(toApiError(e).message),
  });

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>✍️ Write personalised mails</DialogTitle>
          <DialogDescription>
            Six mails per SPOC (first contact + 5 follow-ups) from what sift has on the client — CSR
            programmes and figures. Written in the background with your own Claude key; they appear
            in Templates and in Create &amp; Assign.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-xs">
          {key.data && !key.data.hasOwn && (
            <p className="rounded-md border border-destructive/40 bg-destructive/5 p-2 text-destructive">
              You have no Claude key of your own — add it under 🔑 My Claude key first. Mails are
              written with each person&apos;s own key.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2">
              Model
              <select
                className="h-8 rounded-md border bg-background px-2"
                value={pick}
                onChange={e => setModel(e.target.value)}
              >
                {(models.data?.models ?? []).map(m => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="inline-flex items-center gap-1">
              <input
                type="checkbox"
                checked={regenerate}
                onChange={e => setRegenerate(e.target.checked)}
              />{' '}
              Write again for SPOCs that already have mails
            </label>
          </div>
          <div className="crm-box crm-scroll max-h-[45vh]">
            <table className="crm-sheet">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th>Client</th>
                  <th className="text-right">SPOCs</th>
                  <th className="text-right">Have mails</th>
                  <th className="text-right">Reports</th>
                  <th className="text-right">Programmes</th>
                  <th className="text-right">CSR figures</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {(ready.isLoading || ready.isError) && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-muted-foreground">
                      {ready.isLoading
                        ? 'Checking what each client has…'
                        : toApiError(ready.error).message}
                    </td>
                  </tr>
                )}
                {ready.data?.clients.map(c => {
                  const gap = !c.programmes && !c.figures;
                  return (
                    <tr key={c.clientId} className={gap ? 'bg-amber-500/5' : undefined}>
                      <td>{c.clientName}</td>
                      <td className="text-right">{c.people}</td>
                      <td className="text-right">{c.written || ''}</td>
                      <td className="text-right">{c.reports || '—'}</td>
                      <td className="text-right">{c.programmes || '—'}</td>
                      <td className="text-right">{c.figures || '—'}</td>
                      <td>
                        {gap &&
                          (started.has(c.clientId) ? (
                            <span className="text-muted-foreground">running…</span>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-6"
                              disabled={harvest.isPending}
                              onClick={() => harvest.mutate(c.clientId)}
                            >
                              Run CSR figures
                            </Button>
                          ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!!ready.data?.notInScope && (
            <p className="text-muted-foreground">
              {ready.data.notInScope} of the ticked SPOCs are not yours — left out.
            </p>
          )}
          {missing.length > 0 && (
            <p className="text-amber-700 dark:text-amber-400">
              {missing.length} client{missing.length === 1 ? ' has' : 's have'} no CSR programmes or
              figures in sift. Run CSR figures for them and queue afterwards, or continue — their
              mails are then written without figures (and those SPOCs are skipped unless you
              continue).
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            {missing.length > 0 && (
              <Button
                variant="outline"
                disabled={queue.isPending || !key.data?.hasOwn}
                onClick={() => queue.mutate(true)}
              >
                Continue without them
              </Button>
            )}
            <Button
              disabled={queue.isPending || !key.data?.hasOwn || !ready.data?.clients.length}
              onClick={() => queue.mutate(false)}
            >
              Queue {fmtNumber(spocIds.length)} SPOC{spocIds.length === 1 ? '' : 's'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function PtplQueuePane() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['personal-mails', 'queue'],
    queryFn: () => api.get<Queue>('/personal-mails/queue'),
    refetchInterval: d =>
      (d.state.data?.counts.queued ?? 0) + (d.state.data?.counts.running ?? 0) > 0 ? 5000 : false,
  });
  const act = useMutation({
    mutationFn: (a: 'pause' | 'resume' | 'clear') =>
      api.post<{ changed: number }>(`/personal-mails/queue/${a}`),
    onSuccess: r => {
      toast.success(`${fmtNumber(r.changed)} changed`);
      qc.invalidateQueries({ queryKey: ['personal-mails', 'queue'] });
    },
    onError: e => toast.error(toApiError(e).message),
  });
  const c = q.data?.counts ?? {};
  return (
    <div className="space-y-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        {Object.keys(STATUS).map(k => (
          <span key={k} className="rounded border px-1.5 py-0.5">
            {STATUS[k]} <b>{fmtNumber(c[k] ?? 0)}</b>
          </span>
        ))}
        <span className="text-muted-foreground">
          Claude cost so far ${(q.data?.costUsd ?? 0).toFixed(2)}
        </span>
        <span className="ml-auto flex gap-1">
          <Button
            size="sm"
            variant="outline"
            disabled={!c.queued || act.isPending}
            onClick={() => act.mutate('pause')}
          >
            ⏸ Pause
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!c.paused || act.isPending}
            onClick={() => act.mutate('resume')}
          >
            ▶ Resume
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!(c.queued || c.paused) || act.isPending}
            onClick={() => act.mutate('clear')}
          >
            🗑 Clear waiting
          </Button>
        </span>
      </div>
      <div className="crm-box crm-scroll max-h-[55vh]">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th>SPOC</th>
              <th>Designation</th>
              <th>Client</th>
              <th>Status</th>
              <th>Note</th>
              <th>Model</th>
              <th className="text-right">Cost</th>
              <th>Queued</th>
              <th>Finished</th>
            </tr>
          </thead>
          <tbody>
            {(q.isLoading || q.isError || !q.data?.jobs.length) && (
              <tr>
                <td colSpan={9} className="py-6 text-center text-muted-foreground">
                  {q.isLoading
                    ? 'Loading…'
                    : q.isError
                      ? toApiError(q.error).message
                      : 'Nothing queued — tick SPOCs in Create Campaign (Personalised, CSR) and use ✍️ Write mails.'}
                </td>
              </tr>
            )}
            {q.data?.jobs.map(j => (
              <tr key={j.id}>
                <td>{j.spocName}</td>
                <td>{j.designation}</td>
                <td>{j.clientName}</td>
                <td className={j.status === 'failed' ? 'text-destructive' : undefined}>
                  {STATUS[j.status] ?? j.status}
                </td>
                <td className="max-w-80 truncate" title={j.why ?? undefined}>
                  {j.why}
                </td>
                <td>{j.model.replace('claude-', '')}</td>
                <td className="text-right">{j.costUsd ? `$${j.costUsd.toFixed(3)}` : ''}</td>
                <td className="whitespace-nowrap">{fmtDateTime(j.createdAt)}</td>
                <td className="whitespace-nowrap">
                  {j.finishedAt ? fmtDateTime(j.finishedAt) : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
