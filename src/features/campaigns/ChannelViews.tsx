// File: ChannelViews.tsx
// Path: src/features/campaigns/ChannelViews.tsx
//
// E1 hub — CASPA's channel panes (view_spoc_csr_dashboard.php campPaneBoth / campPaneLi, ?api=chan_list /
// ?api=li_list) over the SPOCs in the dashboard's filters that have an e-mail:
//   ✉️+💬 SPOCs by channel  mailed and messaged on WhatsApp / mail only / WhatsApp only / neither, with each
//                          SPOC's latest comments, call-status changes and tasks
//   🔗 LinkedIn            with / without a LinkedIn profile, and the ones with LinkedIn activity in their comments

'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useDebounce } from 'use-debounce';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { campaignChannelsApi } from '@/lib/api/endpoints';
import { toApiError } from '@/lib/api/client';
import { fmtDate, fmtNumber } from '@/lib/format';
import type { ChannelSpoc } from '@/types/campaignAssign';

const nm = (r: ChannelSpoc) => [r.firstName, r.lastName].filter(Boolean).join(' ');
const words = (s?: string | null) => (s ? s.toLowerCase().replace(/_/g, ' ') : '');

function Tabs<K extends string>({
  tabs,
  counts,
  value,
  onChange,
}: {
  tabs: [K, string][];
  counts?: Record<K, number>;
  value: K;
  onChange: (k: K) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {tabs.map(([k, l]) => (
        <Button
          key={k}
          size="sm"
          variant={value === k ? 'secondary' : 'ghost'}
          onClick={() => onChange(k)}
        >
          {l}
          <span className="ml-1 rounded-full bg-muted px-1.5 text-[10px]">
            {counts ? fmtNumber(counts[k]) : '…'}
          </span>
        </Button>
      ))}
    </div>
  );
}

function Pager({
  page,
  size,
  total,
  onPage,
}: {
  page: number;
  size: number;
  total: number;
  onPage: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <div className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
      {total
        ? `${fmtNumber((page - 1) * size + 1)}–${fmtNumber(Math.min(page * size, total))} of ${fmtNumber(total)}`
        : '0'}
      <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        ← Previous
      </Button>
      <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next →
      </Button>
    </div>
  );
}

const CHANS: ['both' | 'email' | 'wa' | 'none', string][] = [
  ['both', '✉️+💬 Mailed & WhatsApp'],
  ['email', '✉️ Mail only'],
  ['wa', '💬 WhatsApp only'],
  ['none', 'Neither'],
];

export function ChannelPane({ params }: { params: Record<string, unknown> }) {
  const [chan, setChan] = useState<(typeof CHANS)[number][0]>('both');
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const [q2] = useDebounce(text, 300);
  const q = useQuery({
    queryKey: ['spocs', 'channels', params, chan, page, q2],
    queryFn: () => campaignChannelsApi.channels({ ...params, chan, page, q2: q2 || undefined }),
  });
  const d = q.data;
  return (
    <div className="space-y-2 text-xs">
      <p className="text-muted-foreground">
        SPOCs in these filters that have an e-mail, by whether they were mailed and / or messaged on
        WhatsApp.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Tabs
          tabs={CHANS}
          counts={d?.counts}
          value={chan}
          onChange={k => {
            setChan(k);
            setPage(1);
          }}
        />
        <Input
          className="ml-auto h-8 w-64"
          placeholder="Search client, SPOC, email…"
          value={text}
          onChange={e => {
            setText(e.target.value);
            setPage(1);
          }}
        />
      </div>
      <div className="crm-box crm-scroll max-h-[55vh]">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th>SPOC</th>
              <th>Designation</th>
              <th>Client</th>
              <th>Category</th>
              <th>Email</th>
              <th>Mobile</th>
              <th className="text-right">Mails</th>
              <th className="text-right">WhatsApp</th>
              <th>Call status</th>
              <th>Latest comments</th>
              <th>Calls</th>
              <th>Tasks</th>
            </tr>
          </thead>
          <tbody>
            {(q.isLoading || q.isError || !d?.rows.length) && (
              <tr>
                <td colSpan={12} className="py-6 text-center text-muted-foreground">
                  {q.isLoading
                    ? 'Loading…'
                    : q.isError
                      ? toApiError(q.error).message
                      : 'No SPOCs here.'}
                </td>
              </tr>
            )}
            {d?.rows.map(r => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{nm(r)}</td>
                <td>{r.designation}</td>
                <td>{r.client.name}</td>
                <td>{r.client.company?.category?.label}</td>
                <td>{r.email}</td>
                <td className="whitespace-nowrap">{r.phone}</td>
                <td
                  className="text-right"
                  title={r.lastMail ? `last ${fmtDate(r.lastMail)}` : undefined}
                >
                  {r.mails || ''}
                </td>
                <td
                  className="text-right"
                  title={r.lastWa ? `last ${fmtDate(r.lastWa)}` : undefined}
                >
                  {r.waSent || ''}
                </td>
                <td>{words(r.callStatus)}</td>
                <td className="max-w-72">
                  {r.notesList.slice(0, 3).map((n, i) => (
                    <div
                      key={i}
                      className="truncate"
                      title={`${fmtDate(n.createdAt)} — ${n.content}`}
                    >
                      <span className="text-muted-foreground">{fmtDate(n.createdAt)}</span>{' '}
                      {n.content}
                    </div>
                  ))}
                </td>
                <td className="whitespace-nowrap">
                  {r.callEvents.slice(0, 3).map((c, i) => (
                    <div key={i}>
                      <span className="text-muted-foreground">{fmtDate(c.occurredAt)}</span>{' '}
                      {words(c.prevStatus) || 'not set'} → {words(c.status)}
                    </div>
                  ))}
                </td>
                <td>
                  {r.tasks.slice(0, 3).map((t, i) => (
                    <div key={i} className="truncate">
                      {t.title}{' '}
                      <span className="text-muted-foreground">
                        {t.dueAt ? fmtDate(t.dueAt) : ''} {words(t.status)}
                      </span>
                    </div>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {d && <Pager page={page} size={d.pageSize} total={d.counts[chan]} onPage={setPage} />}
    </div>
  );
}

const LIS: ['has' | 'none' | 'activity', string][] = [
  ['has', 'With LinkedIn'],
  ['none', 'No LinkedIn'],
  ['activity', 'LinkedIn activity'],
];

export function LinkedinPane({ params }: { params: Record<string, unknown> }) {
  const [li, setLi] = useState<(typeof LIS)[number][0]>('has');
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const [q2] = useDebounce(text, 300);
  const q = useQuery({
    queryKey: ['spocs', 'linkedin', params, li, page, q2],
    queryFn: () => campaignChannelsApi.linkedin({ ...params, li, page, q2: q2 || undefined }),
  });
  const d = q.data;
  return (
    <div className="space-y-2 text-xs">
      <p className="text-muted-foreground">
        SPOCs in these filters that have an e-mail: with / without a LinkedIn profile, and the ones
        whose comments note LinkedIn activity (&ldquo;Linkedin connection sent&rdquo;).
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Tabs
          tabs={LIS}
          counts={d?.counts}
          value={li}
          onChange={k => {
            setLi(k);
            setPage(1);
          }}
        />
        <Input
          className="ml-auto h-8 w-64"
          placeholder="Search client, SPOC, email…"
          value={text}
          onChange={e => {
            setText(e.target.value);
            setPage(1);
          }}
        />
      </div>
      <div className="crm-box crm-scroll max-h-[55vh]">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th>SPOC</th>
              <th>Designation</th>
              <th>Client</th>
              <th>Category</th>
              <th>Email</th>
              <th>LinkedIn</th>
              <th>Call status</th>
              <th>LinkedIn notes</th>
            </tr>
          </thead>
          <tbody>
            {(q.isLoading || q.isError || !d?.rows.length) && (
              <tr>
                <td colSpan={8} className="py-6 text-center text-muted-foreground">
                  {q.isLoading
                    ? 'Loading…'
                    : q.isError
                      ? toApiError(q.error).message
                      : 'No SPOCs here.'}
                </td>
              </tr>
            )}
            {d?.rows.map(r => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{nm(r)}</td>
                <td>{r.designation}</td>
                <td>{r.client.name}</td>
                <td>{r.client.company?.category?.label}</td>
                <td>{r.email}</td>
                <td className="max-w-56 truncate">
                  {r.linkedinUrl && /^https?:\/\//i.test(r.linkedinUrl) ? (
                    <a
                      className="text-primary underline"
                      href={r.linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {r.linkedinUrl.replace(/^https?:\/\/(www\.)?/i, '')}
                    </a>
                  ) : (
                    r.linkedinUrl
                  )}
                </td>
                <td>{words(r.callStatus)}</td>
                <td className="max-w-80">
                  {r.notesList.map((n, i) => (
                    <div key={i} className="truncate" title={n.content}>
                      <span className="text-muted-foreground">{fmtDate(n.createdAt)}</span>{' '}
                      {n.content}
                    </div>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {d && <Pager page={page} size={d.pageSize} total={d.counts[li]} onPage={setPage} />}
    </div>
  );
}
