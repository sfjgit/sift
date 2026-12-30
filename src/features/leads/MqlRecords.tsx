// File: MqlRecords.tsx
// Path: src/features/leads/MqlRecords.tsx
//
// CASPA b2g_spoc_dashboard.php "＋ Add MQL" (mql_save, tbl_b2g_mql) and combined_spoc_dashboard.php
// "🎯 My MQL" (my_mql): an MQL comes with its PDF (the mail / letter that made it one), the date
// it was received and who works it. Saving moves the SPOC to MQL. The list shows every record the
// user may see, with "Mine" = assigned to me; a PDF uploaded in sift opens here, one migrated from
// CASPA sits in CASPA's private store, so only its name is shown.

'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileText, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/forms/fields';
import { FormDialog } from '@/components/forms/FormDialog';
import { UserPicker } from '@/components/pickers/pickers';
import { useAction } from '@/hooks/useResource';
import { callPriorityApi } from '@/lib/api/endpoints';
import { fmtDate, fmtDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  ClientCell,
  ContactCell,
  PersonChip,
  SpocCell,
  type OpenHistory,
} from '@/features/leads/LeadBits';
import type { MqlRecord, PreMqlLookup } from '@/types/callPriority';

const todayIst = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const spocName = (s: MqlRecord['spoc']) => [s.firstName, s.lastName].filter(Boolean).join(' ');

export function AddMqlDialog({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState('');
  const [found, setFound] = useState<PreMqlLookup[] | null>(null);
  const [looking, setLooking] = useState(false);
  const [lookErr, setLookErr] = useState<string | null>(null);
  const [spocId, setSpocId] = useState<string | null>(null);
  const [receivedOn, setReceivedOn] = useState(todayIst());
  const [assignedToId, setAssignedToId] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const fileErr =
    file && !/\.pdf$/i.test(file.name)
      ? 'Only PDF files'
      : file && file.size > 10 * 1024 * 1024
        ? 'The PDF is over 10 MB'
        : null;
  const future = receivedOn > todayIst();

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
    () =>
      callPriorityApi.addMql({
        spocId: spocId!,
        receivedOn,
        assignedToId: assignedToId!,
        file: file!,
      }),
    {
      success: 'MQL added — the SPOC is now an MQL',
      invalidate: [['leads'], ['leads-mql'], ['clients']],
      onSuccess: onClose,
    }
  );

  return (
    <FormDialog
      open
      onOpenChange={o => !o && onClose()}
      title="＋ Add MQL"
      description="Record an MQL with its PDF. The SPOC moves to MQL and the person you assign sees it under Mine."
      submitLabel="Add MQL"
      busy={save.isPending}
      submitDisabled={!spocId || !receivedOn || future || !assignedToId || !file || !!fileErr}
      onSubmit={() => save.mutate(undefined)}
      size="lg"
    >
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
            placeholder="name@department.gov.in"
          />
          <Button type="button" variant="outline" onClick={() => void lookup()} disabled={looking}>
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
                      </div>
                    </td>
                    <td>{s.client.name}</td>
                    <td>{s.spocBy?.name ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label="Lead received on"
          required
          error={future ? 'Cannot be in the future' : undefined}
        >
          <Input
            type="date"
            value={receivedOn}
            max={todayIst()}
            onChange={e => setReceivedOn(e.target.value)}
          />
        </Field>
        <Field label="Assign to" required>
          <UserPicker
            purpose="client_assign"
            value={assignedToId}
            onChange={v => setAssignedToId(v)}
            placeholder="Who works this MQL…"
          />
        </Field>
      </div>
      <Field label="MQL PDF" required hint="PDF only, up to 10 MB." error={fileErr ?? undefined}>
        <Input
          type="file"
          accept="application/pdf,.pdf"
          onChange={e => setFile(e.target.files?.[0] ?? null)}
        />
      </Field>
    </FormDialog>
  );
}

/** CASPA "🎯 B2G PreMQL" tab (renderMyMqlTab) */
export function MqlTable({ search, onOpen }: { search: string; onOpen: OpenHistory }) {
  const [mine, setMine] = useState(false);
  const q = useQuery({
    queryKey: ['leads-mql', mine],
    queryFn: () => callPriorityApi.mql(mine ? { mine: 'true' } : undefined),
  });
  const [opening, setOpening] = useState<string | null>(null);
  const open = async (r: MqlRecord) => {
    setOpening(r.id);
    try {
      const { url } = await callPriorityApi.mqlFile(r.id);
      window.open(url, '_blank', 'noopener');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not open the PDF');
    } finally {
      setOpening(null);
    }
  };
  const s = search.trim().toLowerCase();
  const rows = (q.data?.rows ?? []).filter(
    r =>
      !s ||
      [
        spocName(r.spoc),
        r.client.name,
        r.spoc.email,
        r.spoc.phone,
        r.fileName,
        r.assignedTo?.name,
        r.addedBy?.name,
      ].some(v => v?.toLowerCase().includes(s))
  );
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-center gap-1">
        {[
          { v: false, label: q.data?.all ? 'Everyone' : 'All I can see' },
          { v: true, label: `🎯 Mine${q.data ? ` (${q.data.mine})` : ''}` },
        ].map(o => (
          <Button
            key={String(o.v)}
            size="xs"
            variant={mine === o.v ? 'default' : 'outline'}
            onClick={() => setMine(o.v)}
          >
            {o.label}
          </Button>
        ))}
        <span className="ml-2 text-[13px] text-muted-foreground">
          {q.data ? `${rows.length} MQL records` : ''}
        </span>
      </div>
      <div className="crm-box crm-scroll min-h-0 flex-1">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th>#</th>
              <th>Lead received</th>
              <th>Client</th>
              <th>SPOC</th>
              <th>Email / Mobile</th>
              <th>Assigned To</th>
              <th>Attachment</th>
              <th>Added by</th>
              <th>Journey</th>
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
                  {mine ? 'No MQL assigned to you.' : 'No MQL records yet.'}
                </td>
              </tr>
            )}
            {rows.map((r, i) => (
              <tr key={r.id} className="align-top">
                <td className="text-muted-foreground tabular">{i + 1}</td>
                <td className="whitespace-nowrap">{fmtDate(r.receivedOn)}</td>
                <td>
                  <ClientCell c={r.client} onOpen={onOpen} />
                </td>
                <td>
                  <SpocCell
                    s={{ id: r.spoc.id, name: spocName(r.spoc), designation: r.spoc.designation }}
                    onOpen={onOpen}
                  />
                </td>
                <td>
                  <ContactCell email={r.spoc.email} phone={r.spoc.phone} />
                </td>
                <td>{r.assignedTo ? <PersonChip name={r.assignedTo.name} /> : 'not set'}</td>
                <td className="max-w-64">
                  {r.file === 'sift' ? (
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={opening === r.id}
                      onClick={() => void open(r)}
                      title={r.fileName ?? ''}
                    >
                      <FileText /> {opening === r.id ? 'Opening…' : 'Open PDF'}
                    </Button>
                  ) : r.file === 'caspa' ? (
                    <div className="truncate text-[12px]" title={r.fileName ?? ''}>
                      <FileText className="mr-1 inline size-3" />
                      {r.fileName ?? 'PDF'}
                      <div className="text-[11px] text-muted-foreground">in CASPA storage</div>
                    </div>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="whitespace-nowrap">
                  {r.addedBy?.name ?? '—'}
                  <div className="text-[11px] text-muted-foreground">
                    {fmtDateTime(r.createdAt)}
                  </div>
                </td>
                <td>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => onOpen({ kind: 'spoc', id: r.spoc.id, name: spocName(r.spoc) })}
                  >
                    Journey ›
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
