// File: CreateAssign.tsx
// Path: src/features/campaigns/CreateAssign.tsx
//
// E4 — CASPA's Create Campaign pane (view_spoc_csr_dashboard.php #ccList + enrichment_management.php
// campaign_assign). The workspace's SPOCs at one contact stage (or the ones ticked in 🗂 Saved Templates),
// each with the reason it can't go in this campaign; Auto 25 / 50 picks the best (clients Giga → Small,
// highest designation first, one SPOC per client per round); category, a Mon–Fri date that isn't a public
// holiday, the time (auto after the last campaign of the series that day), the content (a stored template,
// each SPOC's saved personalised mails, or typed in) → Create & assign. The server spreads the SPOCs over
// the person's sender mailboxes and sends the campaign for approval; n8n mails only what is approved.

'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CalendarX2, Eye, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/AuthProvider';
import { usePermissions } from '@/features/auth/usePermissions';
import { campaignAssignApi, spocsApi } from '@/lib/api/endpoints';
import { toApiError } from '@/lib/api/client';
import { fmtNumber } from '@/lib/format';
import type { Spoc } from '@/types/crm';
import type {
  AssignCategory,
  AssignMode,
  AssignReason,
  AssignResult,
} from '@/types/campaignAssign';
import { GenerateDialog } from './PersonalMails';
import { SenderMailboxesDialog } from './SenderMailboxes';
import { STAGE_LABEL, TemplatePreviewDialog, type PreviewStage } from './TemplatePreview';
import { PaneShell } from './PaneShell';
import { desigLine, desigScore, type DesigLine } from './desigPriority';

const MAX_SEL = 50; // CASPA ccCapSel: one campaign takes at most 50 SPOCs
const PAGES = 5; // rows loaded for the pane (100 a page) — Auto picks from these
const CONTACT_STAGES: [string, string][] = [
  ['fresh', 'Fresh (never mailed)'],
  ['s0', 'First mail sent'],
  ['s1', 'Follow-up 1 sent'],
  ['s2', 'Follow-up 2 sent'],
  ['s3', 'Follow-up 3 sent'],
  ['s4', 'Follow-up 4 sent'],
  ['s5', 'Follow-up 5 sent'],
  ['all', 'Any stage'],
];
const FU = ['FU1', 'FU2', 'FU3', 'FU4', 'FU5'] as const;

/** CASPA clientCategoryRank: Giga first … Femto last, blank at the end */
export function categoryRank(label?: string | null) {
  const l = String(label ?? '')
    .toLowerCase()
    .trim();
  if (!l || ['n/a', 'na', 'null', 'not applicable'].includes(l)) return 1e9;
  const tiers = [
    ['giga'],
    ['mega'],
    ['macro'],
    ['major'],
    ['large'],
    ['mid', 'med'],
    ['small'],
    ['mini'],
    ['micro'],
    ['nano'],
    ['pico'],
    ['femto'],
  ];
  const t = tiers.findIndex(ws => ws.some(w => l.startsWith(w)));
  return t < 0 ? 50 : t;
}
/** CASPA ccDesigRank (CSR, 16 Nov 2026): bigger = picked first. Per service line: desigScore (SL12). */
export const desigRank = (d?: string | null) => desigScore('CSR', d);
/** CASPA ccSmartPick: clients ranked (category, CSR spend, name); round by round one SPOC per client */
function smartPick(rows: Spoc[], n: number, line: DesigLine = 'CSR') {
  const clients = new Map<
    string,
    { name: string; rank: number; csr: number; spocs: { id: string; d: number }[] }
  >();
  for (const r of rows) {
    const k = r.client.id;
    if (!clients.has(k))
      clients.set(k, {
        name: r.client.name,
        rank: categoryRank(r.client.company?.category?.label),
        csr: Number(r.client.csr?.latestSpentRs ?? 0),
        spocs: [],
      });
    clients.get(k)!.spocs.push({ id: r.id, d: desigScore(line, r.designation) });
  }
  const list = [...clients.values()].sort(
    (a, b) => a.rank - b.rank || b.csr - a.csr || a.name.localeCompare(b.name)
  );
  list.forEach(c => c.spocs.sort((a, b) => b.d - a.d));
  const picked: string[] = [];
  for (let round = 0; picked.length < n && round < 8; round++) {
    let any = false;
    for (const c of list) {
      if (picked.length >= n) break;
      const s = c.spocs[round];
      if (!s) continue;
      any = true;
      picked.push(s.id);
    }
    if (!any) break;
  }
  return picked;
}
const ymdDow = (ymd: string) => new Date(`${ymd}T00:00:00Z`).getUTCDay();
const crore = (v?: string | null) =>
  v == null || v === '' ? '' : `₹${(Number(v) / 1e7).toFixed(2)} Cr`;

function Reasons({ reasons }: { reasons: AssignReason[] }) {
  if (!reasons.length) return null;
  return (
    <ul className="space-y-0.5 text-xs">
      {reasons.map(r => (
        <li key={r.key}>
          <b>{fmtNumber(r.count)}</b> {r.reason}
          {r.campaigns.length > 0 && (
            <span className="text-muted-foreground">
              : {r.campaigns.slice(0, 4).join(', ')}
              {r.campaigns.length > 4 ? ' …' : ''}
            </span>
          )}
          <span className="text-muted-foreground">
            {' '}
            (e.g. {r.names.slice(0, 3).join(', ')}
            {r.count > 3 ? ' …' : ''})
          </span>
        </li>
      ))}
    </ul>
  );
}

function HolidayEditor() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['campaign-assign', 'holidays'],
    queryFn: campaignAssignApi.holidays,
  });
  const [date, setDate] = useState('');
  const [name, setName] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: ['campaign-assign'] });
  const add = useMutation({
    mutationFn: () => campaignAssignApi.addHoliday({ date, name: name || undefined }),
    onSuccess: () => {
      setDate('');
      setName('');
      refresh();
    },
    onError: e => toast.error(toApiError(e).message),
  });
  const del = useMutation({
    mutationFn: (id: string) => campaignAssignApi.deleteHoliday(id),
    onSuccess: refresh,
    onError: e => toast.error(toApiError(e).message),
  });
  return (
    <div className="space-y-2 rounded-md border p-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          className="h-8 w-40"
          aria-label="Holiday date"
        />
        <Input
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="Name (Diwali …)"
          className="h-8 w-48"
          aria-label="Holiday name"
        />
        <Button size="sm" disabled={!date || add.isPending} onClick={() => add.mutate()}>
          Add holiday
        </Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {(q.data ?? []).map(h => (
          <span key={h.id} className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5">
            {h.date}
            {h.name ? ` · ${h.name}` : ''}
            <button
              type="button"
              aria-label={`Remove ${h.date}`}
              onClick={() => del.mutate(h.id)}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="size-3" />
            </button>
          </span>
        ))}
        {q.data && !q.data.length && (
          <span className="text-muted-foreground">
            No holidays yet — only Saturdays and Sundays are blocked.
          </span>
        )}
      </div>
    </div>
  );
}

export function CreateAssignDialog({
  params,
  preset,
  onClose,
  inline = false,
}: {
  /** the workspace's list params (every filter) */
  params: object;
  /** from 🗂 Saved Templates "Use selected for assigning": exactly these SPOCs, personalised */
  preset?: { spocIds: string[]; category: string };
  onClose: () => void;
  /** inside the 📣 Campaigns hub instead of a dialog */
  inline?: boolean;
}) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { can } = usePermissions();
  const canHolidays = !!user?.isSuperAdmin || can('outreach.manage');
  const presetCat = (
    ['CSR', 'KaaS', 'TaaS'].includes(preset?.category ?? '') ? preset!.category : 'CSR'
  ) as AssignCategory;

  const [category, setCategory] = useState<AssignCategory>(presetCat);
  const [stage, setStage] = useState(preset ? 'all' : 'fresh');
  const [pickedDate, setPickedDate] = useState('');
  const [time, setTime] = useState('');
  // CASPA outreach_track (CSR coverage) + attachment_path (a brochure / deck sent with the mail)
  const [outreachTrack, setOutreachTrack] = useState<'' | 'SKILLING' | 'PLACEMENT'>('');
  const [attachmentPath, setAttachmentPath] = useState('');
  const [mode, setMode] = useState<AssignMode>(preset ? 'personal' : 'template');
  const [templateType, setTemplateType] = useState<'generic' | 'personal'>(
    preset ? 'personal' : 'generic'
  );
  const [templateId, setTemplateId] = useState('');
  const [manual, setManual] = useState<Record<string, { subject: string; body: string }>>({
    FRESH: { subject: '', body: '' },
  });
  const [resend, setResend] = useState(false);
  // SL10 — CASPA's "Clients having Tech Stack & Training Programs" (KaaS) / "Tech & Job Stack" (TaaS)
  const [stacksOnly, setStacksOnly] = useState(false);
  const stacks = stacksOnly && (category === 'KaaS' || category === 'TaaS') ? category : null;
  const [sel, setSel] = useState<Set<string>>(
    () => new Set((preset?.spocIds ?? []).slice(0, MAX_SEL))
  );
  const [note, setNote] = useState('');
  const [preview, setPreview] = useState<{ title: string; stages: PreviewStage[] } | null>(null);
  const [showHol, setShowHol] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [showBoxes, setShowBoxes] = useState(false);
  const [result, setResult] = useState<AssignResult | null>(null);
  const [genFor, setGenFor] = useState<string[] | null>(null);
  const [fileWarnings, setFileWarnings] = useState<string[]>([]);
  const parseFile = useMutation({
    mutationFn: (f: File) => campaignAssignApi.parseFile(f),
    onSuccess: r => {
      // the file replaces what was typed: its stages, nothing else
      setManual({
        FRESH: { subject: '', body: '' },
        ...Object.fromEntries(
          r.stages.map(st => [st.stage, { subject: st.subject, body: st.body }])
        ),
      });
      setFileWarnings(r.warnings);
      if (!pickedDate) setPickedDate(r.resolvedDate);
      toast.success(
        `${r.stages.length} stage${r.stages.length === 1 ? '' : 's'} read from the file`
      );
    },
    onError: e => toast.error(toApiError(e).message),
  });

  const meta = useQuery({
    queryKey: ['campaign-assign', 'meta', category, pickedDate, templateType],
    queryFn: () =>
      campaignAssignApi.meta({ category, date: pickedDate || undefined, templateType }),
  });
  const date = pickedDate || meta.data?.date || '';
  const holidays = useMemo(
    () => new Map((meta.data?.holidays ?? []).map(h => [h.date, h.name])),
    [meta.data]
  );
  const dateWhy = !date
    ? null
    : ymdDow(date) === 0
      ? 'a Sunday'
      : ymdDow(date) === 6
        ? 'a Saturday'
        : holidays.has(date)
          ? `a public holiday${holidays.get(date) ? ` (${holidays.get(date)})` : ''}`
          : null;

  // the pane's SPOCs: the workspace slice at this contact stage (or the preset), up to 500
  const listParams = useMemo(() => {
    if (preset) return { ids: preset.spocIds.join(',') };
    const p: Record<string, unknown> = { ...(params as Record<string, unknown>) };
    if (stage !== 'all') p.mailStage = stage;
    if (stacks) p.stacks = stacks === 'KaaS' ? 'kaas' : 'taas';
    return p;
  }, [params, preset, stage, stacks]);
  const list = useQuery({
    queryKey: ['campaign-assign', 'spocs', listParams],
    queryFn: async () => {
      const out: Spoc[] = [];
      let total = 0;
      for (let page = 1; page <= PAGES; page++) {
        const r = await spocsApi.list({ ...listParams, page, limit: 100 });
        out.push(...r.data);
        total = r.meta.total;
        if (r.data.length < 100) break;
      }
      return { rows: out, total };
    },
  });
  const rows = useMemo(() => list.data?.rows ?? [], [list.data]);

  // each row's reason it can't go in (camp_block + campaign_assign's rules), for this date / category
  const rowIds = useMemo(() => rows.map(r => r.id), [rows]);
  const check = useQuery({
    queryKey: ['campaign-assign', 'check', rowIds, date, category, resend, mode],
    queryFn: () => campaignAssignApi.check({ spocIds: rowIds, date, category, resend, mode }),
    enabled: rowIds.length > 0 && !!date,
  });
  const blocks = useMemo(() => check.data?.blocks ?? {}, [check.data]);
  // ticked rows that turned out blocked are not taken (CASPA ccDropBlocked)
  // personalised: the listed SPOCs held back only because they have no saved mails yet
  const needMails = useMemo(
    () => rows.filter(r => blocks[r.id]?.startsWith('no saved personalised mails')).map(r => r.id),
    [rows, blocks]
  );
  const chosen = useMemo(() => [...sel].filter(id => !blocks[id]), [sel, blocks]);
  const droppedBlocked = sel.size - chosen.length;

  const toggle = (id: string, on: boolean) =>
    setSel(s => {
      const n = new Set(s);
      if (on) {
        if (n.size >= MAX_SEL) {
          toast.error(`One campaign takes at most ${MAX_SEL} SPOCs`);
          return s;
        }
        n.add(id);
      } else n.delete(id);
      return n;
    });
  const autoPick = (n: number) => {
    const free = rows.filter(r => !blocks[r.id]);
    // SL12: the campaign's service line decides whose titles come first (KaaS: L&D / tech, TaaS: talent)
    const ids = smartPick(free, Math.min(n, MAX_SEL), desigLine(category));
    setSel(new Set(ids));
    setNote(
      `Auto ${n}: ${ids.length} SPOCs from ${new Set(free.filter(r => ids.includes(r.id)).map(r => r.client.id)).size} clients (Giga → Small, highest designation first)`
    );
  };

  const showTemplate = async () => {
    if (!templateId) return;
    setPreview({ title: 'Loading…', stages: [] });
    try {
      const t = await campaignAssignApi.template(templateId);
      setPreview({
        title: t.name,
        stages: t.messages.map(m => ({
          stage: m.stage,
          label: STAGE_LABEL[m.stage] ?? m.stage,
          subject: m.subject,
          body: m.body,
        })),
      });
    } catch (e) {
      setPreview(null);
      toast.error(toApiError(e).message);
    }
  };

  const create = useMutation({
    mutationFn: () =>
      campaignAssignApi.create({
        spocIds: chosen,
        date,
        category,
        resend,
        mode,
        templateType,
        ...(time && { time }),
        ...(category === 'CSR' && outreachTrack && { outreachTrack }),
        ...(attachmentPath.trim() && { attachmentPath: attachmentPath.trim() }),
        ...(mode === 'template' && { templateId }),
        ...(mode === 'manual' && {
          messages: Object.entries(manual)
            .filter(([, m]) => m.body.trim())
            .map(([stage, m]) => ({ stage, subject: m.subject.trim() || undefined, body: m.body })),
        }),
      }),
    onSuccess: r => {
      setResult(r);
      if (r.campaign) {
        toast.success(
          `${r.campaign.name}: ${fmtNumber(r.assigned)} SPOCs assigned — sent for approval`
        );
        setSel(new Set());
        qc.invalidateQueries({ queryKey: ['campaign-assign'] });
        qc.invalidateQueries({ queryKey: ['campaigns'] });
        qc.invalidateQueries({ queryKey: ['campaign-approvals'] });
      } else toast.error(r.message ?? 'Nothing assigned');
    },
    onError: e => toast.error(toApiError(e).message),
  });

  const contentOk =
    mode === 'personal' ||
    (mode === 'template' && !!templateId) ||
    (mode === 'manual' && !!manual.FRESH?.subject.trim() && !!manual.FRESH?.body.trim());
  const noSenders = meta.data && !meta.data.senders.length;
  const canCreate =
    chosen.length > 0 && !!date && !dateWhy && contentOk && !noSenders && !create.isPending;
  const upcoming = (meta.data?.holidays ?? []).slice(0, 6);
  const pool = useMemo(() => {
    const ss = meta.data?.senders ?? [];
    const per = meta.data?.limits.perSender ?? 50;
    return { n: ss.length, capacity: ss.length * per, left: ss.reduce((t, x) => t + x.room, 0) };
  }, [meta.data]);

  return (
    <PaneShell
      inline={inline}
      onClose={onClose}
      className="sm:max-w-[95vw]"
      title={<>➕ Create &amp; assign campaign</>}
      description={
        <>
          Tick up to {MAX_SEL} SPOCs (or Auto 25 / 50), pick the date and the mails, and create. The
          SPOCs are spread over your sender mailboxes ({meta.data?.limits.perSender ?? 50} a day
          each, {meta.data?.limits.perCompany ?? 3} to one company), and the campaign goes for
          approval before anything is sent.
        </>
      }
    >
      {/* campaign settings */}
      <div className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1">
          <span className="font-medium">Campaign category</span>
          <select
            className="h-8 w-full rounded-md border bg-background px-2"
            value={category}
            onChange={e => setCategory(e.target.value as AssignCategory)}
          >
            <option value="CSR">CSR</option>
            <option value="KaaS">KaaS</option>
            <option value="TaaS">TaaS</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="font-medium">Contact stage</span>
          <select
            className="h-8 w-full rounded-md border bg-background px-2"
            value={stage}
            disabled={!!preset}
            title={preset ? 'Showing the SPOCs ticked in Saved Templates' : undefined}
            onChange={e => {
              setStage(e.target.value);
              setSel(new Set());
              setNote('');
            }}
          >
            {CONTACT_STAGES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="font-medium">Campaign date</span>
          <Input
            type="date"
            className="h-8"
            min={meta.data?.today}
            value={date}
            onChange={e => setPickedDate(e.target.value)}
          />
          {dateWhy && (
            <span className="block text-destructive">
              {date} is {dateWhy} — pick a weekday that isn&apos;t a holiday
            </span>
          )}
        </label>
        <label className="space-y-1">
          <span className="font-medium">Time (IST)</span>
          <Input type="time" className="h-8" value={time} onChange={e => setTime(e.target.value)} />
          <span className="block text-muted-foreground">
            {time
              ? 'Moves past a slot already taken that day'
              : `Auto: ${meta.data?.autoTime ?? '…'} (after the last ${category} campaign that day)`}
          </span>
        </label>
        {category === 'CSR' && (
          <label className="space-y-1">
            <span className="font-medium">Coverage track</span>
            <select
              className="h-8 w-full rounded-md border bg-background px-2"
              value={outreachTrack}
              onChange={e => setOutreachTrack(e.target.value as '' | 'SKILLING' | 'PLACEMENT')}
            >
              <option value="">— none —</option>
              <option value="SKILLING">Skilling</option>
              <option value="PLACEMENT">Placement</option>
            </select>
          </label>
        )}
        <label className="space-y-1">
          <span className="font-medium">Attachment</span>
          <Input
            className="h-8"
            placeholder="Brochure / deck URL or path"
            value={attachmentPath}
            onChange={e => setAttachmentPath(e.target.value)}
          />
          <span className="block text-muted-foreground">
            Sent with the mail. The file lives in S3 / n8n — paste its path or link.
          </span>
        </label>
      </div>

      {(category === 'KaaS' || category === 'TaaS') && !preset && (
        <label
          className="inline-flex items-center gap-1.5 text-xs"
          title={
            category === 'KaaS'
              ? 'Only SPOCs whose client has both a Tech Stack report and Training Programs'
              : 'Only SPOCs whose client has both a Tech Stack report and a Job Stack report'
          }
        >
          <input
            type="checkbox"
            checked={stacksOnly}
            onChange={e => {
              setStacksOnly(e.target.checked);
              setSel(new Set());
              setNote('');
            }}
          />
          {category === 'KaaS'
            ? 'Clients having Tech Stack & Training Programs'
            : 'Clients having Tech & Job Stack'}
        </label>
      )}

      {/* content */}
      <div className="space-y-2 rounded-md border p-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-medium">Mails:</span>
          {(
            [
              ['template', 'Stored template'],
              ['personal', 'Each SPOC’s saved personalised mails'],
              ['manual', 'Type them here'],
            ] as [AssignMode, string][]
          ).map(([v, l]) => (
            <label key={v} className="inline-flex items-center gap-1">
              <input
                type="radio"
                name="cc-mode"
                checked={mode === v}
                onChange={() => {
                  setMode(v);
                  setTemplateType(v === 'personal' ? 'personal' : 'generic');
                }}
              />
              {l}
            </label>
          ))}
          <span className="ml-auto inline-flex items-center gap-2">
            <span className="text-muted-foreground">Sender mailboxes for</span>
            <select
              className="h-7 rounded-md border bg-background px-1"
              value={templateType}
              onChange={e => setTemplateType(e.target.value as 'generic' | 'personal')}
            >
              <option value="generic">Generic</option>
              <option value="personal">Personalised</option>
            </select>
            <label
              className="inline-flex items-center gap-1"
              title="Put SPOCs you mailed in the last 5 days in again (a different sender is used)"
            >
              <input type="checkbox" checked={resend} onChange={e => setResend(e.target.checked)} />{' '}
              Resend
            </label>
          </span>
        </div>
        {mode === 'template' && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="h-8 min-w-72 rounded-md border bg-background px-2"
              value={templateId}
              onChange={e => setTemplateId(e.target.value)}
              aria-label="Template"
            >
              <option value="">— pick a template for {category} —</option>
              {(meta.data?.templates ?? []).map(t => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.category ? ` · ${t.category}` : ''} · {t.stages} mail
                  {t.stages === 1 ? '' : 's'}
                </option>
              ))}
            </select>
            <Button size="sm" variant="outline" disabled={!templateId} onClick={showTemplate}>
              <Eye /> Preview
            </Button>
            <span className="text-muted-foreground">
              {'{{firstName}}'}, {'{{lastName}}'} and {'{{client}}'} are filled in per SPOC.
            </span>
          </div>
        )}
        {mode === 'personal' && (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-muted-foreground">
              Each SPOC gets the six mails saved for them under {category} (🗂 Saved Templates).
              SPOCs without them are marked below and not taken.
            </p>
            {category === 'CSR' && needMails.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setGenFor(needMails.slice(0, 50))}
                title="Write the six mails for SPOCs that have none yet (your own Claude key)"
              >
                ✍️ Write mails for {Math.min(needMails.length, 50)} SPOC
                {needMails.length === 1 ? '' : 's'} without them
              </Button>
            )}
          </div>
        )}
        {mode === 'manual' && (
          <div className="space-y-2">
            {/* S4.2 — CASPA enrichment_management.php "attach a Word / PDF": fills every stage at once */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="cursor-pointer rounded-md border px-2 py-1 font-medium hover:bg-muted">
                {parseFile.isPending ? 'Reading the file…' : '📎 Fill from a Word / PDF file'}
                <input
                  type="file"
                  accept=".docx,.pdf"
                  className="sr-only"
                  disabled={parseFile.isPending}
                  onChange={e => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) parseFile.mutate(f);
                  }}
                />
              </label>
              <span className="text-muted-foreground">
                Main mail with “Subject:” / “Body:”, then “FOLLOW-UP EMAIL 1:” … 5 (or FM SUBJECT: /
                FU1 BODY: labels). Word tables are kept.
              </span>
            </div>
            {fileWarnings.length > 0 && (
              <ul className="list-disc space-y-0.5 pl-5 text-xs text-amber-700 dark:text-amber-400">
                {fileWarnings.map(w => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
            {(['FRESH', ...FU] as string[]).map(st =>
              st === 'FRESH' || manual[st] ? (
                <div key={st} className="grid gap-1 sm:grid-cols-[8rem_1fr]">
                  <span className="pt-1 font-medium">
                    {STAGE_LABEL[st]}
                    {st !== 'FRESH' && (
                      <button
                        type="button"
                        className="ml-1 text-muted-foreground hover:text-destructive"
                        aria-label={`Remove ${STAGE_LABEL[st]}`}
                        onClick={() =>
                          setManual(m => {
                            const n = { ...m };
                            delete n[st];
                            return n;
                          })
                        }
                      >
                        ✕
                      </button>
                    )}
                  </span>
                  <div className="space-y-1">
                    <Input
                      className="h-8"
                      placeholder="Subject"
                      value={manual[st]?.subject ?? ''}
                      onChange={e =>
                        setManual(m => ({
                          ...m,
                          [st]: { subject: e.target.value, body: m[st]?.body ?? '' },
                        }))
                      }
                    />
                    <Textarea
                      rows={4}
                      placeholder="Mail — {{firstName}}, {{client}} are filled in"
                      value={manual[st]?.body ?? ''}
                      onChange={e =>
                        setManual(m => ({
                          ...m,
                          [st]: { subject: m[st]?.subject ?? '', body: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>
              ) : null
            )}
            {FU.some(f => !manual[f]) && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const next = FU.find(f => !manual[f])!;
                  setManual(m => ({ ...m, [next]: { subject: '', body: '' } }));
                }}
              >
                + Add {STAGE_LABEL[FU.find(f => !manual[f])!]}
              </Button>
            )}
          </div>
        )}
      </div>

      {/* ℹ Sender pool & schedule info (E5 — CASPA ccInfoBox: get_sender_pool_status + campaign_meta) */}
      <div className="space-y-1.5 rounded-md border p-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="font-medium"
            onClick={() => setShowInfo(v => !v)}
            aria-expanded={showInfo}
          >
            ℹ Sender pool &amp; schedule info {showInfo ? '▴ Hide' : '▾ Show'}
          </button>
          <span className={noSenders ? 'text-destructive' : 'text-muted-foreground'}>
            {noSenders
              ? `⚠ No sender mailbox allocated to you for B2B / ${category} / ${templateType === 'personal' ? 'Personalised' : 'Generic'}`
              : meta.data
                ? `${fmtNumber(pool.left)} of ${fmtNumber(pool.capacity)} sends left on ${date} · ${pool.n} sender${pool.n === 1 ? '' : 's'}`
                : 'Checking sender pool…'}
          </span>
          {canHolidays && (
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto h-7"
              onClick={() => setShowBoxes(true)}
            >
              📮 Sender mailboxes
            </Button>
          )}
        </div>
        {(showInfo || noSenders) && (
          <div className="space-y-1.5">
            {noSenders ? (
              <p className="text-destructive">
                Nothing can be assigned until an admin allocates you a mailbox for Business Unit CSR
                / Service Line {category} /{' '}
                {templateType === 'personal' ? 'Personalised' : 'Generic'} template.
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-muted-foreground">
                  Sender pool for {date} ({meta.data?.limits.perSender ?? 50}/sender/day,{' '}
                  {meta.data?.limits.perCompany ?? 3} to one company):
                </span>
                {(meta.data?.senders ?? []).map(s => (
                  <span
                    key={s.email}
                    className={`rounded border px-1.5 py-0.5 ${s.room ? '' : 'border-destructive/40 text-destructive'}`}
                    title={s.domain}
                  >
                    {s.email}: {s.room}/{meta.data?.limits.perSender ?? 50}
                  </span>
                ))}
              </div>
            )}
            <p className="text-muted-foreground">
              Business unit B2B · Service line {category} ·{' '}
              {templateType === 'personal' ? 'Personalised' : 'Generic'} mailboxes ·{' '}
              {fmtNumber(meta.data?.templates.length ?? 0)} templates for this line · a SPOC you
              mailed in the last {meta.data?.limits.repeatGapDays ?? 5} days needs Resend, and two
              campaign dates of one SPOC need two full working days between them
            </p>
            <p className="text-muted-foreground">
              <CalendarX2 className="mr-1 inline size-3.5" />
              Weekends and public holidays are blocked
              {upcoming.length > 0 &&
                ` · Upcoming holidays: ${upcoming.map(h => `${h.date}${h.name ? ` ${h.name}` : ''}`).join(', ')}`}
              {canHolidays && (
                <button
                  type="button"
                  className="ml-2 underline"
                  onClick={() => setShowHol(v => !v)}
                >
                  {showHol ? 'Hide holidays' : 'Manage holidays'}
                </button>
              )}
            </p>
            {showHol && <HolidayEditor />}
          </div>
        )}
      </div>

      {/* pick */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Button
          size="sm"
          variant="outline"
          onClick={() => autoPick(25)}
          disabled={!rows.length || check.isFetching}
          title="Clients Giga to Small, highest designation first"
        >
          Auto 25
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => autoPick(50)}
          disabled={!rows.length || check.isFetching}
          title="Clients Giga to Small, highest designation first"
        >
          Auto 50
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setSel(new Set());
            setNote('');
          }}
          disabled={!sel.size}
        >
          Clear
        </Button>
        <span className="text-muted-foreground">
          <b className="text-foreground">{fmtNumber(chosen.length)}</b> selected (max {MAX_SEL})
          {droppedBlocked > 0 &&
            ` · ${droppedBlocked} ticked but blocked for this date — not taken`}
          {note && ` · ${note}`}
        </span>
        <span className="ml-auto text-muted-foreground">
          {list.isLoading
            ? 'Loading SPOCs…'
            : `${fmtNumber(rows.length)}${list.data && list.data.total > rows.length ? ` of ${fmtNumber(list.data.total)}` : ''} SPOCs`}
          {check.data && ` · ${fmtNumber(check.data.ok)} can go in`}
          {check.isFetching && ' · checking…'}
        </span>
      </div>

      <div className="crm-box crm-scroll max-h-[40vh]">
        <table className="crm-sheet">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="w-8" />
              <th className="w-8">#</th>
              <th>SPOC</th>
              <th>Designation</th>
              <th>Client</th>
              <th>Category</th>
              <th className="text-right">CSR spend</th>
              <th>Email</th>
              <th>Sales status</th>
              <th>Can it go in?</th>
            </tr>
          </thead>
          <tbody>
            {(list.isLoading || list.isError || !rows.length) && (
              <tr>
                <td colSpan={10} className="py-6 text-center text-muted-foreground">
                  {list.isLoading
                    ? 'Loading SPOCs…'
                    : list.isError
                      ? `Could not load SPOCs: ${toApiError(list.error).message}`
                      : 'No SPOCs at this stage for these filters.'}
                </td>
              </tr>
            )}
            {rows.map((r, i) => {
              const why = blocks[r.id];
              return (
                <tr key={r.id} className={why ? 'opacity-60' : undefined}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select ${r.firstName}`}
                      checked={sel.has(r.id)}
                      disabled={!!why && !sel.has(r.id)}
                      onChange={e => toggle(r.id, e.target.checked)}
                    />
                  </td>
                  <td className="text-muted-foreground">{i + 1}</td>
                  <td className="whitespace-nowrap">
                    {[r.firstName, r.lastName].filter(Boolean).join(' ')}
                  </td>
                  <td>{r.designation}</td>
                  <td>{r.client.name}</td>
                  <td>{r.client.company?.category?.label}</td>
                  <td className="text-right whitespace-nowrap">
                    {crore(r.client.csr?.latestSpentRs)}
                  </td>
                  <td>{r.email}</td>
                  <td>{r.salesStatus?.label}</td>
                  <td className={why ? 'text-destructive' : 'text-muted-foreground'}>
                    {why ?? (check.data ? '✓' : '')}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {result && (
        <div
          className={`space-y-1 rounded-md border p-2 text-xs ${result.campaign ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-destructive/40 bg-destructive/5'}`}
        >
          {result.campaign ? (
            <p>
              ✅ <b>{result.campaign.name}</b> — {fmtNumber(result.assigned)} SPOCs on{' '}
              {result.campaign.date} at {result.campaign.time} IST, waiting for approval.{' '}
              <Link className="underline" href={`/campaigns/${result.campaign.id}`}>
                Open campaign
              </Link>
              {result.perSender && (
                <span className="text-muted-foreground">
                  {' '}
                  ·{' '}
                  {Object.entries(result.perSender)
                    .map(([e, n]) => `${e} ${n}`)
                    .join(' · ')}
                </span>
              )}
            </p>
          ) : (
            <p className="font-medium text-destructive">{result.message}</p>
          )}
          {result.skipText.length > 0 && <p>Not assigned: {result.skipText.join(' · ')}</p>}
          {result.reasons.length > 0 && (
            <>
              <p className="font-medium">Not taken:</p>
              <Reasons reasons={result.reasons} />
            </>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
        <Button disabled={!canCreate} onClick={() => create.mutate()}>
          {create.isPending
            ? 'Creating…'
            : `Create & assign ${chosen.length ? fmtNumber(chosen.length) : ''} SPOC${chosen.length === 1 ? '' : 's'}`}
        </Button>
      </div>

      {showBoxes && <SenderMailboxesDialog onClose={() => setShowBoxes(false)} />}
      {genFor && <GenerateDialog spocIds={genFor} onClose={() => setGenFor(null)} />}
      {preview && (
        <TemplatePreviewDialog
          title={preview.title}
          stages={preview.stages}
          loading={!preview.stages.length && preview.title === 'Loading…'}
          onClose={() => setPreview(null)}
        />
      )}
    </PaneShell>
  );
}
