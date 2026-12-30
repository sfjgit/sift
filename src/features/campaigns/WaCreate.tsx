// File: WaCreate.tsx
// Path: src/features/campaigns/WaCreate.tsx
//
// G2 — CASPA's WA Create Campaign (view_spoc_csr_dashboard.php #wxCampPaneCreate, cc* in the WX closure):
//   ⚙ Campaign settings  Contact Stage (with counts) · Campaign Category · Campaign Date (2+ days ahead) · Time ·
//                        the approved WhatsApp message (👁 phone preview, "sent N× so far") · 📅 Schedule · ▶ Send Now
//   action row           skip SPOCs who already got this message · auto-pick 25 / 50 / 100 / All shown / Clear · selected
//   🔁 Repeat daily      a daily plan instead of one campaign, and "My daily plans" (WaDailyPlans.tsx)
//   🔍 More filters      search, client, category, industry, state, designation (inside the list already loaded)
//   ℹ approval info      You create it → Level 1 → Level 2 → sent automatically at the date & time
// 📅 Schedule = POST /wa-campaigns (held until both levels approve). ▶ Send Now = POST /whatsapp/send: queued for n8n
// at once, no approval (CASPA's direct send). sift itself never sends.
// Not here: CASPA's Occasion Type filter — sift SPOCs carry no occasion.

'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CONTROL, Field, GO_BTN, PICK_BTN } from '@/components/caspa/kit';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useConfirm } from '@/components/common/ConfirmProvider';
import { api, toApiError } from '@/lib/api/client';
import { waCampaignsApi, whatsappApi } from '@/lib/api/endpoints';
import { fmtDate, fmtDateTime, fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { WaMessage } from '@/types/whatsapp';
import { categoryRank, desigRank } from './CreateAssign';
import { desigLine, desigScore } from './desigPriority';
import { MessageLogDialog } from './MessageLog';
import {
  PLAN_MAX_PER_DAY,
  REPEAT_START,
  WaMyPlans,
  WaRepeatFields,
  type RepeatState,
} from './WaDailyPlans';
import { useWaRulesMine } from './WaRules';
import {
  cleanParams,
  SpocTable,
  WaPager,
  WA_STAGE_INFO,
  WA_STAGES,
  type WaSpocRow,
  type WaStage,
} from './WhatsAppHub';

interface Counts {
  stages: Record<WaStage, number>;
  coverage: { spocs: number };
}
interface WaList {
  truncated: boolean;
  cap: number;
  rows: WaSpocRow[];
}
type More = { q: string; inst: string; cat: string; type: string; state: string; des: string };
const NO_MORE: More = { q: '', inst: '', cat: '', type: '', state: '', des: '' };
const MORE_FIELDS: [keyof More, string, string, (r: WaSpocRow) => string][] = [
  ['inst', 'Client', 'All clients', r => r.institute],
  ['cat', 'Category', 'All categories', r => r.category],
  ['type', 'Industry / Type', 'All types', r => r.instType],
  ['state', 'State', 'All states', r => r.instState],
  ['des', 'Designation', 'All designations', r => r.designation],
];

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** CASPA ccDefaultWhen: 2 days ahead, the next quarter hour, inside 10:00–18:00 (every day of the week allowed) */
function defaultWhen() {
  const d = new Date(Date.now() + 2 * 86_400_000 + 15 * 60_000);
  d.setSeconds(0, 0);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15);
  if (d.getHours() >= 18) {
    d.setDate(d.getDate() + 1);
    d.setHours(10, 0);
  } else if (d.getHours() < 10) d.setHours(10, 0);
  return {
    date: ymd(d),
    time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
  };
}

/** CASPA ccPick: biggest clients first (Giga → Pico, then most SPOCs), highest designation first, ONE SPOC per
 *  client per round, one per mobile, never a mobile shared by 3+ SPOCs (an office line). "all" = every row, one per mobile. */
function autoPick(allRows: WaSpocRow[], shared: Map<string, number>, n: number | 'all') {
  // SL13 — CASPA wa_outreach: KaaS / TaaS / OEM SPOCs only on a personal mobile (the server refuses the rest)
  const rows = allRows.filter(r => r.personal !== false);
  const office = allRows.length - rows.length;
  const officeTxt = office ? ` · ${fmtNumber(office)} left out: not a personal mobile` : '';
  const seen = new Set<string>();
  const ids: string[] = [];
  if (n === 'all') {
    for (const r of rows) {
      if (!r.mobile || seen.has(r.mobile)) continue;
      seen.add(r.mobile);
      ids.push(r.id);
    }
    const left = rows.length - ids.length;
    return {
      ids,
      note:
        (left ? `${fmtNumber(left)} left out: the same mobile as another listed SPOC` : '') +
        (left ? officeTxt : officeTxt.slice(3)),
    };
  }
  const clients = new Map<
    string,
    { name: string; cat: string; rank: number; spocs: { id: string; mob: string; d: number }[] }
  >();
  for (const r of rows) {
    if (!r.mobile || (shared.get(r.mobile) ?? 0) >= 3) continue;
    const k = r.clientId || `#${r.id}`;
    if (!clients.has(k))
      clients.set(k, {
        name: r.institute,
        cat: r.category,
        rank: categoryRank(r.category),
        spocs: [],
      });
    clients.get(k)!.spocs.push({
      id: r.id,
      mob: r.mobile,
      d: desigScore(desigLine(r.sl), r.designation), // SL12: by the SPOC's own service line
    });
  }
  const list = [...clients.values()].sort(
    (a, b) => a.rank - b.rank || b.spocs.length - a.spocs.length || a.name.localeCompare(b.name)
  );
  list.forEach(c => c.spocs.sort((a, b) => b.d - a.d));
  const cats: Record<string, number> = {};
  for (let round = 0; ids.length < n; round++) {
    let any = false;
    for (const c of list) {
      if (ids.length >= n) break;
      const s = c.spocs[round];
      if (!s) continue;
      any = true;
      if (seen.has(s.mob)) continue;
      seen.add(s.mob);
      ids.push(s.id);
      const k = c.cat || 'No category';
      cats[k] = (cats[k] ?? 0) + 1;
    }
    if (!any) break;
  }
  const catTxt = Object.entries(cats)
    .slice(0, 5)
    .map(([k, v]) => `${k} ×${v}`)
    .join(', ');
  return {
    ids,
    note:
      `Auto-picked ${ids.length}: biggest clients first, highest designation first, one per client per round` +
      (catTxt ? ` (${catTxt})` : '') +
      (ids.length < n ? ` - only ${ids.length} available` : '') +
      officeTxt,
  };
}

/** {{1}} name · {{2}} designation · {{3}} organisation */
const fill = (body: string) =>
  body
    .replace(/\{\{\s*1\s*\}\}/g, '[Name]')
    .replace(/\{\{\s*2\s*\}\}/g, '[Designation]')
    .replace(/\{\{\s*3\s*\}\}/g, '[Organisation]');

/** CASPA waPhone: the message as it arrives on the phone */
export function WaPhone({ m }: { m: WaMessage }) {
  const buttons = Array.isArray(m.template?.buttons)
    ? (m.template!.buttons as { text?: string; title?: string }[])
    : [];
  return (
    <div className="rounded-xl bg-[#e5ddd5] p-3">
      <div className="max-w-[300px] rounded-lg rounded-tl-none bg-white p-2 text-sm shadow">
        {m.imageUrl && m.template?.headerType === 'image' && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={m.imageUrl}
            alt=""
            className="mb-2 w-full rounded object-contain"
            // some header images imported from the WhatsApp app no longer exist there: hide instead of a broken frame
            onError={e => (e.currentTarget.style.display = 'none')}
          />
        )}
        <div className="wrap-anywhere whitespace-pre-wrap">{fill(m.template?.body ?? '')}</div>
        {m.template?.footer && (
          <p className="mt-1 text-xs text-muted-foreground">{m.template.footer}</p>
        )}
      </div>
      {buttons.map((b, i) => (
        <div
          key={i}
          className="mt-1 max-w-[300px] rounded-lg bg-white py-1.5 text-center text-sm text-sky-700 shadow"
        >
          {b.text ?? b.title ?? 'Button'}
        </div>
      ))}
    </div>
  );
}

export function WaPhonePreview({ m, onClose }: { m: WaMessage; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{m.name}</DialogTitle>
          <DialogDescription>
            {[m.serviceLine, m.category].filter(Boolean).join(' / ')} · as it arrives on WhatsApp
          </DialogDescription>
        </DialogHeader>
        <WaPhone m={m} />
        {/(^|\s)\?(?=\s|$)/.test(m.template?.body ?? '') && (
          <p className="text-center text-xs text-amber-700 dark:text-amber-400">
            A “?” standing alone was an emoji: it was already lost in the copy we got from CASPA.
          </p>
        )}
        <p className="text-center text-xs text-muted-foreground">
          [Name] is filled in for each person; the right wording for each person&apos;s role is
          picked automatically.
        </p>
      </DialogContent>
    </Dialog>
  );
}

export function WaCreatePane({
  params,
  initialStage = 'fresh',
  own = false,
  initialMsgId,
  initialClient,
  onHistory,
}: {
  params: Record<string, unknown>;
  initialStage?: WaStage | 'all';
  own?: boolean;
  /** G3 "✓ Use for campaign" */
  initialMsgId?: string | undefined;
  /** CASPA coverage list: a client clicked → its SPOCs here (More filters › Client) */
  initialClient?: string | undefined;
  /** 📜 My WhatsApp campaigns */
  onHistory?: () => void;
}) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [stage, setStage] = useState<WaStage | 'all'>(initialStage);
  const [cat, setCat] = useState('');
  const [when, setWhen] = useState(defaultWhen);
  // start with the message picked in WA Templates: set later by the effect below, the reset effect would clear it
  const [msgId, setMsgId] = useState(initialMsgId ?? '');
  const [skipGot, setSkipGot] = useState(true);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [order, setOrder] = useState<string[]>([]); // auto-picked SPOCs go to the top, in pick order
  const [pickNote, setPickNote] = useState('');
  const [more, setMore] = useState<More>(NO_MORE);
  const [moreOpen, setMoreOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [infoOpen, setInfoOpen] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [preview, setPreview] = useState(false);
  const [hist, setHist] = useState<{ id: string; name: string } | null>(null);
  // 🔁 a daily plan instead of one campaign
  const [repeatOn, setRepeat] = useState(false);
  const [rep, setRep] = useState<RepeatState>(REPEAT_START);
  useEffect(() => setStage(initialStage), [initialStage]);
  useEffect(() => {
    if (!initialMsgId) return;
    setCat('');
    setMsgId(initialMsgId);
  }, [initialMsgId]);
  useEffect(() => {
    if (!initialClient) return;
    setMore({ ...NO_MORE, inst: initialClient });
    setMoreOpen(true);
  }, [initialClient]);

  const base = useMemo(() => ({ ...cleanParams(params), ...(own && { own: '1' }) }), [params, own]);
  const [seenBase, setSeenBase] = useState(base);
  if (seenBase !== base) {
    setSeenBase(base); // another scope or filter: back to its first page
    setPage(1);
  }
  const counts = useQuery({
    queryKey: ['wa-camp', 'counts', base],
    queryFn: () => api.get<Counts>('/spocs/wa-camp/counts', base),
  });
  const msgs = useQuery({ queryKey: ['whatsapp', 'messages'], queryFn: whatsappApi.messages });
  const usage = useQuery({ queryKey: ['wa-campaigns', 'usage'], queryFn: waCampaignsApi.usage });
  const info = useQuery({ queryKey: ['wa-campaigns', 'info'], queryFn: waCampaignsApi.info });
  const rules = useWaRulesMine().data; // G12: messages not offered, 📅 / ▶ switched off
  const offered = useMemo(
    () => (msgs.data ?? []).filter(m => !rules?.hideMsgs.includes(m.id)),
    [msgs.data, rules]
  );
  const cats = useMemo(
    () => [...new Set(offered.map(m => (m.category ?? '').trim()).filter(Boolean))].sort(),
    [offered]
  );
  const shownMsgs = useMemo(
    () => offered.filter(m => !cat || (m.category ?? '').trim() === cat),
    [offered, cat]
  );
  useEffect(() => {
    if (!msgs.data) return; // still loading: keep a message picked in WA Templates
    if (!shownMsgs.some(m => m.id === msgId))
      setMsgId(shownMsgs.length === 1 ? shownMsgs[0]!.id : '');
  }, [msgs.data, shownMsgs, msgId]);
  const msg = (msgs.data ?? []).find(m => m.id === msgId) ?? null;
  const skipMsg = skipGot && msg ? msg.id : undefined;

  const listQuery = { ...base, which: 'spocs', stage, ...(skipMsg && { skipMsg }) };
  const lp = { ...listQuery, page };
  const list = useQuery({
    queryKey: ['wa-camp', 'list', lp],
    queryFn: () => api.get<WaList>('/spocs/wa-camp/list', lp),
  });
  const all = useMemo(() => list.data?.rows ?? [], [list.data]);
  // ticks survive a reload when the SPOC is still listed
  useEffect(() => {
    const ids = new Set(all.map(r => r.id));
    setSel(s => {
      const keep = [...s].filter(id => ids.has(id));
      return keep.length === s.size ? s : new Set(keep);
    });
  }, [all]);
  const shared = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of all) m.set(r.mobile, (m.get(r.mobile) ?? 0) + 1);
    return m;
  }, [all]);
  const options = useMemo(
    () =>
      Object.fromEntries(
        MORE_FIELDS.map(([k, , , get]) => {
          const vals = [...new Set(all.map(r => get(r).trim()).filter(Boolean))];
          vals.sort(
            k === 'cat'
              ? (a, b) => categoryRank(a) - categoryRank(b) || a.localeCompare(b)
              : k === 'des'
                ? (a, b) => desigRank(b) - desigRank(a) || a.localeCompare(b)
                : (a, b) => a.localeCompare(b)
          );
          return [k, vals];
        })
      ) as Record<keyof More, string[]>,
    [all]
  );
  const rows = useMemo(() => {
    const q = more.q.toLowerCase();
    const shown = all.filter(
      r =>
        MORE_FIELDS.every(([k, , , get]) => !more[k] || get(r).trim() === more[k]) &&
        (!q ||
          [r.name, r.institute, r.mobile, r.designation, r.district].some(v =>
            (v ?? '').toLowerCase().includes(q)
          ))
    );
    if (!order.length) return shown;
    const pos = new Map(order.map((id, i) => [id, i]));
    return [...shown].sort((a, b) => (pos.get(a.id) ?? 1e9) - (pos.get(b.id) ?? 1e9));
  }, [all, more, order]);
  const moreCount = (Object.keys(NO_MORE) as (keyof More)[]).filter(k => more[k]).length;

  const resetPick = () => (setOrder([]), setPickNote(''));
  const pick = (n: number | 'all' | 0) => {
    if (n === 0) return (setSel(new Set()), resetPick());
    const r = autoPick(rows, shared, n);
    setSel(new Set(r.ids));
    setOrder(r.ids);
    setPickNote(r.ids.length ? `${r.note}${r.note ? ' · ' : ''}shown at the top` : r.note);
  };
  const stageLabel = (k: WaStage | 'all') => (k === 'all' ? 'Everyone' : WA_STAGE_INFO[k].label);
  const stageN = (k: WaStage | 'all') =>
    !counts.data
      ? ''
      : ` (${fmtNumber(k === 'all' ? counts.data.coverage.spocs : counts.data.stages[k])})`;
  const at = `${when.date} ${when.time}`;
  const minDate = ymd(new Date(Date.now() + 2 * 86_400_000));
  const u = msg ? usage.data?.[msg.id] : undefined;
  const chainTxt = info.data
    ? info.data.l1
      ? `Level 1: ${info.data.l1.name} → Level 2: ${info.data.l2?.name ?? '—'}`
      : (info.data.l2?.name ?? '—')
    : '…';

  const repeat = repeatOn && !rules?.off.includes('create');

  const check = () => {
    if (!msg) return 'Choose the WhatsApp message first (Campaign settings › WhatsApp Message).';
    if (!sel.size)
      return 'Select at least one SPOC: tick the rows, or use 25 / 50 / 100 / All shown.';
    return null;
  };
  const after = () => {
    setSel(new Set());
    resetPick();
    void qc.invalidateQueries({ queryKey: ['wa-camp'] });
    void qc.invalidateQueries({ queryKey: ['wa-campaigns'] });
    void qc.invalidateQueries({ queryKey: ['whatsapp'] });
  };

  async function savePlan() {
    const say = (text: string) => setStatus({ ok: false, text });
    if (!msg)
      return say('Choose the WhatsApp message first (Campaign settings › WhatsApp Message).');
    const perDay = Number(rep.perDay);
    if (!Number.isInteger(perDay) || perDay < 1 || perDay > PLAN_MAX_PER_DAY)
      return say(`Per day: a number from 1 to ${fmtNumber(PLAN_MAX_PER_DAY)}.`);
    if (!when.date || !when.time)
      return say('Pick the From date (Campaign Date) and the send time.');
    if (when.date < minDate)
      return say('Start at least 2 days ahead - the approvers need the time.');
    if (rep.to && rep.to < when.date) return say('The To date must be on or after the From date.');
    if (!rep.all && !sel.size)
      return say('Select at least one SPOC: tick the rows, or tick “All contacts of the filters”.');
    // in the order on screen; ticked ones hidden by More filters come last
    const onScreen = rows.filter(r => sel.has(r.id)).map(r => r.id);
    const ticked = [...new Set([...onScreen, ...sel])];
    const body = {
      ...(rep.all
        ? { all: true, more: Object.fromEntries(Object.entries(more).filter(([, v]) => v)) }
        : { spocIds: ticked }),
      programmeId: msg.id,
      perDay,
      from: when.date,
      to: rep.to || null,
      time: when.time,
      skipGot,
      stopWhenDone: rep.stop,
    };
    const per = (l: { name: string; n: number }[]) =>
      l.map(x => `${x.name}: ${fmtNumber(x.n)}`).join(' · ');
    const why = (l: { text: string; n: number }[]) =>
      l.length ? ` Left out: ${l.map(x => `${fmtNumber(x.n)} × ${x.text}`).join('; ')}.` : '';
    setBusy(true);
    setStatus({ ok: true, text: 'Counting the contacts…' });
    try {
      const n = await waCampaignsApi.createPlan(listQuery, { ...body, dry: true });
      setStatus(null);
      const ok = await confirm({
        title: `🔁 Daily plan: “${msg.name}” to ${fmtNumber(n.contacts)} contact${n.contacts === 1 ? '' : 's'}?`,
        description:
          `Up to ${fmtNumber(perDay)} a day in EACH list (${per(n.lists)}), from ${fmtDate(when.date)}` +
          `${rep.to ? ` to ${fmtDate(rep.to)}` : ''} at ${when.time}${rep.stop ? ', and it ends when the contacts finish' : ''}.` +
          `${why(n.leftOut)} Every day's batch is made 2 days ahead and goes for approval before it is sent.`,
        confirmLabel: '🔁 Save daily plan',
      });
      if (!ok) return;
      setStatus({ ok: true, text: 'Saving the plan…' });
      const d = await waCampaignsApi.createPlan(listQuery, body);
      setStatus({
        ok: true,
        text:
          `✓ Daily plan saved: ${fmtNumber(d.contacts)} contacts in ${d.lists.length} list${d.lists.length === 1 ? '' : 's'} (${per(d.lists)}). ` +
          (d.made
            ? `The first batch is made for ${fmtDate(d.firstBatchFor)} and waits in WhatsApp Approvals with a 🔁 Daily plan badge.`
            : `The first batch, for ${fmtDate(d.firstBatchFor)}, is made 2 days before.`),
      });
      setRepeat(false);
      after();
    } catch (e) {
      say(`The plan was not saved: ${toApiError(e).message}`);
    } finally {
      setBusy(false);
    }
  }

  async function schedule() {
    const err = check();
    if (err) return setStatus({ ok: false, text: err });
    const max = info.data?.max ?? 5000;
    if (sel.size > max)
      return setStatus({
        ok: false,
        text: `Up to ${fmtNumber(max)} SPOCs in one campaign - ${fmtNumber(sel.size)} are selected.`,
      });
    if (!when.date || !when.time)
      return setStatus({ ok: false, text: 'Pick the campaign date and time.' });
    if (new Date(`${when.date}T${when.time}`) < new Date(Date.now() + 2 * 86_400_000))
      return setStatus({
        ok: false,
        text: 'Schedule at least 2 days ahead - the approvers need the time.',
      });
    const ok = await confirm({
      title: `Schedule “${msg!.name}” to ${fmtNumber(sel.size)} SPOC${sel.size === 1 ? '' : 's'} on ${at}?`,
      description: `It goes for approval first (${chainTxt}) and is sent only after that.`,
      confirmLabel: '📅 Schedule',
    });
    if (!ok) return;
    setBusy(true);
    setStatus({ ok: true, text: 'Saving the campaign…' });
    try {
      const d = await waCampaignsApi.create({
        spocIds: [...sel],
        programmeId: msg!.id,
        scheduledAt: at,
      });
      const left = sel.size - d.count;
      setStatus({
        ok: true,
        text:
          `✓ Campaign ${d.campaignNo ?? ''} created: ${fmtNumber(d.count)} SPOC${d.count === 1 ? '' : 's'}, “${d.message}”, scheduled ${fmtDateTime(d.scheduledAt)}. ` +
          (d.final
            ? 'Approved already (you are the approver) - it goes out at that time.'
            : `Waiting for approval: ${d.l1 ? `Level 1 ${d.l1.name} (${d.l1.status}) → ` : ''}Level 2 ${d.l2?.name ?? '—'} (${d.l2?.status ?? '—'}).`) +
          (left > 0
            ? ` ${fmtNumber(left)} left out: ${[...new Set(d.skipped.map(s => s.text))].join('; ')}.`
            : ''),
      });
      after();
    } catch (e) {
      setStatus({ ok: false, text: `The campaign was not created: ${toApiError(e).message}` });
    } finally {
      setBusy(false);
    }
  }

  async function sendNow() {
    const err = check();
    if (err) return setStatus({ ok: false, text: err });
    const ok = await confirm({
      title: `Send “${msg!.name}” NOW to ${fmtNumber(sel.size)} SPOC${sel.size === 1 ? '' : 's'}?`,
      description:
        'This goes straight into the send queue - no approval, no schedule - and cannot be undone.',
      confirmLabel: '▶ Send Now',
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    setStatus({ ok: true, text: 'Sending now…' });
    try {
      const d = await whatsappApi.send([...sel], msg!.id);
      const reasons: Record<string, number> = {};
      d.refused.forEach(r => (reasons[r.text] = (reasons[r.text] ?? 0) + 1));
      const why = Object.entries(reasons)
        .map(([t, n]) => `${fmtNumber(n)} × ${t}`)
        .join('; ');
      setStatus({
        ok: d.accepted > 0,
        text:
          `✓ “${msg!.name}” queued now: ${fmtNumber(d.accepted)} accepted` +
          (d.refused.length ? `, ${fmtNumber(d.refused.length)} refused (${why})` : '') +
          '. Sent / delivered / read / failed will show in WhatsApp Status and the WhatsApp history.',
      });
      after();
    } catch (e) {
      setStatus({ ok: false, text: `Nothing was sent: ${toApiError(e).message}` });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="sm"
          variant="outline"
          onClick={() => setSettingsOpen(o => !o)}
          aria-expanded={settingsOpen}
        >
          ⚙ Campaign settings {settingsOpen ? '▴ Hide' : '▾ Show'}
        </Button>
        {!settingsOpen && (
          <span className="text-muted-foreground">
            · {stageLabel(stage)} · {msg ? msg.name : 'no message chosen'} · Scheduled {at} ·{' '}
            {fmtNumber(sel.size)} selected
          </span>
        )}
      </div>
      {settingsOpen && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-start gap-x-4 gap-y-2.5">
            <Field label="Contact Stage" required>
              <select
                className={CONTROL}
                value={stage}
                title="Which SPOCs to list: never messaged, or the WhatsApp result they are at now"
                onChange={e => (
                  setStage(e.target.value as WaStage | 'all'),
                  setPage(1),
                  resetPick()
                )}
              >
                {[...WA_STAGES, 'all' as const].map(k => (
                  <option key={k} value={k}>
                    {stageLabel(k)}
                    {stageN(k)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Campaign Category" required>
              <select
                className={CONTROL}
                value={cat}
                title="The service line of the WhatsApp messages"
                onChange={e => setCat(e.target.value)}
              >
                <option value="">All categories</option>
                {cats.map(c => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Campaign Date" hint="(2+ days ahead)" required>
              <input
                type="date"
                className={CONTROL}
                min={minDate}
                value={when.date}
                onChange={e => setWhen(w => ({ ...w, date: e.target.value }))}
              />
            </Field>
            <Field label="Campaign Time" required>
              <input
                type="time"
                step={300}
                className={CONTROL}
                value={when.time}
                onChange={e => setWhen(w => ({ ...w, time: e.target.value }))}
              />
            </Field>
            {!rules?.off.includes('create') && (
              <Field label="Daily plan" group>
                <Check
                  checked={repeat}
                  onChange={on => (setRepeat(on), setStatus(null))}
                  title="Instead of one campaign, make a plan: every day the next contacts of each list go for approval by themselves"
                >
                  🔁 Repeat daily
                </Check>
              </Field>
            )}
          </div>
          {repeat && <WaRepeatFields value={rep} from={when.date} onChange={setRep} />}
          {!rules?.off.includes('create') && <WaMyPlans />}
          <Field label="WhatsApp Message" hint="(templates approved by WhatsApp)" required group>
            <div className="flex flex-wrap items-center gap-2">
              <select
                className={cn(CONTROL, 'w-auto min-w-64 flex-1')}
                value={msgId}
                aria-label="WhatsApp Message"
                onChange={e => (setMsgId(e.target.value), setPage(1))}
              >
                {msgs.isLoading ? (
                  <option value="">Loading…</option>
                ) : shownMsgs.length ? (
                  <>
                    <option value="">Choose the message…</option>
                    {shownMsgs.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                        {m.category ? ` · ${m.category}` : ''} · {fmtNumber(m.room)} left
                      </option>
                    ))}
                  </>
                ) : (
                  <option value="">
                    {msgs.data?.length
                      ? 'No message in this category'
                      : 'No WhatsApp message is switched on for this list yet'}
                  </option>
                )}
              </select>
              <Button
                className="h-9 text-xs"
                variant="outline"
                disabled={!msg}
                title="See the message as it arrives on the phone"
                onClick={() => setPreview(true)}
              >
                👁 Preview message
              </Button>
              {!rules?.off.includes('create') && (
                <Button
                  className={cn(GO_BTN, 'h-9')}
                  disabled={busy}
                  title={
                    repeat
                      ? 'Save the plan: every day the next contacts go for 2-level approval, 2 days ahead'
                      : 'Schedule the chosen message for the selected SPOCs at the Campaign Date & Time; it goes for 2-level approval first'
                  }
                  onClick={repeat ? savePlan : schedule}
                >
                  {repeat ? '🔁 Save daily plan' : '📅 Schedule'}
                </Button>
              )}
              {!repeat && !rules?.off.includes('send') && (
                <Button
                  className="ml-2 h-9 bg-teal-700 text-xs text-white hover:bg-teal-800"
                  disabled={busy}
                  title="Queue the chosen message for the selected SPOCs now - no approval, no schedule"
                  onClick={sendNow}
                >
                  ▶ Send Now
                </Button>
              )}
            </div>
            {msg && (
              <span className="text-[11px] text-muted-foreground">
                {[msg.serviceLine, msg.category].filter(Boolean).join(' / ')} ·{' '}
                {u
                  ? `sent ${fmtNumber(u.n)}× so far, last ${fmtDate(u.last)}`
                  : 'not sent to this list yet'}
              </span>
            )}
          </Field>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Check
          checked={skipGot}
          onChange={on => (setSkipGot(on), setPage(1))}
          title="Leaves out SPOCs who already got the chosen message - they would be refused as 'already messaged'"
        >
          Skip SPOCs who already got this message
        </Check>
        <span className="ml-2" />
        {([25, 50, 100] as const).map(n => (
          <Button
            key={n}
            size="sm"
            className={PICK_BTN}
            title={`Auto-select ${n} SPOCs: biggest clients first, highest designation first, one SPOC per client per round`}
            onClick={() => pick(n)}
          >
            {n}
          </Button>
        ))}
        <Button
          size="sm"
          className={PICK_BTN}
          title="Select every SPOC listed below (one per mobile number)"
          onClick={() => pick('all')}
        >
          All shown
        </Button>
        <Button size="sm" className={PICK_BTN} title="Clear the selection" onClick={() => pick(0)}>
          Clear
        </Button>
        <span className="ml-auto text-[13px]">
          Selected <b className="text-base">{fmtNumber(sel.size)}</b>
        </span>
        {onHistory && (
          <Button
            size="sm"
            variant="outline"
            title="WhatsApp campaigns you created and where they are in approval"
            onClick={onHistory}
          >
            📜 History
          </Button>
        )}
      </div>
      {pickNote && <p className="text-muted-foreground">{pickNote}</p>}
      <Button
        size="sm"
        variant="outline"
        aria-expanded={moreOpen}
        onClick={() => setMoreOpen(o => !o)}
      >
        🔍 More filters{' '}
        {moreCount > 0 && (
          <span className="rounded-full bg-amber-600 px-1.5 text-[11px] font-bold text-white">
            {moreCount}
          </span>
        )}{' '}
        {moreOpen ? '▴' : '▾'}
      </Button>
      {moreOpen && (
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2.5">
          <Field label="Search">
            <input
              type="search"
              className={CONTROL}
              placeholder="Name, client, mobile"
              value={more.q}
              onChange={e => setMore(m => ({ ...m, q: e.target.value }))}
            />
          </Field>
          {MORE_FIELDS.map(([k, label, allLabel]) => (
            <Field key={k} label={label} className="max-w-56">
              <select
                className={CONTROL}
                value={more[k]}
                onChange={e => setMore(m => ({ ...m, [k]: e.target.value }))}
              >
                <option value="">{allLabel}</option>
                {options[k].map(v => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </Field>
          ))}
          <Button size="sm" className={cn(PICK_BTN, 'mb-0.5')} onClick={() => setMore(NO_MORE)}>
            Clear filters
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
        <button
          type="button"
          className="font-semibold text-blue-700 hover:underline dark:text-blue-400"
          aria-expanded={infoOpen}
          onClick={() => setInfoOpen(o => !o)}
        >
          ℹ Approval &amp; schedule info · {infoOpen ? 'Hide' : 'Show'}
        </button>
        <span>· Approval: {chainTxt}</span>
      </div>
      {infoOpen && info.data && (
        <div className="space-y-1 rounded border bg-muted/30 p-2">
          <div>
            <b>Scheduled:</b> You create it →{' '}
            {info.data.l1 && (
              <>
                Level 1: <b>{info.data.l1.name}</b>
                {info.data.l1.self && <small> (you - approved automatically)</small>} →{' '}
              </>
            )}
            {info.data.l1 ? 'Level 2' : 'Approver'}: <b>{info.data.l2?.name ?? '—'}</b>
            {info.data.l2?.self && <small> (you - approved automatically)</small>} → sent
            automatically at the date &amp; time
          </div>
          <div>
            <b>▶ Send Now:</b> queued at once, no approval, no schedule.
          </div>
          <div>
            Every rule is checked again when it is sent: opted-out numbers, your own contacts,
            WhatsApp&apos;s daily limit and sending hours. Pick a time at least{' '}
            {info.data.aheadDays} days ahead.
          </div>
          <div>
            Up to {fmtNumber(info.data.max)} SPOCs a campaign · one message per mobile number · only
            SPOCs with a 10-digit mobile are listed.
          </div>
        </div>
      )}
      {status && (
        <p className={status.ok ? 'text-emerald-700' : 'text-destructive'} aria-live="polite">
          {status.text}
        </p>
      )}
      {list.isError && <p className="text-destructive">{toApiError(list.error).message}</p>}
      <div className="text-muted-foreground">
        {stageLabel(stage)} SPOCs with a WhatsApp mobile: showing <b>{fmtNumber(rows.length)}</b> of{' '}
        <b>
          {fmtNumber(all.length)}
          {list.data?.truncated ? '+' : ''}
        </b>
        {all.length > rows.length &&
          ` (${fmtNumber(all.length - rows.length)} hidden by More filters)`}
        {skipMsg && ` · skipping those who already got “${msg!.name}”`}
      </div>
      <div className="crm-box crm-scroll max-h-[55vh]">
        <SpocTable
          rows={rows}
          loading={list.isLoading}
          shared={shared}
          onHistory={r => setHist({ id: r.id, name: r.name })}
          pick={{
            selected: sel,
            toggle: id => {
              resetPick();
              setSel(s => {
                const n = new Set(s);
                if (n.has(id)) n.delete(id);
                else n.add(id);
                return n;
              });
            },
            all: on => {
              resetPick();
              setSel(s => {
                const n = new Set(s);
                rows.forEach(r => (on ? n.add(r.id) : n.delete(r.id)));
                return n;
              });
            },
          }}
        />
      </div>
      <WaPager
        page={page}
        more={!!list.data?.truncated}
        note={`Page ${page} · ${fmtNumber(list.data?.cap ?? 0)} a page (ticks on another page are dropped)`}
        onPage={setPage}
      />
      {preview && msg && <WaPhonePreview m={msg} onClose={() => setPreview(false)} />}
      {hist && (
        <MessageLogDialog
          spocId={hist.id}
          spocName={hist.name}
          initialTab="WHATSAPP"
          onClose={() => setHist(null)}
        />
      )}
    </div>
  );
}
