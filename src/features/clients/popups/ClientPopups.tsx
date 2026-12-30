// File: ClientPopups.tsx
// Path: src/features/clients/popups/ClientPopups.tsx
//
// What a client's counts open on the dashboard, full screen as in CASPA:
//   ClientSpocsDialog      clientModalOverlay: All SPOCs / With email / With mobile / Email & mobile, with a search
//   ClientCampaignsDialog  clientCampOverlay: the campaigns with each stage, then the client's SPOCs; a SPOC's
//                          count narrows the campaigns to that SPOC
//   ClientWhatsappDialog   client_wa: every message sent to the client's SPOCs
// Each list holds exactly what the count beside it counted.

'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { SegSwitch } from '@/components/caspa/kit';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FULLSCREEN_DIALOG,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { CampaignLink } from '@/features/campaigns/CampaignDetail';
import { SpocRows } from '@/features/spocs/SpocRows';
import { spocsApi } from '@/lib/api/endpoints';
import { fmtDateTime, fmtInr, fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { ListParams } from '@/types/api';
import type { ClientCampaignReport, ClientSpocRow } from '@/types/clientReach';

const DASH = <span className="text-muted-foreground">-</span>;
const PAGE = 100;
const plural = (n: number, one: string) => `${fmtNumber(n)} ${one}${n === 1 ? '' : 's'}`;

/** the frame all three share: title, one line under it, and the loading / failed / empty states */
function Frame({
  title,
  meta,
  q,
  empty,
  bar,
  onClose,
  children,
}: {
  title: string;
  meta: ReactNode;
  q: { isLoading: boolean; isError: boolean; refetch: () => unknown };
  /** said instead of the content when there is nothing to list */
  empty?: string | false;
  bar?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className={FULLSCREEN_DIALOG}>
        <DialogHeader className="shrink-0 border-b px-5 py-3 pr-12">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{meta}</DialogDescription>
        </DialogHeader>
        {bar && <div className="flex shrink-0 flex-wrap items-center gap-2 px-5 pt-3">{bar}</div>}
        <div className="min-h-0 flex-1 overflow-auto px-5 py-3">
          {q.isLoading ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
          ) : q.isError ? (
            <p className="py-10 text-center text-sm text-destructive">
              Could not load.{' '}
              <button type="button" className="underline" onClick={() => void q.refetch()}>
                Try again
              </button>
            </p>
          ) : empty ? (
            <p className="py-10 text-center text-sm text-muted-foreground">{empty}</p>
          ) : (
            children
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function LoadMore({ left, onClick }: { left: number; onClick: () => void }) {
  if (left <= 0) return null;
  return (
    <Button size="sm" variant="outline" className="mx-auto my-3 flex" onClick={onClick}>
      Load {fmtNumber(Math.min(PAGE, left))} more
    </Button>
  );
}

export type ClientSpocMode = 'all' | 'email' | 'mobile' | 'both';
const MODES: [ClientSpocMode, string, (r: ClientSpocRow) => boolean][] = [
  ['all', 'All SPOCs', () => true],
  ['email', 'With email', r => r.hasEmail],
  ['mobile', 'With mobile', r => r.hasMobile],
  ['both', 'Email & mobile', r => r.hasEmail && r.hasMobile],
];

export function ClientSpocsDialog({
  client,
  params,
  initial = 'all',
  onClose,
}: {
  client: { id: string; caspaId: number | null; name: string; category: string | null };
  /** the dashboard's filters: the list holds the SPOCs the count counted */
  params: ListParams;
  initial?: ClientSpocMode;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<ClientSpocMode>(initial);
  const [text, setText] = useState('');
  const [shown, setShown] = useState(PAGE);
  const q = useQuery({
    queryKey: ['spocs', 'client-summary-spocs', client.id, params],
    queryFn: () => spocsApi.clientSummarySpocs(client.id, params),
  });
  const all = q.data ?? [];
  const ofMode = all.filter(MODES.find(m => m[0] === mode)![2]);
  const term = text.trim().toLowerCase();
  const rows = !term
    ? ofMode
    : ofMode.filter(r =>
        [r.name, r.designation, r.email, r.phone, r.state, r.pincode].some(v =>
          v?.toLowerCase().includes(term)
        )
      );
  return (
    <Frame
      title={client.name}
      meta={`Client ID: ${client.caspaId ?? '-'} · Category: ${client.category ?? 'N/A'}${q.data ? ` · ${plural(all.length, 'SPOC')}` : ''}`}
      q={q}
      empty={!rows.length && (term ? 'No SPOCs match your search' : 'No SPOCs')}
      onClose={onClose}
      bar={
        <>
          <SegSwitch
            value={mode}
            onChange={m => {
              setMode(m as ClientSpocMode);
              setShown(PAGE);
            }}
            options={MODES.map(([value, label, test]) => [
              value,
              q.data ? `${label} (${fmtNumber(all.filter(test).length)})` : label,
            ])}
          />
          <Input
            value={text}
            onChange={e => {
              setText(e.target.value);
              setShown(PAGE);
            }}
            placeholder="Search SPOCs by name, designation, email, mobile…"
            aria-label="Search SPOCs"
            className="w-80"
          />
          <span className="text-[13px] text-muted-foreground">
            {q.data &&
              (term
                ? `${fmtNumber(rows.length)} of ${plural(ofMode.length, 'SPOC')}`
                : plural(ofMode.length, 'SPOC'))}
          </span>
        </>
      }
    >
      <div className="crm-box overflow-x-auto">
        <SpocRows rows={rows.slice(0, shown)} pincode />
      </div>
      <LoadMore left={rows.length - shown} onClick={() => setShown(n => n + PAGE)} />
    </Frame>
  );
}

const STAGES = ['Main mail', 'FU1', 'FU2', 'FU3', 'FU4', 'FU5'];
const word = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

function CampaignTables({ d }: { d: ClientCampaignReport }) {
  /** a SPOC's count was clicked: only the campaigns that SPOC is in */
  const [only, setOnly] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const one = d.spocs.find(s => s.id === only);
  const camps = one ? d.campaigns.filter(c => one.campaigns.includes(c.id)) : d.campaigns;
  const link = (n: number, id: string) =>
    n ? (
      <button
        type="button"
        title="Show this SPOC's campaigns"
        className="font-medium text-primary hover:underline"
        onClick={e => {
          setOnly(id);
          e.currentTarget.closest('.overflow-auto')?.scrollTo({ top: 0 });
        }}
      >
        {fmtNumber(n)}
      </button>
    ) : (
      0
    );
  return (
    <div className="space-y-3">
      {one && (
        <p className="text-[13px]">
          Showing the campaigns of <b>{one.name}</b> ·{' '}
          <button
            type="button"
            className="text-primary hover:underline"
            onClick={() => setOnly(null)}
          >
            show all campaigns
          </button>
        </p>
      )}
      <div className="crm-box overflow-x-auto">
        <table className="crm-sheet">
          <thead>
            <tr>
              <th>#</th>
              <th>Campaign</th>
              <th className="text-right">SPOCs</th>
              <th>SPOC Names</th>
              <th className="text-right">Mails</th>
              {STAGES.map(s => (
                <th key={s} className="text-right" title="SPOCs this stage went to">
                  {s}
                </th>
              ))}
              <th>Status</th>
              <th>Sender</th>
              <th>First Sent</th>
              <th>Last Sent</th>
            </tr>
          </thead>
          <tbody>
            {!camps.length && (
              <tr>
                <td colSpan={15} className="py-8 text-center text-muted-foreground">
                  No campaigns run on this client yet
                </td>
              </tr>
            )}
            {camps.map((c, i) => (
              <tr key={c.id}>
                <td className="tabular">{i + 1}</td>
                <td className="max-w-72 font-medium">
                  <CampaignLink id={c.id} name={c.name} />
                </td>
                <td className="text-right tabular">{fmtNumber(c.spocs.length)}</td>
                <td className="max-w-72 truncate" title={c.spocs.join(', ')}>
                  {c.spocs.join(', ')}
                </td>
                <td className="text-right tabular">{fmtNumber(c.mails)}</td>
                {c.stages.map((n, k) => (
                  <td
                    key={STAGES[k]}
                    className={cn(
                      'text-right tabular',
                      n ? 'font-medium' : 'text-muted-foreground'
                    )}
                  >
                    {n}
                  </td>
                ))}
                <td className="whitespace-nowrap">
                  {Object.entries(c.statuses)
                    .map(([s, n]) => `${word(s)} ${n}`)
                    .join(' · ')}
                </td>
                <td className="max-w-56 truncate" title={c.senders.join(', ')}>
                  {c.senders.join(', ') || DASH}
                </td>
                <td className="whitespace-nowrap">{c.first ? fmtDateTime(c.first) : DASH}</td>
                <td className="whitespace-nowrap">{c.last ? fmtDateTime(c.last) : DASH}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h4 className="text-sm font-semibold">SPOCs of this client ({fmtNumber(d.spocs.length)})</h4>
      <div className="crm-box overflow-x-auto">
        <table className="crm-sheet">
          <thead>
            <tr>
              <th>#</th>
              <th>SPOC</th>
              <th>Email</th>
              <th>Designation</th>
              <th>CSR Spent Category</th>
              <th>Business Unit</th>
              <th>Service Line</th>
              <th className="text-right">CSR Spent (latest)</th>
              <th className="text-right">Campaigns</th>
              <th className="text-right">Mails</th>
              {STAGES.map(s => (
                <th
                  key={s}
                  className="text-right"
                  title="How many times this stage went to the SPOC · last date"
                >
                  {s}
                </th>
              ))}
              <th>Last Sent</th>
            </tr>
          </thead>
          <tbody>
            {d.spocs.slice(0, shown).map((s, i) => (
              <tr key={s.id} className={cn(s.id === only && 'bg-primary/10')}>
                <td className="tabular">{i + 1}</td>
                <td className="font-medium whitespace-nowrap">
                  <Link href={`/spocs/${s.id}`} className="hover:underline">
                    {s.name}
                  </Link>
                </td>
                <td>{s.email || DASH}</td>
                <td className="max-w-56 truncate" title={s.designation ?? ''}>
                  {s.designation || DASH}
                </td>
                <td className="whitespace-nowrap">{d.client.category ?? DASH}</td>
                <td>{s.bu}</td>
                <td className="whitespace-nowrap">{s.sl}</td>
                <td className="text-right whitespace-nowrap tabular">
                  {d.client.csrSpentRs == null ? DASH : fmtInr(d.client.csrSpentRs)}
                </td>
                <td className="text-right tabular">{link(s.campaigns.length, s.id)}</td>
                <td className="text-right tabular">{link(s.mails, s.id)}</td>
                {s.stages.map((g, k) => (
                  <td key={STAGES[k]} className="text-right whitespace-nowrap tabular">
                    {g.n ? (
                      <>
                        <b>{g.n}</b>
                        {g.last && (
                          <div className="text-[11px] text-muted-foreground">
                            {fmtDateTime(g.last)}
                          </div>
                        )}
                      </>
                    ) : (
                      <span className="text-muted-foreground">0</span>
                    )}
                  </td>
                ))}
                <td className="whitespace-nowrap">{s.last ? fmtDateTime(s.last) : DASH}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <LoadMore left={d.spocs.length - shown} onClick={() => setShown(n => n + PAGE)} />
    </div>
  );
}

export function ClientCampaignsDialog({
  client,
  onClose,
}: {
  client: { id: string; name: string };
  onClose: () => void;
}) {
  const q = useQuery({
    queryKey: ['client-campaign-report', client.id],
    queryFn: () => spocsApi.clientCampaignReport(client.id),
  });
  const d = q.data;
  return (
    <Frame
      title={`📣 Campaigns · ${client.name}`}
      meta={
        d
          ? `${plural(d.campaigns.length, 'campaign')} run on this client · ${plural(d.spocs.length, 'SPOC')}`
          : 'Email campaigns run on this client'
      }
      q={q}
      onClose={onClose}
    >
      {d && <CampaignTables d={d} />}
    </Frame>
  );
}

export function ClientWhatsappDialog({
  client,
  onClose,
}: {
  client: { id: string; name: string };
  onClose: () => void;
}) {
  const q = useQuery({
    queryKey: ['client-whatsapp', client.id],
    queryFn: () => spocsApi.clientWhatsapp(client.id),
  });
  const rows = q.data ?? [];
  return (
    <Frame
      title={`💬 WhatsApp · ${client.name}`}
      meta={
        q.data
          ? `${plural(rows.length, 'WhatsApp message')} sent to this client's SPOCs`
          : "WhatsApp messages sent to this client's SPOCs"
      }
      q={q}
      empty={!rows.length && "No WhatsApp messages sent to this client's SPOCs"}
      onClose={onClose}
    >
      <div className="crm-box overflow-x-auto">
        <table className="crm-sheet">
          <thead>
            <tr>
              <th>#</th>
              <th>Client Category</th>
              <th>Business Unit</th>
              <th>Service Line</th>
              <th>SPOC</th>
              <th>Designation</th>
              <th>Mobile</th>
              <th>Template</th>
              <th>Campaign</th>
              <th>Result</th>
              <th>Sent</th>
              <th>Delivered</th>
              <th>Read</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m, i) => (
              <tr key={m.id}>
                <td className="tabular">{i + 1}</td>
                <td className="whitespace-nowrap">{m.category ?? DASH}</td>
                <td>{m.spoc.bu}</td>
                <td className="whitespace-nowrap">{m.spoc.sl}</td>
                <td className="font-medium whitespace-nowrap">
                  <Link href={`/spocs/${m.spoc.id}`} className="hover:underline">
                    {m.spoc.name}
                  </Link>
                </td>
                <td className="max-w-56 truncate" title={m.spoc.designation ?? ''}>
                  {m.spoc.designation || DASH}
                </td>
                <td className="whitespace-nowrap">{m.phone || DASH}</td>
                <td className="max-w-56 truncate" title={m.template ?? ''}>
                  {m.template || DASH}
                </td>
                <td className="max-w-64">
                  <CampaignLink id={m.campaign.id} name={m.campaign.name} />
                </td>
                <td>{m.status === 'OPENED' ? 'Read' : word(m.status)}</td>
                <td className="whitespace-nowrap">{fmtDateTime(m.sentAt)}</td>
                <td className="whitespace-nowrap">
                  {m.deliveredAt ? fmtDateTime(m.deliveredAt) : DASH}
                </td>
                <td className="whitespace-nowrap">{m.readAt ? fmtDateTime(m.readAt) : DASH}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Frame>
  );
}
