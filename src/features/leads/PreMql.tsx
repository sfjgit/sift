// File: PreMql.tsx
// Path: src/features/leads/PreMql.tsx
//
// CASPA "＋ Add Pre MQL" (combined_spoc_dashboard.php pm_lookup / pm_save / pm_delete,
// tbl_premql_manual_leads): a SPOC came back by call, WhatsApp, LinkedIn… without replying
// to a campaign. Look the SPOC up by email (only an existing SPOC can be added), say how and
// when they came back, remarks, and optionally who handles it — "SPOC By" joins the client's
// Assigned Sales if not already there. Same person at the same time = already added.
// The "📞 Added" table lists every entry with edit / delete.

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Pencil, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Segmented } from '@/components/ui/segmented';
import { Field } from '@/components/forms/fields';
import { FormDialog } from '@/components/forms/FormDialog';
import { UserPicker } from '@/components/pickers/pickers';
import { useAction } from '@/hooks/useResource';
import { callPriorityApi } from '@/lib/api/endpoints';
import { fmtDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  PREMQL_SOURCES,
  type PreMqlEntry,
  type PreMqlLookup,
  type PreMqlSource,
} from '@/types/callPriority';

/** a Date → the value a datetime-local input wants (local time) */
const toLocalInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export function PreMqlDialog({ entry, onClose }: { entry?: PreMqlEntry; onClose: () => void }) {
  const [email, setEmail] = useState(entry?.spoc.email ?? '');
  const [found, setFound] = useState<PreMqlLookup[] | null>(null);
  const [looking, setLooking] = useState(false);
  const [lookErr, setLookErr] = useState<string | null>(null);
  const [spocId, setSpocId] = useState<string | null>(entry?.spoc.id ?? null);
  const [source, setSource] = useState<PreMqlSource>(
    (PREMQL_SOURCES as readonly string[]).includes(entry?.source ?? '')
      ? (entry!.source as PreMqlSource)
      : 'Call'
  );
  const [at, setAt] = useState(toLocalInput(entry ? new Date(entry.receivedAt) : new Date()));
  const [remarks, setRemarks] = useState(entry?.remarks ?? '');
  const [spocById, setSpocById] = useState<string | null>(entry?.spocBy?.id ?? null);
  const future = at && +new Date(at) > Date.now() + 10 * 60_000;

  const lookup = async () => {
    const e = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return setLookErr('Type a full email address');
    setLooking(true);
    setLookErr(null);
    try {
      const r = await callPriorityApi.lookup(e);
      setFound(r);
      setSpocId(r.length === 1 ? r[0]!.id : null);
      if (!r.length) setLookErr('No SPOC with this email in your list — add the SPOC first.');
    } catch (err) {
      setLookErr(err instanceof Error ? err.message : 'Lookup failed');
    } finally {
      setLooking(false);
    }
  };

  const save = useAction(
    () => {
      const body = {
        spocId: spocId!,
        source,
        receivedAt: new Date(at).toISOString(),
        remarks: remarks.trim() || null,
        spocById,
      };
      return entry ? callPriorityApi.editManual(entry.id, body) : callPriorityApi.addManual(body);
    },
    {
      success: r =>
        `Pre MQL ${entry ? 'updated' : 'added'}${r.assigned ? ' — SPOC By added to Assigned Sales' : ''}`,
      invalidate: [['leads'], ['leads-manual'], ['clients']],
      onSuccess: onClose,
    }
  );

  return (
    <FormDialog
      open
      onOpenChange={o => !o && onClose()}
      title={entry ? `Edit Pre MQL — ${entry.spoc.name}` : '＋ Add Pre MQL'}
      description="Someone came back by call, WhatsApp, LinkedIn… Record it here and the SPOC counts as a Pre MQL lead."
      submitLabel={entry ? 'Save' : 'Add Pre MQL'}
      busy={save.isPending}
      submitDisabled={!spocId || !at || !!future}
      onSubmit={() => save.mutate(undefined)}
      size="lg"
    >
      {entry ? (
        <Field label="SPOC">
          <div className="text-sm">
            <span className="font-medium">{entry.spoc.name}</span>
            <span className="text-muted-foreground">
              {' '}
              · {entry.spoc.designation ?? '—'} · {entry.client.name}
            </span>
          </div>
        </Field>
      ) : (
        <Field
          label="SPOC email"
          required
          hint="Only a SPOC already in the CRM can be added."
          error={lookErr ?? undefined}
        >
          <div className="flex gap-2">
            <Input
              type="email"
              value={email}
              onChange={e => {
                setEmail(e.target.value);
                setFound(null);
                setSpocId(null);
              }}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void lookup();
                }
              }}
              placeholder="name@company.com"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => void lookup()}
              disabled={looking}
            >
              <Search /> {looking ? 'Looking…' : 'Look up'}
            </Button>
          </div>
          {!!found?.length && (
            <div className="crm-box mt-2">
              <table className="crm-sheet">
                <thead>
                  <tr>
                    <th className="w-8" />
                    <th>SPOC</th>
                    <th>Client</th>
                    <th>SPOC By</th>
                    <th>Assigned sales</th>
                  </tr>
                </thead>
                <tbody>
                  {found.map(s => (
                    <tr
                      key={s.id}
                      className={cn('cursor-pointer', spocId === s.id && 'bg-primary/10')}
                      onClick={() => setSpocId(s.id)}
                    >
                      <td>
                        <input
                          type="radio"
                          checked={spocId === s.id}
                          onChange={() => setSpocId(s.id)}
                          aria-label={`Pick ${s.name}`}
                        />
                      </td>
                      <td>
                        <div className="font-medium">{s.name}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {s.designation ?? '—'}
                          {s.phone ? ` · ${s.phone}` : ''}
                        </div>
                      </td>
                      <td>{s.client.name}</td>
                      <td>{s.spocBy?.name ?? '—'}</td>
                      <td>
                        {s.assignedSales.map(a => a.name).join(', ') || (
                          <span className="text-amber-600">none</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Field>
      )}
      <Field label="How did they come back?" required>
        <Segmented
          value={source}
          onChange={setSource}
          options={PREMQL_SOURCES.map(s => ({ value: s, label: s }))}
        />
      </Field>
      <Field label="Received at" required error={future ? 'Cannot be in the future' : undefined}>
        <Input
          type="datetime-local"
          value={at}
          onChange={e => setAt(e.target.value)}
          className="w-60"
        />
      </Field>
      <Field label="Remarks" hint="What they said / asked for.">
        <Textarea
          value={remarks}
          onChange={e => setRemarks(e.target.value)}
          rows={3}
          maxLength={5000}
        />
      </Field>
      <Field
        label="SPOC By (optional)"
        hint="Added to the client's Assigned Sales if not already there."
      >
        <UserPicker
          purpose="client_assign"
          value={spocById}
          onChange={v => setSpocById(v)}
          placeholder="Who handles this lead…"
          clearable
          {...(entry?.spocBy && { selectedLabel: entry.spocBy.name })}
        />
      </Field>
    </FormDialog>
  );
}

/** CASPA "📞 Added" tab */
export function AddedTable({ canEdit, search }: { canEdit: boolean; search: string }) {
  const q = useQuery({ queryKey: ['leads-manual'], queryFn: callPriorityApi.manual });
  const [edit, setEdit] = useState<PreMqlEntry | null>(null);
  const del = useAction((id: string) => callPriorityApi.deleteManual(id), {
    success: 'Entry removed',
    invalidate: [['leads'], ['leads-manual']],
  });
  const s = search.trim().toLowerCase();
  const rows = (q.data ?? []).filter(
    r =>
      !s ||
      [
        r.spoc.name,
        r.client.name,
        r.spoc.email,
        r.spoc.phone,
        r.remarks,
        r.spocBy?.name,
        r.addedBy?.name,
      ].some(v => v?.toLowerCase().includes(s))
  );
  return (
    <div className="crm-box crm-scroll min-h-0 flex-1">
      <table className="crm-sheet">
        <thead className="sticky top-0 z-10">
          <tr>
            <th>Received</th>
            <th>Source</th>
            <th>SPOC</th>
            <th>Client</th>
            <th>Email / mobile</th>
            <th>Remarks</th>
            <th>SPOC By</th>
            <th>Added by</th>
            {canEdit && <th className="w-20" />}
          </tr>
        </thead>
        <tbody>
          {q.isLoading && (
            <tr>
              <td colSpan={9} className="py-6 text-center text-muted-foreground">
                Loading…
              </td>
            </tr>
          )}
          {!q.isLoading && !rows.length && (
            <tr>
              <td colSpan={9} className="py-6 text-center text-muted-foreground">
                Nothing added by hand yet.
              </td>
            </tr>
          )}
          {rows.map(r => (
            <tr key={r.id}>
              <td className="whitespace-nowrap">{fmtDateTime(r.receivedAt)}</td>
              <td>{r.source}</td>
              <td className="whitespace-nowrap">
                <Link href={`/spocs/${r.spoc.id}`} className="font-medium hover:underline">
                  {r.spoc.name}
                </Link>
                <div className="max-w-48 truncate text-[11px] text-muted-foreground">
                  {r.spoc.designation ?? ''}
                </div>
              </td>
              <td className="max-w-56 truncate" title={r.client.name}>
                <Link href={`/clients/${r.client.id}`} className="hover:underline">
                  {r.client.name}
                </Link>
              </td>
              <td className="text-[13px]">
                {r.spoc.email ?? '—'}
                <div className="text-muted-foreground">{r.spoc.phone ?? ''}</div>
              </td>
              <td className="max-w-80 whitespace-pre-wrap">{r.remarks ?? '—'}</td>
              <td className="whitespace-nowrap">{r.spocBy?.name ?? '—'}</td>
              <td className="whitespace-nowrap">
                {r.addedBy?.name ?? '—'}
                <div className="text-[11px] text-muted-foreground">{fmtDateTime(r.createdAt)}</div>
              </td>
              {canEdit && (
                <td className="whitespace-nowrap">
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    aria-label="Edit"
                    onClick={() => setEdit(r)}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    aria-label="Delete"
                    disabled={del.isPending}
                    onClick={() => {
                      if (confirm(`Remove the Pre MQL entry for ${r.spoc.name}?`)) del.mutate(r.id);
                    }}
                  >
                    <Trash2 />
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {edit && <PreMqlDialog entry={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}
