// File: CampaignDetail.tsx
// Path: src/features/campaigns/CampaignDetail.tsx
//
// CASPA 📣 Campaign detail (cpdOverlay, ?api=campaign_detail): the campaign's facts, the message
// of every stage (its template, else a mail as it went out), every link in it, the results
// (whole campaign + per stage) and the SPOCs it went to — salespeople see their own SPOCs.
// Opened from any campaign name (message log, client campaigns, SPOC activity).

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Pill } from '@/components/common/badges';
import { Segmented } from '@/components/ui/segmented';
import { Spinner } from '@/components/common/states';
import { spocsApi } from '@/lib/api/endpoints';
import { fmtDateTime, fmtNumber } from '@/lib/format';
import type { CampaignDetail, CampaignResults } from '@/types/campaignDetail';
import { MailContentButton, MailFrame } from './TemplatePreview';

type Tab = 'overview' | 'message' | 'links' | 'recipients';
const RESULT_COLS: [keyof CampaignResults, string][] = [
  ['rows', 'Messages'],
  ['pending', 'Pending'],
  ['sent', 'Sent'],
  ['delivered', 'Delivered'],
  ['opened', 'Opened'],
  ['clicked', 'Clicked'],
  ['replied', 'Replied'],
  ['bounced', 'Bounced'],
  ['failed', 'Failed'],
  ['unsub', 'Unsubscribed'],
];
const KIND: Record<string, string> = {
  web: 'Web page',
  meeting: 'Meeting',
  email: 'Email',
  phone: 'Phone',
  unsubscribe: 'Unsubscribe',
};
const cap = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="text-sm">{children || '—'}</div>
    </div>
  );
}

function Body({ body }: { body: string }) {
  if (!body.trim())
    return <p className="text-xs text-muted-foreground">No text recorded for this stage.</p>;
  return /<\/?[a-z][\s\S]*>/i.test(body) ? (
    <MailFrame body={body} className="h-80 w-full rounded border bg-white" />
  ) : (
    <pre className="max-h-80 overflow-auto rounded border bg-surface p-3 font-sans text-[13px] whitespace-pre-wrap">
      {body}
    </pre>
  );
}

function Results({ d }: { d: CampaignDetail }) {
  return (
    <div className="crm-box crm-scroll">
      <table className="crm-sheet">
        <thead>
          <tr>
            <th>Stage</th>
            {RESULT_COLS.map(([k, l]) => (
              <th key={k} className="text-right">
                {l}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {d.byStage.map(s => (
            <tr key={s.stage}>
              <td>{s.label}</td>
              {RESULT_COLS.map(([k]) => (
                <td key={k} className="text-right tabular-nums">
                  {s[k] ? fmtNumber(s[k]) : '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <td>All stages</td>
            {RESULT_COLS.map(([k]) => (
              <td key={k} className="text-right tabular-nums">
                {fmtNumber(d.totals[k])}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export function CampaignDetailDialog({
  campaignId,
  onClose,
}: {
  campaignId: string;
  onClose: () => void;
}) {
  const q = useQuery({
    queryKey: ['campaign-detail', campaignId],
    queryFn: () => spocsApi.campaignDetail(campaignId),
  });
  const [tab, setTab] = useState<Tab>('overview');
  const [stage, setStage] = useState(0);
  const [search, setSearch] = useState('');
  const d = q.data;
  const s = search.trim().toLowerCase();
  const recips = (d?.recipients ?? []).filter(
    r =>
      !s ||
      [r.spoc.name, r.client.name, r.email, r.phone, r.spoc.designation].some(v =>
        v?.toLowerCase().includes(s)
      )
  );
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>📣 {d?.name ?? 'Campaign'}</DialogTitle>
          <DialogDescription>
            {d
              ? `${d.meta.channel === 'WHATSAPP' ? 'WhatsApp' : 'Email'} · ${cap(d.meta.status)} · ${fmtNumber(d.meta.spocs)} SPOCs`
              : 'Campaign detail'}
          </DialogDescription>
        </DialogHeader>
        {q.isError ? (
          <p className="text-sm text-destructive">
            {(q.error as Error)?.message || 'Could not load the campaign.'}
          </p>
        ) : !d ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : (
          <>
            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                { value: 'overview', label: 'Overview' },
                { value: 'message', label: `Message (${d.stages.length})` },
                { value: 'links', label: `Links (${d.links.length})` },
                {
                  value: 'recipients',
                  label: `${d.scope === 'mine' ? 'My SPOCs' : 'SPOCs'} (${fmtNumber(d.recipients.length)})`,
                },
              ]}
            />
            <div className="max-h-[66vh] space-y-3 overflow-auto">
              {tab === 'overview' && (
                <>
                  <div className="grid grid-cols-2 gap-3 rounded border p-3 sm:grid-cols-4">
                    <Fact label="Campaign no.">{d.meta.no}</Fact>
                    <Fact label="Channel">
                      {d.meta.channel === 'WHATSAPP' ? 'WhatsApp' : 'Email'}
                    </Fact>
                    <Fact label="Status">{cap(d.meta.status)}</Fact>
                    <Fact label="SPOCs in it">{fmtNumber(d.meta.spocs)}</Fact>
                    <Fact label="Template">{d.meta.template}</Fact>
                    <Fact label="Programme">{d.meta.programme}</Fact>
                    <Fact label="Category / service line">
                      {[d.meta.category, d.meta.serviceLine].filter(Boolean).join(' · ')}
                    </Fact>
                    <Fact label="Created by">
                      {d.meta.createdBy
                        ? `${d.meta.createdBy} · ${fmtDateTime(d.meta.createdAt)}`
                        : fmtDateTime(d.meta.createdAt)}
                    </Fact>
                    <Fact label="Scheduled">
                      {d.meta.scheduledAt && fmtDateTime(d.meta.scheduledAt)}
                    </Fact>
                    <Fact label="First sent">
                      {d.meta.firstSent && fmtDateTime(d.meta.firstSent)}
                    </Fact>
                    <Fact label="Last sent">{d.meta.lastSent && fmtDateTime(d.meta.lastSent)}</Fact>
                    <Fact label="Sent from">
                      {d.meta.senders.length ? (
                        <span title={d.meta.senders.join('\n')}>
                          {d.meta.senders.slice(0, 2).join(', ')}
                          {d.meta.senders.length > 2 ? ` +${d.meta.senders.length - 2}` : ''}
                        </span>
                      ) : null}
                    </Fact>
                  </div>
                  <Results d={d} />
                  {d.totals.clickEvents > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {fmtNumber(d.totals.clickEvents)} link clicks recorded in all.
                    </p>
                  )}
                </>
              )}
              {tab === 'message' &&
                (d.stages.length ? (
                  <>
                    {d.stages.length > 1 && (
                      <Segmented
                        value={String(stage)}
                        onChange={v => setStage(Number(v))}
                        options={d.stages.map((st, i) => ({ value: String(i), label: st.label }))}
                      />
                    )}
                    <p className="text-xs text-muted-foreground">
                      {d.source === 'template'
                        ? 'The template of this campaign.'
                        : 'As it went out to one SPOC (personalised per SPOC).'}
                    </p>
                    {d.stages[stage]?.subject && (
                      <p className="text-sm">
                        <span className="text-muted-foreground">Subject: </span>
                        <b>{d.stages[stage]!.subject}</b>
                      </p>
                    )}
                    <Body body={d.stages[stage]?.body ?? ''} />
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    The message of this campaign was not recorded.
                  </p>
                ))}
              {tab === 'links' && (
                <div className="crm-box crm-scroll">
                  <table className="crm-sheet">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Link</th>
                        <th>Text</th>
                        <th>Kind</th>
                        <th>In</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!d.links.length && (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-muted-foreground">
                            No links in this campaign&apos;s message.
                          </td>
                        </tr>
                      )}
                      {d.links.map((l, i) => (
                        <tr key={l.url}>
                          <td className="text-muted-foreground">{i + 1}</td>
                          <td className="max-w-96 truncate" title={l.url}>
                            {/^(https?:|www\.)/i.test(l.url) ? (
                              <a
                                href={l.url.startsWith('www.') ? `https://${l.url}` : l.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-primary hover:underline"
                              >
                                {l.url}
                              </a>
                            ) : (
                              l.url
                            )}
                          </td>
                          <td>{l.text || '—'}</td>
                          <td>
                            <Pill
                              tone={
                                l.kind === 'unsubscribe'
                                  ? 'warning'
                                  : l.kind === 'meeting'
                                    ? 'success'
                                    : 'info'
                              }
                            >
                              {KIND[l.kind]}
                            </Pill>
                          </td>
                          <td className="text-[12px]">{l.stages.join(', ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="p-2 text-[11px] text-muted-foreground">
                    Clicks per link are not recorded (CASPA keeps no clicked URL); the overview
                    shows the campaign&apos;s clicks.
                  </p>
                </div>
              )}
              {tab === 'recipients' && (
                <>
                  <div className="flex items-center gap-2">
                    <Input
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      placeholder="Search SPOC, client, email…"
                      className="w-64"
                    />
                    <span className="text-[13px] text-muted-foreground">
                      {fmtNumber(recips.length)} messages{d.truncated ? ' · first 3,000' : ''}
                    </span>
                  </div>
                  <div className="crm-box crm-scroll">
                    <table className="crm-sheet">
                      <thead>
                        <tr>
                          <th>SPOC</th>
                          <th>Client</th>
                          <th>To</th>
                          <th>Stage</th>
                          <th>Status</th>
                          <th>Sent</th>
                          <th>Opened</th>
                          <th>Replied</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recips.map(r => (
                          <tr key={r.id}>
                            <td className="whitespace-nowrap">
                              <Link
                                href={`/spocs/${r.spoc.id}`}
                                className="font-medium hover:underline"
                              >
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
                            <td className="text-[13px]">{r.email ?? r.phone ?? '—'}</td>
                            <td className="whitespace-nowrap">
                              {d.byStage.find(b => b.stage === r.stage)?.label ?? r.stage}
                              <MailContentButton campaignId={campaignId} spocId={r.spoc.id} />
                            </td>
                            <td>
                              <Pill
                                tone={
                                  r.repliedAt
                                    ? 'success'
                                    : ['FAILED', 'BOUNCED', 'UNSUBSCRIBED'].includes(r.status)
                                      ? 'danger'
                                      : 'info'
                                }
                              >
                                {r.repliedAt ? 'Replied' : cap(r.status)}
                              </Pill>
                            </td>
                            <td className="whitespace-nowrap text-[12px]">
                              {r.sentAt ? fmtDateTime(r.sentAt) : '—'}
                            </td>
                            <td className="whitespace-nowrap text-[12px]">
                              {r.openedAt ? fmtDateTime(r.openedAt) : '—'}
                            </td>
                            <td className="whitespace-nowrap text-[12px]">
                              {r.repliedAt ? fmtDateTime(r.repliedAt) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** a campaign name that opens its detail (clicks don't reach the row behind it) */
export function CampaignLink({
  id,
  name,
  className,
}: {
  id: string;
  name: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        title={`${name} — open the campaign`}
        onClick={e => {
          e.stopPropagation();
          setOpen(true);
        }}
        className={className ?? 'max-w-full truncate text-left hover:text-primary hover:underline'}
      >
        {name}
      </button>
      {open && (
        <span onClick={e => e.stopPropagation()}>
          <CampaignDetailDialog campaignId={id} onClose={() => setOpen(false)} />
        </span>
      )}
    </>
  );
}
