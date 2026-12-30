// File: IdListFilter.tsx
// Path: src/features/workspace/IdListFilter.tsx
//
// CASPA's "Client / SPOC IDs" filter (view_spoc_csr_dashboard.php L1855, api=id_upload): upload an
// .xlsx or .csv whose first row has a "clientid" and/or "spocid" column; the page and every count
// narrow to those clients (all their SPOCs) and SPOCs. Ids are CASPA's numbers or sift ids.
// Admins and developers (CASPA usertype 35) only. The list is kept a day, like CASPA's.

'use client';

import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileUp, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { spocsApi } from '@/lib/api/endpoints';
import { fmtNumber } from '@/lib/format';

const MAX_IDS = 20_000;
const CLIENT_HEADERS = ['clientid', 'client', 'cid', 'clientids'];
const SPOC_HEADERS = ['spocid', 'spoc', 'sid', 'spocids'];

/** the two id columns of the first sheet; the header is the first non-empty row (as CASPA) */
async function readIds(file: File): Promise<{ clients: string[]; spocs: string[] }> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'xls')
    throw new Error('Old .xls files are not supported — save it as .xlsx or .csv.');
  if (!['xlsx', 'csv', 'txt'].includes(ext)) throw new Error('Upload an .xlsx or .csv file.');
  if (file.size > 10 * 1024 * 1024) throw new Error('The file is larger than 10 MB.');
  const XLSX = await import('xlsx');
  const book = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const sheet = book.Sheets[book.SheetNames[0]!];
  if (!sheet) throw new Error('The file has no readable sheet.');
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', raw: false });
  const start = rows.findIndex(r => r.some(c => String(c ?? '').trim() !== ''));
  if (start < 0) throw new Error('The file is empty.');
  const head = rows[start]!.map(h =>
    String(h ?? '')
      .toLowerCase()
      .replace(/[^a-z]/g, '')
  );
  const ci = head.findIndex(h => CLIENT_HEADERS.includes(h));
  const si = head.findIndex(h => SPOC_HEADERS.includes(h));
  if (ci < 0 && si < 0)
    throw new Error('The first row must be a header with a "clientid" and/or "spocid" column.');
  const col = (i: number) =>
    i < 0
      ? []
      : rows
          .slice(start + 1)
          .map(r => String(r[i] ?? '').trim())
          .filter(Boolean);
  return { clients: col(ci), spocs: col(si) };
}

/**
 * The control: an upload button, or — with a list on — its name, sizes and the way out.
 * `compact` is the one-line chip for the "filters on" row.
 */
export function IdListFilter({
  value,
  onChange,
  compact = false,
}: {
  value: string;
  onChange: (id: string) => void;
  compact?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const info = useQuery({
    queryKey: ['spocs', 'id-list', value],
    queryFn: () => spocsApi.idListInfo(value),
    enabled: !!value,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const upload = async (file: File) => {
    setBusy(true);
    try {
      const { clients, spocs } = await readIds(file);
      if (clients.length + spocs.length > MAX_IDS)
        throw new Error(`At most ${fmtNumber(MAX_IDS)} ids in one list.`);
      const r = await spocsApi.createIdList({ name: file.name, clients, spocs });
      onChange(r.id);
      toast.success(
        `${file.name}: ${fmtNumber(r.clients)} clients, ${fmtNumber(r.spocs)} SPOCs` +
          (r.skipped ? ` · ${fmtNumber(r.skipped)} ids not found` : '')
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not read the file');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const label = info.isError
    ? 'Uploaded list expired — upload it again'
    : info.data
      ? `${info.data.name} · ${fmtNumber(info.data.clients)} clients · ${fmtNumber(info.data.spocs)} SPOCs`
      : 'Uploaded ids…';

  if (compact)
    return value ? (
      <button
        type="button"
        onClick={() => onChange('')}
        className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 font-medium hover:bg-muted/60"
        title="Remove the uploaded id list"
      >
        IDs: {label}
        <X className="size-3 opacity-60" />
      </button>
    ) : null;

  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-bold tracking-wide whitespace-nowrap text-muted-foreground uppercase">
        Client ID / SPOC ID
      </span>
      <input
        ref={fileRef}
        type="file"
        accept=".xlsx,.csv,.txt"
        className="hidden"
        onChange={e => {
          const f = e.target.files?.[0];
          if (f) void upload(f);
        }}
      />
      {value ? (
        <div className="flex items-center gap-2">
          <span
            className={`min-w-0 flex-1 truncate text-sm ${info.isError ? 'text-destructive' : ''}`}
            title={label}
          >
            {label}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            Replace
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onChange('')}>
            <X /> Clear
          </Button>
        </div>
      ) : (
        <Button
          variant="outline"
          className="h-9 justify-start font-normal"
          title="A file whose first row has a clientid and/or spocid column"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
        >
          <FileUp /> {busy ? 'Reading…' : 'Upload Excel / CSV'}
        </Button>
      )}
      <span className="text-[11px] text-muted-foreground">
        CASPA or sift ids, up to {fmtNumber(MAX_IDS)}. A client id brings all its SPOCs. Kept for a
        day.
      </span>
    </div>
  );
}
