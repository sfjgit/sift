// File: PersonalMails.tsx
// Path: src/features/campaigns/PersonalMails.tsx
//
// F2 + F3 — CASPA's personalised-mail generation (?api=ptpl_readiness / ptpl_generate and its queue):
//   InlinePersonalise   pick the model and queue one job per ticked SPOC. KaaS first checks which clients have
//                       their Tech Stack + Training Programs (MissingStacksDialog when some don't).
//   PtplQueuePane       my queue: waiting / writing / done / skipped / failed, cost, ⏸ pause, ▶ resume, 🗑 clear.
// The server writes the mails with the person's own Claude key and saves them as Saved Templates (E6), which
// Create & Assign then uses. CSR and KaaS; TaaS mails come from AI Agent 3, not connected yet.

'use client';

import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { PICK_BTN, PickPill } from '@/components/caspa/kit';
import { Button } from '@/components/ui/button';
import { api, toApiError } from '@/lib/api/client';
import { fmtDateTime, fmtNumber } from '@/lib/format';
import { MissingStacksDialog, splitReady, type KaasReady } from './MissingStacksDialog';
import { MyClaudeKeyDialog } from './MyClaudeKey';

interface Models {
  default: string;
  /** which service lines are switched on */
  on: Record<string, boolean>;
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

const KAAS_OFF =
  'KaaS mails are ready but not switched on yet: you can check the clients, nothing is written or charged.';

const STATUS: Record<string, string> = {
  queued: 'Waiting',
  paused: 'Paused',
  running: 'Writing…',
  done: 'Done',
  skipped: 'Skipped',
  failed: 'Failed',
  cancelled: 'Cleared',
};

// CASPA "Personalised Template (AI)" — inline on Create Campaign (view_spoc_csr_dashboard.php
// #ccPersonalBox): model picker + 🔑 My Claude key + ✨ Generate personalised template + ➕ Add to
// queue + status + the generation queue. Kept inline (not a dialog) to match CASPA, which the teams
// are trained on. Mails are written in the background with the person's own Claude key.
export function InlinePersonalise({
  category,
  spocIds,
  ticked,
}: {
  category: 'CSR' | 'KaaS';
  /** the ticked SPOCs that have no saved mails yet — the only ones ever written (and paid for) */
  spocIds: string[];
  /** how many are ticked in all */
  ticked: number;
}) {
  const qc = useQueryClient();
  const models = useQuery({
    queryKey: ['personal-mails', 'models'],
    queryFn: () => api.get<Models>('/personal-mails/models'),
  });
  const key = useQuery({
    queryKey: ['me', 'ai-key'],
    queryFn: () => api.get<{ hasOwn: boolean; masked: string }>('/me/ai-key'),
  });
  const q = useQuery({
    queryKey: ['personal-mails', 'queue'],
    queryFn: () => api.get<Queue>('/personal-mails/queue'),
    refetchInterval: 5000,
  });
  const [model, setModel] = useState('');
  const [keyOpen, setKeyOpen] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const pick = model || models.data?.default || '';
  const noKey = !!key.data && !key.data.hasOwn;
  const none = spocIds.length === 0;
  const kaas = category === 'KaaS';
  const off = kaas && models.data && !models.data.on.KaaS ? KAAS_OFF : null;
  /** the pop-up, and whether SPOCs that already have mails are written again */
  const [missing, setMissing] = useState<{ data: KaasReady; regenerate: boolean } | null>(null);

  // CASPA's estimate: 6,000 tokens in + 4,000 out per SPOC, about 45 s each, one at a time
  const estimate = (n: number) => {
    const m = models.data?.models.find(x => x.id === pick);
    const usd = m ? (n * (6000 * m.inPer1M + 4000 * m.outPer1M)) / 1e6 : 0;
    return `About $${usd.toFixed(2)} and ${fmtNumber(Math.ceil((n * 45) / 60))} min.`;
  };

  const queue = useMutation({
    mutationFn: ({
      ids,
      allowMissing,
      regenerate,
    }: {
      ids: string[];
      allowMissing: boolean;
      regenerate: boolean;
    }) =>
      api.post<{
        queued: number;
        skipped: { notInScope: number; alreadyQueued: number; alreadyWritten: number };
      }>('/personal-mails/queue', {
        spocIds: ids,
        category,
        model: pick,
        allowMissing,
        regenerate,
      }),
    onSuccess: r => {
      setMissing(null);
      const s = r.skipped;
      const msg =
        `${fmtNumber(r.queued)} queued` +
        (s.alreadyWritten ? ` · ${s.alreadyWritten} already written` : '') +
        (s.alreadyQueued ? ` · ${s.alreadyQueued} already in the queue` : '') +
        (s.notInScope ? ` · ${s.notInScope} not yours` : '');
      setStatus(msg);
      toast.success(`${msg} — writing in the background with your Claude key`);
      qc.invalidateQueries({ queryKey: ['personal-mails', 'queue'] });
    },
    onError: e => toast.error(toApiError(e).message),
  });

  const check = useMutation({
    mutationFn: () =>
      api.post<KaasReady>('/personal-mails/readiness', { spocIds, category }, { timeout: 120_000 }),
    onError: e => toast.error(toApiError(e).message),
  });
  // KaaS: the clients first, then the mails; CSR writes from whatever the client has
  const generate = async (regenerate: boolean) => {
    if (!kaas) return queue.mutate({ ids: spocIds, allowMissing: true, regenerate });
    setStatus(null);
    const data = await check.mutateAsync().catch(() => null);
    if (!data) return;
    if (splitReady(data).missing.length) setMissing({ data, regenerate });
    else if (off) setStatus('Every client has its Tech Stack and Training Programs');
    else queue.mutate({ ids: spocIds, allowMissing: false, regenerate });
  };
  const busy = queue.isPending || check.isPending;
  // while KaaS is off the check still works, and it needs no key
  const cant = busy || none || (noKey && !off);

  const counts = q.data?.counts ?? {};
  const active = (counts.queued ?? 0) + (counts.running ?? 0) + (counts.paused ?? 0);
  const done = counts.done ?? 0;

  // a mail set just finished: the list below learns who has saved mails now
  const seenDone = useRef<number | null>(null);
  useEffect(() => {
    if (!q.data) return;
    if (seenDone.current !== null && done > seenDone.current)
      void qc.invalidateQueries({ queryKey: ['campaign-assign', 'check'] });
    seenDone.current = done;
  }, [q.data, done, qc]);

  return (
    <div className="space-y-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <select
          className="h-9 rounded-md border bg-muted/50 px-2.5 text-[13px]"
          value={pick}
          onChange={e => setModel(e.target.value)}
          title="Claude model used to write the emails"
        >
          {(models.data?.models ?? []).map(m => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setKeyOpen(true)}
          title="Add or change your own Claude API key (saved for your login)"
        >
          🔑 My Claude key
        </Button>
        <span className="text-muted-foreground">
          {key.data
            ? key.data.hasOwn
              ? `Using your key ${key.data.masked}`
              : 'No key of your own yet'
            : ''}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          className="bg-amber-600 text-white hover:bg-amber-700"
          disabled={cant}
          onClick={() => void generate(false)}
          title={`Write the six mails for the ticked SPOCs that have none yet (your own Claude key). ${estimate(spocIds.length)}`}
        >
          ✨ Generate personalised template
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={cant}
          onClick={() => void generate(true)}
          title="Queue the ticked SPOCs, re-writing any that already have mails — runs in the background and carries on after a refresh."
        >
          ➕ Add to queue
        </Button>
        <span className="cc-gen-status text-muted-foreground">
          {check.isPending
            ? 'Checking Tech Stack & Training Programs…'
            : (status ??
              (active || done
                ? `Queue: ${fmtNumber(active)} waiting/writing${done ? ` · ${fmtNumber(done)} done` : ''}`
                : 'Not generated yet'))}
        </span>
      </div>
      {off && <p className="text-muted-foreground">{off}</p>}
      {noKey && !off && (
        <p className="text-destructive">
          Add your own Claude key first — mails are written with your key.
        </p>
      )}
      {none && (
        <p className="text-muted-foreground">
          {ticked
            ? 'Every ticked SPOC already has saved mails.'
            : 'Tick SPOCs below — the ones without saved mails are the ones generated.'}
        </p>
      )}
      {active > 0 && (
        <div className="rounded-md border bg-muted/30 p-2">
          <PtplQueuePane />
        </div>
      )}
      {missing && (
        <MissingStacksDialog
          data={missing.data}
          estimate={estimate}
          off={off}
          onClose={() => setMissing(null)}
          onWrite={(ids, allowMissing) =>
            queue.mutate({ ids, allowMissing, regenerate: missing.regenerate })
          }
        />
      )}
      {keyOpen && (
        <MyClaudeKeyDialog
          onClose={() => {
            setKeyOpen(false);
            void key.refetch();
          }}
        />
      )}
    </div>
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
  const [only, setOnly] = useState('');
  const jobs = (q.data?.jobs ?? []).filter(j => !only || j.status === only);
  const all = Object.values(c).reduce((a, n) => a + n, 0);
  return (
    <div className="space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <PickPill
          on={!only}
          onClick={() => setOnly('')}
          count={{ n: q.data ? all : undefined, failed: q.isError }}
        >
          All
        </PickPill>
        {Object.keys(STATUS).map(k => (
          <PickPill
            key={k}
            on={only === k}
            onClick={() => setOnly(k)}
            count={{ n: q.data ? (c[k] ?? 0) : undefined, failed: q.isError }}
          >
            {STATUS[k]}
          </PickPill>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span>
          Showing {fmtNumber(jobs.length)} of {fmtNumber(only ? (c[only] ?? 0) : all)}
          {all > (q.data?.jobs.length ?? 0) && ' (the latest 200 are listed)'} · Claude cost so far
          ${(q.data?.costUsd ?? 0).toFixed(2)}
        </span>
        <span className="ml-auto flex gap-2">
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
            className={PICK_BTN}
            title="Empty the writing queue (mails already written are kept)"
            disabled={!(c.queued || c.paused) || act.isPending}
            onClick={() => act.mutate('clear')}
          >
            ■ Stop &amp; clear queue
          </Button>
        </span>
      </div>
      <div className="crm-box crm-scroll">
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
            {(q.isLoading || q.isError || !jobs.length) && (
              <tr>
                <td colSpan={9} className="py-6 text-center text-muted-foreground">
                  {q.isLoading
                    ? 'Loading…'
                    : q.isError
                      ? toApiError(q.error).message
                      : only
                        ? 'No mails with this status in the list'
                        : 'Nothing queued — tick SPOCs in Create Campaign (Personalised Template) and press ✨ Generate.'}
                </td>
              </tr>
            )}
            {jobs.map(j => (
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
