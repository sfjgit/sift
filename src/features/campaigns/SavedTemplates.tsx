// File: SavedTemplates.tsx
// Path: src/features/campaigns/SavedTemplates.tsx
//
// CASPA's Templates tab (view_spoc_csr_dashboard.php ?api=ptpl_store, renderTemplateStore): every personalised
// mail set written for one SPOC (First Contact + follow-ups), kept so nobody writes — and pays for — the same SPOC
// twice. Yours; every one for admins. Under the workspace filters (or none), a saved-between date range, a client
// filter and search. 📄 opens the mails. Tick rows to delete them; templates already used in a campaign are greyed
// out and can't be ticked. In a KaaS set, 🔄 writes only the mail on screen again (your own Claude key). You delete your own; super admins anyone's, and only they get ⬇ Backup (all, as JSON)
// and 🗑 Delete old (copied to a backup table first).

'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download, FileText } from 'lucide-react';
import { CONTROL, PICK_BTN } from '@/components/caspa/kit';
import { Button } from '@/components/ui/button';
import { FULLSCREEN_DIALOG } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { api, toApiError } from '@/lib/api/client';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { STAGE_LABEL, TemplatePreviewDialog, type PreviewStage } from './TemplatePreview';
import { PaneShell } from './PaneShell';

interface SavedRow {
  id: string;
  spocId: string;
  clientId: string;
  category: string;
  spocName: string | null;
  designation: string | null;
  spocBy: string | null;
  clientName: string;
  industry: string | null;
  email: string | null;
  mobile1: string | null;
  mobile2: string | null;
  firstSubject: string | null;
  stageCount: number;
  model: string | null;
  angle: string | null;
  flags: string[];
  auto: boolean;
  costUsd: number;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  assigned: { id: string; name: string } | null;
}
interface SavedData {
  rows: SavedRow[];
  total: number;
  limit: number;
  costUsd: number;
  canSeeAll: boolean;
  isAdmin: boolean;
}
interface SavedOne {
  spocName: string | null;
  clientName: string;
  email: string | null;
  category: string;
  model: string | null;
  angle: string | null;
  flags: string[];
  updatedAt: string;
  canRegenerate: boolean;
  stages: { stage: string; subject: string | null; body: string }[];
}

const PAGE_SIZES = [25, 50, 100] as const;
const SELECT =
  'h-8 rounded-md border bg-card px-1.5 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';
const ist = (s: string) =>
  new Date(s).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
const istDay = (s: string) => new Date(s).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

export function SavedTemplateView({ id, onClose }: { id: string; onClose: () => void }) {
  const q = useQuery({
    queryKey: ['saved-templates', 'one', id],
    queryFn: () => api.get<SavedOne>(`/campaigns/saved-templates/${id}`),
  });
  const d = q.data;
  const qc = useQueryClient();
  // CASPA "Regenerate this mail": only the mail on screen; the others stay as they are
  const again = useMutation({
    mutationFn: (stage: string) =>
      api.post<{ costUsd: number }>(
        `/campaigns/saved-templates/${id}/regenerate`,
        { stage },
        { timeout: 300_000 }
      ),
    onSuccess: (r, stage) => {
      toast.success(
        `${STAGE_LABEL[stage] ?? stage} rewritten and saved ($${r.costUsd.toFixed(3)})`
      );
      void qc.invalidateQueries({ queryKey: ['saved-templates'] });
    },
    onError: e => toast.error(toApiError(e).message),
  });
  const stages: PreviewStage[] = (d?.stages ?? []).map(s => ({
    stage: s.stage,
    label: STAGE_LABEL[s.stage] ?? s.stage,
    subject: s.subject,
    body: s.body,
  }));
  const meta = d
    ? [
        `Saved ${ist(d.updatedAt)}`,
        d.category,
        d.model ?? '',
        d.email ? `To ${d.email}` : '',
        d.flags.length ? `Check before sending: ${d.flags.join(' | ')}` : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : '';
  return (
    <TemplatePreviewDialog
      title={d ? `${d.spocName ?? '—'} · ${d.clientName}` : 'Saved template'}
      meta={meta}
      stages={stages}
      loading={q.isLoading}
      error={q.isError ? (q.error as Error)?.message || 'error' : null}
      onClose={onClose}
      action={
        d?.canRegenerate
          ? st => (
              <Button
                size="sm"
                variant="outline"
                disabled={again.isPending}
                title="Rewrite only this mail with Claude (your own key) - the other mails stay as they are"
                onClick={() => st.stage && again.mutate(st.stage)}
              >
                {again.isPending ? '⏳ Rewriting this mail…' : '🔄 Regenerate this mail'}
              </Button>
            )
          : undefined
      }
    />
  );
}

export function SavedTemplatesDialog({
  params,
  onClose,
  inline = false,
  onUse,
}: {
  /** the workspace's list params (every filter) */
  params: object;
  onClose: () => void;
  /** inside the 📣 Campaigns hub instead of a dialog */
  inline?: boolean;
  /** CASPA "Use selected for assigning": open Create & Assign with these SPOCs (personalised, one category) */
  onUse?: (spocIds: string[], category: string) => void;
}) {
  const qc = useQueryClient();
  const [useFilters, setUseFilters] = useState(true);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [client, setClient] = useState('');
  const [find, setFind] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<number>(25);
  const [view, setView] = useState<string | null>(null);
  const [purgeDay, setPurgeDay] = useState('');
  const [busy, setBusy] = useState(false);

  const q = useQuery({
    queryKey: ['saved-templates', useFilters ? params : 'nofilter'],
    queryFn: () =>
      api.get<SavedData>(
        '/campaigns/saved-templates',
        useFilters ? { ...params } : { nofilter: 1 }
      ),
  });
  const all = useMemo(() => q.data?.rows ?? [], [q.data]);
  const clients = useMemo(
    () =>
      [...new Set(all.map(r => r.clientName).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [all]
  );
  // CASPA tsFiltered: client, saved-between (India days, either order), search
  const rows = useMemo(() => {
    let [f, t] = [from, to];
    if (f && t && f > t) [f, t] = [t, f];
    const n = find.trim().toLowerCase();
    return all.filter(r => {
      if (client && r.clientName !== client) return false;
      const day = istDay(r.updatedAt);
      if (f && day < f) return false;
      if (t && day > t) return false;
      if (!n) return true;
      return [
        r.spocName,
        r.designation,
        r.industry,
        r.clientName,
        r.email,
        r.angle,
        r.firstSubject,
      ].some(x => (x ?? '').toLowerCase().includes(n));
    });
  }, [all, client, from, to, find]);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const cur = Math.min(page, pages);
  const pageRows = rows.slice((cur - 1) * size, cur * size);
  const pickable = pageRows.filter(r => !r.assigned).map(r => r.id);
  const onPage = pickable.filter(id => sel.has(id)).length;
  const spent = q.data?.costUsd ?? 0;

  const toggle = (id: string, on: boolean) =>
    setSel(s => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  const refresh = () => qc.invalidateQueries({ queryKey: ['saved-templates'] });
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };

  const deleteSelected = () =>
    run(async () => {
      if (!sel.size) return void toast.error('Tick the templates you want to delete first.');
      if (
        !confirm(
          `Delete ${fmtNumber(sel.size)} saved template(s)?\n\nThey would have to be written (and paid for) again.`
        )
      )
        return;
      const r = await api.post<{ deleted: number }>('/campaigns/saved-templates/delete', {
        ids: [...sel],
      });
      const kept = sel.size - r.deleted;
      if (r.deleted) toast.success(`${fmtNumber(r.deleted)} deleted`);
      if (kept > 0)
        toast.error(
          `${fmtNumber(kept)} not deleted: you can delete the ones you created; only a super admin can delete other people's.`
        );
      setSel(new Set());
      await refresh();
    });
  const clearMine = () =>
    run(async () => {
      if (
        !confirm(
          'Delete EVERY saved template you wrote?\n\nThey would have to be written (and paid for) again.'
        )
      )
        return;
      const r = await api.post<{ deleted: number }>('/campaigns/saved-templates/clear');
      toast.success(`${fmtNumber(r.deleted)} deleted`);
      setSel(new Set());
      await refresh();
    });
  const backup = () =>
    run(async () => {
      const d = await api.get<unknown>('/campaigns/saved-templates/backup');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' })
      );
      a.download = `saved_templates_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    });
  const purge = () =>
    run(async () => {
      if (!purgeDay)
        return void toast.error('Pick the day: templates last saved before it are deleted.');
      if (
        !confirm(
          `Delete every saved template last saved before ${purgeDay}?\n\nAll of them are first copied to the backup table in sift. Tip: press "Backup" first to also keep a file on your PC.`
        )
      )
        return;
      const r = await api.post<{ deleted: number; backedUp: number; backupRows: number }>(
        '/campaigns/saved-templates/purge',
        { before: purgeDay }
      );
      toast.success(
        `${fmtNumber(r.deleted)} old template(s) deleted · backup table now holds ${fmtNumber(r.backupRows)}`
      );
      setSel(new Set());
      await refresh();
    });

  return (
    <PaneShell
      inline={inline}
      bare
      onClose={onClose}
      className={cn(FULLSCREEN_DIALOG, 'gap-3 overflow-y-auto p-4 *:shrink-0')}
      title={<>🗂 Saved templates</>}
      description={
        <>
          Personalised mails already written for a SPOC are kept and reused instead of being written
          again —{' '}
          {q.data
            ? `${fmtNumber(q.data.total)} SPOC${q.data.total === 1 ? '' : 's'} already paid for${spent ? ` (~$${spent.toFixed(2)} of Claude time banked)` : ''}`
            : 'loading…'}
          . {q.data?.canSeeAll ? 'Everyone’s templates.' : 'Templates you wrote.'} Greyed rows were
          already used in a campaign.
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <input
          value={find}
          onChange={e => (setFind(e.target.value), setPage(1))}
          placeholder="Search SPOC, client or subject…"
          className={cn(CONTROL, 'w-60')}
        />
        <select
          className={cn(CONTROL, 'w-auto max-w-60')}
          value={client}
          onChange={e => (setClient(e.target.value), setPage(1))}
          aria-label="Client"
        >
          <option value="">All clients</option>
          {clients.map(c => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-1.5">
          From
          <input
            type="date"
            className={cn(CONTROL, 'w-36')}
            value={from}
            title="Saved from this day"
            onChange={e => (setFrom(e.target.value), setPage(1))}
          />
        </label>
        <label className="inline-flex items-center gap-1.5">
          To
          <input
            type="date"
            className={cn(CONTROL, 'w-36')}
            value={to}
            title="Saved up to this day"
            onChange={e => (setTo(e.target.value), setPage(1))}
          />
        </label>
        <Button
          size="sm"
          className={PICK_BTN}
          disabled={!from && !to}
          onClick={() => (setFrom(''), setTo(''), setPage(1))}
        >
          ✕ Dates
        </Button>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            className={PICK_BTN}
            disabled={!onUse || !sel.size}
            title="Create & Assign a campaign from the ticked SPOCs, with their saved personalised mails"
            onClick={() => {
              const picked = all.filter(r => sel.has(r.id));
              const cats = [...new Set(picked.map(r => r.category))];
              if (cats.length > 1) {
                toast.error(`Tick templates of one category only (you have ${cats.join(', ')})`);
                return;
              }
              onUse?.([...new Set(picked.map(r => r.spocId))], cats[0] ?? 'CSR');
            }}
          >
            ✓ Use selected for assigning
          </Button>
          <Button
            size="sm"
            className={PICK_BTN}
            onClick={deleteSelected}
            disabled={busy || !sel.size}
          >
            🗑 Delete selected
          </Button>
          <Button size="sm" className={PICK_BTN} onClick={() => (setSel(new Set()), refresh())}>
            ↻ Refresh
          </Button>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
        <span>
          <b className="text-foreground">{fmtNumber(rows.length)}</b> saved template
          {rows.length === 1 ? '' : 's'}
          {rows.length !== all.length ? ` of ${fmtNumber(all.length)}` : ''} · {fmtNumber(sel.size)}{' '}
          selected
          {q.data && q.data.total > all.length
            ? ` · newest ${fmtNumber(all.length)} of ${fmtNumber(q.data.total)} loaded — narrow the dates`
            : ''}
          {spent ? ` · ~$${spent.toFixed(2)} of Claude time banked` : ''} ·{' '}
          {q.data?.canSeeAll ? 'everyone’s templates' : 'templates you wrote'} · greyed rows were
          already used in a campaign
        </span>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={useFilters}
              onChange={e => (setUseFilters(e.target.checked), setSel(new Set()), setPage(1))}
            />
            Follow the dashboard filters
          </label>
          <Button size="sm" variant="outline" onClick={clearMine} disabled={busy}>
            Delete all mine
          </Button>
          {q.data?.isAdmin && (
            <>
              <Button size="sm" variant="outline" onClick={backup} disabled={busy}>
                <Download /> Backup
              </Button>
              <Input
                type="date"
                className="h-8 w-36"
                value={purgeDay}
                onChange={e => setPurgeDay(e.target.value)}
                title="Delete old: templates last saved before this day"
              />
              <Button size="sm" variant="outline" onClick={purge} disabled={busy || !purgeDay}>
                Delete old
              </Button>
            </>
          )}
        </span>
      </div>

      <div className="crm-box crm-scroll max-h-[58vh]">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="w-8">
                <input
                  type="checkbox"
                  title="Select every row on this page"
                  checked={pickable.length > 0 && onPage === pickable.length}
                  ref={el => {
                    if (el) el.indeterminate = onPage > 0 && onPage < pickable.length;
                  }}
                  onChange={e =>
                    setSel(s => {
                      const n = new Set(s);
                      for (const id of pickable) {
                        if (e.target.checked) n.add(id);
                        else n.delete(id);
                      }
                      return n;
                    })
                  }
                />
              </th>
              <th className="w-8">#</th>
              <th>SPOC</th>
              <th>Designation</th>
              <th>SPOC By</th>
              <th>Client</th>
              <th>Industry</th>
              <th>Email</th>
              <th>Mobile 1</th>
              <th>Mobile 2</th>
              <th>First subject</th>
              <th>Category</th>
              <th className="text-right">Stages</th>
              <th>Model</th>
              <th>Flags</th>
              <th>Saved</th>
              <th>By</th>
              <th className="text-right">Cost</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(q.isLoading || q.isError || !rows.length) && (
              <tr>
                <td colSpan={19} className="py-6 text-center text-muted-foreground">
                  {q.isLoading
                    ? 'Loading saved templates…'
                    : q.isError
                      ? `Could not load saved templates: ${(q.error as Error)?.message ?? ''}`
                      : 'No saved templates — personalised mails written for a SPOC appear here.'}
                </td>
              </tr>
            )}
            {pageRows.map((r, i) => (
              <tr
                key={r.id}
                className={r.assigned ? 'bg-muted/60 opacity-50' : undefined}
                title={
                  r.assigned
                    ? `Already assigned in campaign ${r.assigned.name} — cannot be used again`
                    : undefined
                }
              >
                <td>
                  <input
                    type="checkbox"
                    disabled={!!r.assigned}
                    checked={sel.has(r.id)}
                    onChange={e => toggle(r.id, e.target.checked)}
                  />
                </td>
                <td className="text-muted-foreground">{(cur - 1) * size + i + 1}</td>
                <td className="whitespace-nowrap">
                  {r.spocName ?? '—'}
                  {r.assigned && (
                    <span className="ml-1 text-[11px] text-muted-foreground">(assigned)</span>
                  )}
                </td>
                <td className="max-w-48 truncate" title={r.designation ?? ''}>
                  {r.designation ?? '—'}
                </td>
                <td className="whitespace-nowrap">{r.spocBy ?? '—'}</td>
                <td className="max-w-56 truncate" title={r.clientName}>
                  {r.clientName}
                </td>
                <td className="max-w-40 truncate">{r.industry ?? '—'}</td>
                <td>{r.email ?? '—'}</td>
                <td className="whitespace-nowrap">{r.mobile1 ?? '—'}</td>
                <td className="whitespace-nowrap">{r.mobile2 ?? '—'}</td>
                <td
                  className="max-w-72 truncate"
                  title={r.angle ? `Angle: ${r.angle}` : (r.firstSubject ?? '')}
                >
                  {r.firstSubject ?? '—'}
                </td>
                <td>
                  {r.category}
                  {r.auto && (
                    <span
                      className="ml-1 text-[11px] text-muted-foreground"
                      title="Written by Auto-Campaign"
                    >
                      ⚡
                    </span>
                  )}
                </td>
                <td className="text-right tabular">{r.stageCount}</td>
                <td className="whitespace-nowrap">{r.model ?? '—'}</td>
                <td>
                  {r.flags.length ? (
                    <span className="text-amber-600" title={r.flags.join('\n')}>
                      ⚠ {r.flags.length}
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="whitespace-nowrap">{ist(r.updatedAt)}</td>
                <td className="whitespace-nowrap">{r.createdBy ?? '—'}</td>
                <td className="text-right tabular">
                  {r.costUsd ? `$${r.costUsd.toFixed(3)}` : '—'}
                </td>
                <td>
                  <button
                    type="button"
                    onClick={() => setView(r.id)}
                    title="View the saved mails"
                    className="inline-flex text-muted-foreground hover:text-primary"
                  >
                    <FileText className="size-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <select
          className={SELECT}
          value={size}
          onChange={e => (setSize(Number(e.target.value)), setPage(1))}
          aria-label="Rows per page"
        >
          {PAGE_SIZES.map(n => (
            <option key={n} value={n}>
              {n} / page
            </option>
          ))}
        </select>
        <Button size="sm" variant="outline" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>
          ‹ Prev
        </Button>
        <span>
          Page {cur} of {pages}
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={cur >= pages}
          onClick={() => setPage(cur + 1)}
        >
          Next ›
        </Button>
      </div>

      {view && <SavedTemplateView id={view} onClose={() => setView(null)} />}
    </PaneShell>
  );
}
