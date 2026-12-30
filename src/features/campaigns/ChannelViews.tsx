// File: ChannelViews.tsx
// Path: src/features/campaigns/ChannelViews.tsx
//
// E1 hub — CASPA's channel panes (view_spoc_csr_dashboard.php campPaneBoth / campPaneLi, ?api=chan_list /
// ?api=li_list) over the SPOCs in the dashboard's filters that have an e-mail:
//   ✉️+💬 SPOCs by channel  both done / e-mail only / WhatsApp only / neither yet, with each SPOC's last mail stage,
//                          last WhatsApp, call status, tasks, comments and call history
//   🔗 LinkedIn            has / has no LinkedIn profile, and the ones with LinkedIn activity in their comments
// CASPA's columns and order (30 Dec). A client opens Client & SPOC history, a SPOC its lead journey, a mail or
// WhatsApp number the messages themselves.

'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useDebounce } from 'use-debounce';
import { CONTROL, PickPill } from '@/components/caspa/kit';
import { Button } from '@/components/ui/button';
import { ClientHistoryDialog, SpocJourneyDialog } from '@/features/journey/Journey';
import { campaignChannelsApi } from '@/lib/api/endpoints';
import { toApiError } from '@/lib/api/client';
import { fmtDate, fmtDateTime, fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { ChannelSpoc } from '@/types/campaignAssign';
import { moneyCell } from './MailStatus';
import { MessageLogDialog } from './MessageLog';

const LINK = 'text-left text-blue-700 hover:underline dark:text-blue-400';
const nm = (r: ChannelSpoc) => [r.firstName, r.lastName].filter(Boolean).join(' ');
const words = (s?: string | null) => (s ? s.toLowerCase().replace(/_/g, ' ') : '');
const mailStage = (n: number) => (n < 0 ? '-' : n === 0 ? 'First contact' : `Follow-up ${n}`);

type Open =
  | { kind: 'client'; id: string; name: string }
  | { kind: 'spoc'; id: string; name: string }
  | { kind: 'EMAIL' | 'WHATSAPP'; id: string; name: string };

/** pills with counts, search, "N SPOC(s) · showing", the table and its pager */
function ListPane<K extends string>({
  tabs,
  counts,
  failed,
  value,
  onTab,
  text,
  onText,
  placeholder,
  page,
  size,
  onPage,
  heads,
  state,
  children,
}: {
  tabs: [K, string][];
  counts?: Record<K, number>;
  failed: boolean;
  value: K;
  onTab: (k: K) => void;
  text: string;
  onText: (v: string) => void;
  placeholder: string;
  page: number;
  size: number;
  onPage: (p: number) => void;
  heads: string[];
  /** what to say instead of rows: loading, an error, nothing here */
  state: string | null;
  children: ReactNode;
}) {
  const total = counts?.[value] ?? 0;
  const pages = Math.max(1, Math.ceil(total / size));
  const from = (page - 1) * size;
  return (
    <div className="space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map(([k, l]) => (
          <PickPill
            key={k}
            on={value === k}
            count={{ n: counts?.[k], failed }}
            onClick={() => onTab(k)}
          >
            {l}
          </PickPill>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          className={cn(CONTROL, 'w-80')}
          placeholder={placeholder}
          aria-label="Search"
          value={text}
          onChange={e => onText(e.target.value)}
        />
        {counts && (
          <span>
            {fmtNumber(total)} SPOC(s)
            {total > size &&
              ` · showing ${fmtNumber(from + 1)}-${fmtNumber(Math.min(from + size, total))}`}
          </span>
        )}
      </div>
      <div className="crm-box">
        <div className="crm-scroll" style={{ '--crm-scroll-h': '62vh' } as CSSProperties}>
          <table className="crm-sheet">
            <thead>
              <tr>
                {heads.map(h => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {state ? (
                <tr>
                  <td colSpan={heads.length} className="py-6 text-center text-muted-foreground">
                    {state}
                  </td>
                </tr>
              ) : (
                children
              )}
            </tbody>
          </table>
        </div>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-muted-foreground">
          Page {page} of {fmtNumber(pages)}
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            ‹ Previous
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= pages}
            onClick={() => onPage(page + 1)}
          >
            Next 100 ›
          </Button>
        </div>
      )}
    </div>
  );
}

/** # · Client · CSR Spent Category · Authorised Category · IT Expenses · SPOC · Designation · Email */
function WhoCells({ r, i, onOpen }: { r: ChannelSpoc; i: number; onOpen: (o: Open) => void }) {
  return (
    <>
      <td className="text-muted-foreground">{i}</td>
      <td className="min-w-48">
        <button
          type="button"
          className={cn(LINK, 'font-semibold')}
          title="Client & SPOC history"
          onClick={() => onOpen({ kind: 'client', id: r.client.id, name: r.client.name })}
        >
          {r.client.name}
        </button>
      </td>
      <td>{r.client.company?.category?.label ?? '—'}</td>
      <td className="whitespace-nowrap">{moneyCell(r.client.csr?.authorisedCategory)}</td>
      <td className="whitespace-nowrap">{moneyCell(r.client.csr?.itExpenses)}</td>
      <td className="min-w-36">
        <button
          type="button"
          className={cn(LINK, 'font-semibold')}
          title="Lead journey of this SPOC"
          onClick={() => onOpen({ kind: 'spoc', id: r.id, name: nm(r) })}
        >
          {nm(r) || '-'}
        </button>
      </td>
      <td className="min-w-40">{r.designation || '-'}</td>
      <td>{r.email || '-'}</td>
    </>
  );
}

function OpenDialog({ open, onClose }: { open: Open; onClose: () => void }) {
  if (open.kind === 'client')
    return <ClientHistoryDialog clientId={open.id} name={open.name} onClose={onClose} />;
  if (open.kind === 'spoc')
    return <SpocJourneyDialog spocId={open.id} name={open.name} onClose={onClose} />;
  return (
    <MessageLogDialog
      spocId={open.id}
      spocName={open.name}
      initialTab={open.kind}
      onClose={onClose}
    />
  );
}

const stateOf = (q: { isLoading: boolean; isError: boolean; error: unknown }, n: number) =>
  q.isLoading ? 'Loading…' : q.isError ? toApiError(q.error).message : n ? null : 'No SPOCs here.';

/** the latest three entries of a SPOC; the rest are in its journey */
function Entries({ items, onAll }: { items: { text: string; day: string }[]; onAll: () => void }) {
  if (!items.length) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="max-w-64 min-w-44 space-y-1">
      {items.slice(0, 3).map((x, i) => (
        <div key={i} className="truncate" title={x.text}>
          {x.text}
          {x.day && <span className="text-[11px] text-muted-foreground"> · {x.day}</span>}
        </div>
      ))}
      {items.length > 3 && (
        <button type="button" className={LINK} onClick={onAll}>
          Show all
        </button>
      )}
    </div>
  );
}

const CHANS: ['both' | 'email' | 'wa' | 'none', string][] = [
  ['both', 'Email & WhatsApp both done'],
  ['email', 'Email only'],
  ['wa', 'WhatsApp only'],
  ['none', 'Neither yet'],
];
const CHAN_HEADS = [
  '#',
  'Client',
  'CSR Spent Category',
  'Authorised Category',
  'IT Expenses',
  'SPOC',
  'Designation',
  'Email',
  'Mobile',
  '✉️ Mails',
  'Last mail stage',
  '💬 WhatsApp',
  'Last WhatsApp',
  'Call status',
  'Tasks',
  'Comments',
  'Call history',
];

export function ChannelPane({ params }: { params: Record<string, unknown> }) {
  const [chan, setChan] = useState<(typeof CHANS)[number][0]>('both');
  const [page, setPage] = usePageOf(params);
  const [text, setText] = useState('');
  const [q2] = useDebounce(text, 300);
  const [open, setOpen] = useState<Open | null>(null);
  const q = useQuery({
    queryKey: ['spocs', 'channels', params, chan, page, q2],
    queryFn: () => campaignChannelsApi.channels({ ...params, chan, page, q2: q2 || undefined }),
  });
  const d = q.data;
  const size = d?.pageSize ?? 100;
  return (
    <>
      <ListPane
        tabs={CHANS}
        counts={d?.counts}
        failed={q.isError}
        value={chan}
        onTab={k => (setChan(k), setPage(1))}
        text={text}
        onText={v => (setText(v), setPage(1))}
        placeholder="Search client, SPOC, email, designation…"
        page={page}
        size={size}
        onPage={setPage}
        heads={CHAN_HEADS}
        state={stateOf(q, d?.rows.length ?? 0)}
      >
        {d?.rows.map((r, i) => {
          const log = (kind: 'EMAIL' | 'WHATSAPP', label: string) => (
            <button
              type="button"
              className={cn(LINK, 'font-semibold')}
              title={kind === 'EMAIL' ? 'The mails sent to this SPOC' : 'The WhatsApp history'}
              onClick={() => setOpen({ kind, id: r.id, name: nm(r) })}
            >
              {label}
            </button>
          );
          const all = () => setOpen({ kind: 'spoc', id: r.id, name: nm(r) });
          return (
            <tr key={r.id}>
              <WhoCells r={r} i={(page - 1) * size + i + 1} onOpen={setOpen} />
              <td className="whitespace-nowrap">{r.phone || '-'}</td>
              <td>{r.mails ? log('EMAIL', fmtNumber(r.mails)) : '0'}</td>
              <td className="whitespace-nowrap">
                {r.mailStage >= 0 ? log('EMAIL', mailStage(r.mailStage)) : '-'}
              </td>
              <td>{r.waSent ? log('WHATSAPP', fmtNumber(r.waSent)) : '0'}</td>
              <td className="whitespace-nowrap">
                {r.lastWa ? log('WHATSAPP', fmtDateTime(r.lastWa)) : '-'}
              </td>
              <td className="whitespace-nowrap">{words(r.callStatus) || '-'}</td>
              <td>
                <Entries
                  onAll={all}
                  items={r.tasks.map(t => ({
                    text: `${t.title} (${words(t.status)})`,
                    day: t.dueAt ? fmtDate(t.dueAt) : '',
                  }))}
                />
              </td>
              <td>
                <Entries
                  onAll={all}
                  items={r.notesList.map(n => ({ text: n.content, day: fmtDate(n.createdAt) }))}
                />
              </td>
              <td>
                <Entries
                  onAll={all}
                  items={r.callEvents.map(c => ({
                    text: `${words(c.prevStatus) || 'not set'} → ${words(c.status)}`,
                    day: fmtDate(c.occurredAt),
                  }))}
                />
              </td>
            </tr>
          );
        })}
      </ListPane>
      {open && <OpenDialog open={open} onClose={() => setOpen(null)} />}
    </>
  );
}

const LIS: ['has' | 'none' | 'activity', string][] = [
  ['has', 'Has LinkedIn profile'],
  ['none', 'No LinkedIn profile'],
  ['activity', 'LinkedIn activity (in comments)'],
];
const LI_HEADS = [
  '#',
  'Client',
  'CSR Spent Category',
  'Authorised Category',
  'IT Expenses',
  'SPOC',
  'Designation',
  'Email',
  'LinkedIn profile',
  'LinkedIn notes (comments)',
  'Call status',
];
/** a safe link to the profile, or null when what was typed is not a LinkedIn address */
const profile = (url?: string | null) => {
  const u = (url ?? '').trim();
  if (!/linkedin\./i.test(u)) return null;
  const href = /^https?:\/\//i.test(u) ? u : `https://${u}`;
  try {
    return /(^|\.)linkedin\.[a-z.]+$/i.test(new URL(href).hostname) ? href : null;
  } catch {
    return null;
  }
};

export function LinkedinPane({ params }: { params: Record<string, unknown> }) {
  const [li, setLi] = useState<(typeof LIS)[number][0]>('has');
  const [page, setPage] = usePageOf(params);
  const [text, setText] = useState('');
  const [q2] = useDebounce(text, 300);
  const [open, setOpen] = useState<Open | null>(null);
  const q = useQuery({
    queryKey: ['spocs', 'linkedin', params, li, page, q2],
    queryFn: () => campaignChannelsApi.linkedin({ ...params, li, page, q2: q2 || undefined }),
  });
  const d = q.data;
  const size = d?.pageSize ?? 100;
  return (
    <>
      <ListPane
        tabs={LIS}
        counts={d?.counts}
        failed={q.isError}
        value={li}
        onTab={k => (setLi(k), setPage(1))}
        text={text}
        onText={v => (setText(v), setPage(1))}
        placeholder="Search client, SPOC, email…"
        page={page}
        size={size}
        onPage={setPage}
        heads={LI_HEADS}
        state={stateOf(q, d?.rows.length ?? 0)}
      >
        {d?.rows.map((r, i) => {
          const href = profile(r.linkedinUrl);
          return (
            <tr key={r.id}>
              <WhoCells r={r} i={(page - 1) * size + i + 1} onOpen={setOpen} />
              <td className="whitespace-nowrap">
                {href ? (
                  <a className={LINK} href={href} target="_blank" rel="noopener noreferrer">
                    🔗 Open profile
                  </a>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </td>
              <td>
                <Entries
                  onAll={() => setOpen({ kind: 'spoc', id: r.id, name: nm(r) })}
                  items={r.notesList.map(n => ({ text: n.content, day: fmtDate(n.createdAt) }))}
                />
              </td>
              <td className="whitespace-nowrap">{words(r.callStatus) || '-'}</td>
            </tr>
          );
        })}
      </ListPane>
      {open && <OpenDialog open={open} onClose={() => setOpen(null)} />}
    </>
  );
}

/** the page number, back to 1 when the dashboard's filters change under the list */
function usePageOf(params: object) {
  const [page, setPage] = useState(1);
  const [seen, setSeen] = useState(params);
  if (seen !== params) {
    setSeen(params);
    setPage(1);
  }
  return [page, setPage] as const;
}
