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
//
// Laid out like CASPA's pane (30 Dec): ⚙ Campaign settings = one CAMPAIGN row + one FILTERS row, then the
// SELECT bar with 📣 Create & Assign Campaign, the sender-pool line folded, and the SPOC table. What CASPA
// has no field for (coverage track, attachment, resend, mailbox type) sits under "More options".

'use client';

import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CalendarX2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FULLSCREEN_DIALOG } from '@/components/ui/dialog';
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
import { crore } from '@/features/workspace/columns';
import { cn } from '@/lib/utils';
import { CampaignHistoryDialog } from './CampaignHistory';
import { moneyCell } from './MailStatus';
import { InlinePersonalise } from './PersonalMails';
import { SavedTemplateView } from './SavedTemplates';
import { SenderMailboxesDialog } from './SenderMailboxes';
import { STAGE_LABEL, TemplatePreviewDialog, type PreviewStage } from './TemplatePreview';
import { PaneShell } from './PaneShell';
import { desigLine, desigScore, type DesigLine } from './desigPriority';

const MAX_SEL = 50; // CASPA ccCapSel: one campaign takes at most 50 SPOCs
const PAGES = 5; // rows loaded for the pane (100 a page) — Auto picks from these
const PAGE_SIZES = [25, 50, 100, 200];
// CASPA #ccStage labels
const CONTACT_STAGES: [string, string][] = [
  ['fresh', 'Never Contacted'],
  ['s0', 'First Contact'],
  ['s1', 'Follow-up 1'],
  ['s2', 'Follow-up 2'],
  ['s3', 'Follow-up 3'],
  ['s4', 'Follow-up 4'],
  ['s5', 'Follow-up 5'],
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
/** personalised only: held back just because its mails aren't written yet — it can still be ticked to write them */
const NO_MAILS = 'no saved personalised mails';

const CONTROL =
  'h-9 w-full rounded-md border bg-muted/50 px-2.5 text-[13px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-60';
/** the Generic Template option that opens the editor instead of a stored template */
const TYPE_HERE = '__type__';
// CASPA renderCcList's columns
const HEADS = [
  '#',
  'Client',
  'ERP',
  'Industry',
  'CSR Spent Category',
  'Authorised Category',
  'IT Expenses',
  'Client Location',
  'CSR Spent',
  'SPOC Name',
  'Designation',
  'SPOC By',
  'SPOC Location',
  'Email',
  'Mobile',
  'Template',
];
const PICK_BTN = 'h-8 bg-red-600 px-3 text-xs text-white hover:bg-red-700';
const GO_BTN = 'h-8 bg-amber-600 text-xs text-white hover:bg-amber-700';

/** CASPA .cc-section-head: small caps heading with a rule to its right */
function SectionHead({ children }: { children: ReactNode }) {
  return (
    <div className="mb-1.5 flex items-center gap-2 text-[10px] font-bold tracking-wider text-muted-foreground uppercase after:h-px after:flex-1 after:bg-border after:content-['']">
      {children}
    </div>
  );
}

/** CASPA .cc-field: caption above the control */
function Field({
  label,
  hint,
  required,
  className,
  group,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  className?: string;
  /** several controls inside: a labelled group rather than one <label> */
  group?: boolean;
  children: ReactNode;
}) {
  const caption = (
    <span className="text-[11px] font-bold tracking-wide whitespace-nowrap text-muted-foreground uppercase">
      {label}
      {required && <span className="text-destructive"> *</span>}
      {hint && <small className="font-normal normal-case"> {hint}</small>}
    </span>
  );
  const cls = cn('flex min-w-32 flex-col gap-1', className);
  return group ? (
    <div role="group" aria-label={label} className={cls}>
      {caption}
      {children}
    </div>
  ) : (
    <label className={cls}>
      {caption}
      {children}
    </label>
  );
}

function Check({
  checked,
  onChange,
  title,
  children,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
  title?: string;
  children: ReactNode;
}) {
  return (
    <label
      className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 text-xs font-semibold"
      title={title}
    >
      <input
        type="checkbox"
        className="size-4 accent-teal-700"
        checked={checked}
        onChange={e => onChange(e.target.checked)}
      />
      {children}
    </label>
  );
}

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
  const stacks = !stacksOnly ? null : category === 'TaaS' ? 'taas' : 'kaas';
  const [sel, setSel] = useState<Set<string>>(
    () => new Set((preset?.spocIds ?? []).slice(0, MAX_SEL))
  );
  const [note, setNote] = useState('');
  // CASPA's FILTERS row + pager: they narrow the rows already loaded, no round trip
  const [fCat, setFCat] = useState('');
  const [fCsr, setFCsr] = useState('');
  const [fTpl, setFTpl] = useState(false);
  const [inclUsed, setInclUsed] = useState(false);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(25);
  const [showSettings, setShowSettings] = useState(true);
  const [showMore, setShowMore] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [viewSaved, setViewSaved] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ title: string; stages: PreviewStage[] } | null>(null);
  const [showHol, setShowHol] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [showBoxes, setShowBoxes] = useState(false);
  const [result, setResult] = useState<AssignResult | null>(null);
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
    placeholderData: keepPreviousData, // the date and time don't blank out on a switch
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
    if (stacks) p.stacks = stacks;
    return p;
  }, [params, preset, stage, stacks]);
  // the first 100 paint at once; the other pages follow
  const list = useQuery({
    queryKey: ['campaign-assign', 'spocs', listParams, 1],
    queryFn: () => spocsApi.list({ ...listParams, page: 1, limit: 100 }),
  });
  const total = list.data?.meta.total ?? 0;
  const lastPage = Math.min(PAGES, Math.ceil(total / 100));
  const rest = useQuery({
    queryKey: ['campaign-assign', 'spocs', listParams, 'rest', lastPage],
    queryFn: async () => {
      // two at a time: each page takes several connections of the server's small pool
      const out: Spoc[] = [];
      for (let p = 2; p <= lastPage; p += 2) {
        const got = await Promise.all(
          [p, p + 1]
            .filter(n => n <= lastPage)
            .map(n => spocsApi.list({ ...listParams, page: n, limit: 100 }))
        );
        got.forEach(r => out.push(...r.data));
      }
      return out;
    },
    enabled: lastPage > 1,
  });
  const loadingRest = lastPage > 1 && rest.isLoading;
  const rows = useMemo(() => {
    const seen = new Set<string>();
    return [...(list.data?.data ?? []), ...(lastPage > 1 ? (rest.data ?? []) : [])].filter(
      r => !seen.has(r.id) && !!seen.add(r.id)
    );
  }, [list.data, rest.data, lastPage]);

  // each row's reason it can't go in (camp_block + campaign_assign's rules), for this date / category
  const rowIds = useMemo(() => rows.map(r => r.id), [rows]);
  const check = useQuery({
    queryKey: ['campaign-assign', 'check', rowIds, date, category, resend, mode],
    queryFn: () => campaignAssignApi.check({ spocIds: rowIds, date, category, resend, mode }),
    enabled: rowIds.length > 0 && !!date,
  });
  const blocks = useMemo(() => check.data?.blocks ?? {}, [check.data]);
  /** SPOC → its saved personalised mail set for this category (CASPA ccSavedTpl) */
  const saved = useMemo(() => check.data?.saved ?? {}, [check.data]);
  const noMails = (id: string) => mode === 'personal' && !!blocks[id]?.startsWith(NO_MAILS);
  const isBlocked = (id: string) => !!blocks[id] && !noMails(id);
  // ticked rows that turned out blocked are not taken (CASPA ccDropBlocked)
  const selected = [...sel].filter(id => !isBlocked(id));
  const chosen = selected.filter(id => !blocks[id]);
  const droppedBlocked = sel.size - selected.length;
  const withSaved = selected.filter(id => saved[id]).length;

  // the FILTERS row over the loaded SPOCs
  const cats = useMemo(
    () =>
      [
        ...new Set(rows.map(r => r.client.company?.category?.label).filter(Boolean) as string[]),
      ].sort((a, b) => categoryRank(a) - categoryRank(b) || a.localeCompare(b)),
    [rows]
  );
  const shown = useMemo(
    () =>
      rows.filter(r => {
        if (fCat && r.client.company?.category?.label !== fCat) return false;
        if (fCsr && Number(r.client.csr?.latestSpentRs ?? 0) > 0 !== (fCsr === '1')) return false;
        return !fTpl || !!saved[r.id];
      }),
    [rows, fCat, fCsr, fTpl, saved]
  );
  const filtered = !!(fCat || fCsr || fTpl);
  const pages = Math.max(1, Math.ceil(shown.length / size));
  const cur = Math.min(page, pages);
  const offset = (cur - 1) * size;
  const pageRows = shown.slice(offset, offset + size);
  const pagePickable = pageRows.filter(r => !isBlocked(r.id)).map(r => r.id);
  const pageTicked = pagePickable.filter(id => sel.has(id)).length;

  const resetPick = () => {
    setSel(new Set());
    setNote('');
    setPage(1);
  };
  const clearFilters = () => {
    setFCat('');
    setFCsr('');
    setFTpl(false);
    setPage(1);
    if (stacksOnly) {
      setStacksOnly(false);
      resetPick();
    }
  };
  /** This page / All filtered: replaces the selection, capped like CASPA ccCapSel */
  const pickMany = (ids: string[]) => {
    setSel(new Set(ids.slice(0, MAX_SEL)));
    setNote(
      ids.length > MAX_SEL
        ? `A campaign can have at most ${MAX_SEL} SPOCs — kept the first ${MAX_SEL}, ${fmtNumber(ids.length - MAX_SEL)} not ticked`
        : ''
    );
  };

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
    const open = shown.filter(r => !isBlocked(r.id));
    // CASPA ccSmartPick: a SPOC whose mails are already written is skipped, unless asked for
    const skipUsed = !inclUsed && !fTpl;
    const free = skipUsed ? open.filter(r => !saved[r.id]) : open;
    // SL12: the campaign's service line decides whose titles come first (KaaS: L&D / tech, TaaS: talent)
    const ids = new Set(smartPick(free, Math.min(n, MAX_SEL), desigLine(category)));
    const clients = new Set(free.filter(r => ids.has(r.id)).map(r => r.client.id)).size;
    const skipped = open.length - free.length;
    setSel(ids);
    setNote(
      `Auto-picked ${ids.size} SPOCs from ${clients} clients — Giga → Small, highest designation first` +
        (skipped
          ? ` · ${skipped} skipped: template already generated (tick “Include SPOCs already used for a template” to pick them)`
          : '')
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
  // the first thing still missing, said next to the button instead of a silent grey one
  const todo = !selected.length
    ? 'Select at least one SPOC'
    : !date
      ? 'Pick a campaign date'
      : dateWhy
        ? `${date} is ${dateWhy} — pick another date`
        : mode === 'template' && !templateId
          ? 'Choose a generic template'
          : !contentOk
            ? 'The main mail needs a subject and a body'
            : noSenders
              ? 'No sender mailbox allocated to you'
              : !chosen.length
                ? 'Generate the personalised mails first'
                : null;
  const canCreate =
    !todo && !meta.isFetching && !!check.data && !check.isFetching && !create.isPending;
  const upcoming = (meta.data?.holidays ?? []).slice(0, 6);
  const pool = useMemo(() => {
    const ss = meta.data?.senders ?? [];
    const per = meta.data?.limits.perSender ?? 50;
    return { n: ss.length, capacity: ss.length * per, left: ss.reduce((t, x) => t + x.room, 0) };
  }, [meta.data]);

  const stageLabel = CONTACT_STAGES.find(([v]) => v === stage)?.[1] ?? stage;
  const extras = [
    category === 'CSR' &&
      outreachTrack &&
      (outreachTrack === 'SKILLING' ? 'Skilling' : 'Placement'),
    attachmentPath.trim() && 'Attachment',
    resend && 'Resend',
  ].filter(Boolean);

  return (
    <PaneShell
      inline={inline}
      bare
      onClose={onClose}
      className={cn(FULLSCREEN_DIALOG, 'gap-3 overflow-y-auto p-4 *:shrink-0')}
      title={<>➕ Create &amp; assign campaign</>}
      description={
        <>
          Tick up to {MAX_SEL} SPOCs, pick the date and the mails, and create. It goes for approval
          before anything is sent.
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="sm"
          variant="outline"
          onClick={() => setShowSettings(v => !v)}
          aria-expanded={showSettings}
        >
          ⚙ Campaign settings {showSettings ? '▴ Hide' : '▾ Show'}
        </Button>
        {!showSettings && (
          <span className="text-xs text-muted-foreground">
            · {stageLabel} · Category: {category} · {date} {time || meta.data?.autoTime} ·{' '}
            {fmtNumber(selected.length)} selected
          </span>
        )}
      </div>

      {showSettings && (
        <>
          <section>
            <SectionHead>Campaign</SectionHead>
            <div className="flex flex-wrap items-start gap-x-4 gap-y-2.5">
              <Field label="Contact Stage" required>
                <select
                  className={CONTROL}
                  value={stage}
                  disabled={!!preset}
                  title={
                    preset
                      ? 'Showing the SPOCs ticked in Saved Templates'
                      : 'Which SPOCs to list: never contacted, or the stage they are at now'
                  }
                  onChange={e => {
                    setStage(e.target.value);
                    resetPick();
                  }}
                >
                  {CONTACT_STAGES.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Campaign Category" required>
                <select
                  className={CONTROL}
                  value={category}
                  onChange={e => {
                    setCategory(e.target.value as AssignCategory);
                    setTemplateId(''); // the templates are per service line
                  }}
                >
                  <option value="CSR">CSR</option>
                  <option value="KaaS">KaaS</option>
                  <option value="TaaS">TaaS</option>
                </select>
              </Field>
              <Field label="Campaign Date" hint="(Mon–Fri)" required>
                <input
                  type="date"
                  className={CONTROL}
                  min={meta.data?.today}
                  value={date}
                  onChange={e => setPickedDate(e.target.value)}
                />
                {dateWhy && (
                  <span className="max-w-44 text-xs text-destructive">
                    {date} is {dateWhy} — pick another day
                  </span>
                )}
              </Field>
              <Field label="Campaign Time" required>
                <input
                  type="time"
                  className={CONTROL}
                  value={time || meta.data?.autoTime || ''}
                  title={`IST. Filled in as the next free slot after the last ${category} campaign that day; a time already taken moves to the next free one`}
                  onChange={e => setTime(e.target.value)}
                />
              </Field>
              <Field label="Template Type" required group>
                <div className="inline-flex h-9 overflow-hidden rounded-md border">
                  {(
                    [
                      ['generic', 'Generic'],
                      ['personal', 'Personalised'],
                    ] as const
                  ).map(([v, l]) => {
                    const on = (mode === 'personal') === (v === 'personal');
                    return (
                      <button
                        key={v}
                        type="button"
                        aria-pressed={on}
                        className={cn(
                          'px-3.5 text-[13px] font-semibold',
                          on ? 'bg-teal-700 text-white' : 'bg-muted/50 hover:bg-muted'
                        )}
                        onClick={() => {
                          if (on) return;
                          setMode(v === 'personal' ? 'personal' : 'template');
                          setTemplateType(v);
                        }}
                      >
                        {l}
                      </button>
                    );
                  })}
                </div>
              </Field>
              {mode !== 'personal' && (
                <Field
                  label="Generic Template"
                  hint="(by service line & BU)"
                  className="min-w-72 flex-1"
                  group
                >
                  <div className="flex gap-2">
                    <select
                      className={cn(CONTROL, 'min-w-0 flex-1')}
                      value={mode === 'manual' ? TYPE_HERE : templateId}
                      onChange={e => {
                        const typed = e.target.value === TYPE_HERE;
                        setMode(typed ? 'manual' : 'template');
                        setTemplateId(typed ? '' : e.target.value);
                      }}
                      aria-label="Generic Template"
                    >
                      <option value="">
                        {meta.isLoading ? 'Loading…' : '-- Select a template --'}
                      </option>
                      <option value={TYPE_HERE}>
                        ✍️ Type the mails here, or fill from a Word / PDF file
                      </option>
                      {(meta.data?.templates ?? []).map(t => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                          {t.category ? ` · ${t.category}` : ''} · {t.stages} mail
                          {t.stages === 1 ? '' : 's'}
                        </option>
                      ))}
                    </select>
                    <Button
                      variant="outline"
                      className="h-9"
                      disabled={!templateId}
                      onClick={showTemplate}
                    >
                      👁 Preview
                    </Button>
                  </div>
                </Field>
              )}
              {mode === 'personal' && (
                <Field label="Personalised Template" hint="(AI)" className="basis-full" group>
                  {category === 'CSR' ? (
                    <InlinePersonalise
                      spocIds={selected.filter(id => !saved[id])}
                      ticked={selected.length}
                    />
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Personalised AI mails are written for CSR only. SPOCs with mails already saved
                      under {category} can still go in.
                    </p>
                  )}
                </Field>
              )}
            </div>
            {mode === 'manual' && (
              <div className="mt-2.5 rounded-md border p-2.5 text-xs">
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
                      Main mail with “Subject:” / “Body:”, then “FOLLOW-UP EMAIL 1:” … 5 (or FM
                      SUBJECT: / FU1 BODY: labels). Word tables are kept.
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
              </div>
            )}
            <button
              type="button"
              className="mt-2 text-xs font-semibold text-primary hover:underline"
              onClick={() => setShowMore(v => !v)}
              aria-expanded={showMore}
            >
              More options {showMore ? '▴ Hide' : '▾ Show'}
              {!showMore && extras.length > 0 && (
                <span className="font-normal text-muted-foreground"> · {extras.join(' · ')}</span>
              )}
            </button>
            {showMore && (
              <div className="mt-1.5 flex flex-wrap items-end gap-x-4 gap-y-2.5">
                {category === 'CSR' && (
                  <Field label="Coverage Track">
                    <select
                      className={CONTROL}
                      value={outreachTrack}
                      onChange={e =>
                        setOutreachTrack(e.target.value as '' | 'SKILLING' | 'PLACEMENT')
                      }
                    >
                      <option value="">None</option>
                      <option value="SKILLING">Skilling</option>
                      <option value="PLACEMENT">Placement</option>
                    </select>
                  </Field>
                )}
                <Field label="Attachment" className="min-w-72">
                  <input
                    className={CONTROL}
                    placeholder="Brochure / deck link or path"
                    title="Sent with the mail"
                    value={attachmentPath}
                    onChange={e => setAttachmentPath(e.target.value)}
                  />
                </Field>
                <Field label="Sender Mailboxes">
                  <select
                    className={CONTROL}
                    value={templateType}
                    title="Which of your mailboxes send this campaign. Follows the Template Type."
                    onChange={e => setTemplateType(e.target.value as 'generic' | 'personal')}
                  >
                    <option value="generic">Generic</option>
                    <option value="personal">Personalised</option>
                  </select>
                </Field>
                <Check
                  checked={resend}
                  onChange={setResend}
                  title="Put SPOCs you mailed in the last 5 days in again (a different sender is used)"
                >
                  Resend to SPOCs mailed in the last {meta.data?.limits.repeatGapDays ?? 5} days
                </Check>
              </div>
            )}
          </section>

          <section>
            <SectionHead>Filters</SectionHead>
            <div className="flex flex-wrap items-end gap-x-4 gap-y-2.5">
              <Field label="Client Category">
                <select
                  className={CONTROL}
                  value={fCat}
                  onChange={e => {
                    setFCat(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All categories</option>
                  {cats.map(c => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="CSR Figure">
                <select
                  className={CONTROL}
                  value={fCsr}
                  title="Clients with or without a CSR spend figure"
                  onChange={e => {
                    setFCsr(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Any</option>
                  <option value="1">Has a CSR figure</option>
                  <option value="0">No CSR figure</option>
                </select>
              </Field>
              <Check
                checked={fTpl}
                onChange={on => {
                  setFTpl(on);
                  setPage(1);
                }}
              >
                Only SPOCs with a saved template
              </Check>
              {!preset && (
                <Check
                  checked={stacksOnly}
                  onChange={on => {
                    setStacksOnly(on);
                    resetPick();
                  }}
                  title={
                    category === 'TaaS'
                      ? 'Only SPOCs whose client has both a Tech Stack report and a Job Stack report'
                      : 'Only SPOCs whose client has both a Tech Stack report and Training Programs'
                  }
                >
                  {category === 'TaaS'
                    ? 'Clients having Tech & Job Stack'
                    : 'Clients having Tech Stack & Training Programs'}
                </Check>
              )}
              <Button size="sm" className={cn(PICK_BTN, 'mb-0.5')} onClick={clearFilters}>
                Clear filters
              </Button>
            </div>
          </section>
        </>
      )}

      {/* CASPA .cc-actionbar: pick on the left, go on the right */}
      <div className="rounded-lg border bg-muted/50 px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
            Select
          </span>
          {[25, 50].map(n => (
            <Button
              key={n}
              size="sm"
              className={PICK_BTN}
              onClick={() => autoPick(n)}
              disabled={!shown.length || loadingRest || check.isFetching}
              title={`Auto-select ${n} SPOCs: clients Giga to Small, highest designation first`}
            >
              Auto {n}
            </Button>
          ))}
          <Button
            size="sm"
            className={PICK_BTN}
            onClick={() => pickMany(pagePickable)}
            disabled={!pagePickable.length || check.isFetching}
          >
            This page
          </Button>
          <Button
            size="sm"
            className={PICK_BTN}
            onClick={() => pickMany(shown.filter(r => !isBlocked(r.id)).map(r => r.id))}
            disabled={!shown.length || loadingRest || check.isFetching}
          >
            All filtered
          </Button>
          <Button
            size="sm"
            className={PICK_BTN}
            onClick={() => {
              setSel(new Set());
              setNote('');
            }}
            disabled={!sel.size}
          >
            Clear
          </Button>
          <Check
            checked={inclUsed}
            onChange={setInclUsed}
            title="Off: Auto 25 / 50 skip SPOCs whose mails were already generated (saved in the Templates tab). Tick it to pick them again."
          >
            Include SPOCs already used for a template
          </Check>
          <span
            className={cn(
              'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
              withSaved
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                : 'bg-muted text-muted-foreground'
            )}
          >
            {fmtNumber(withSaved)} of {fmtNumber(selected.length)} selected have a saved template
          </span>
          <span className="ml-auto flex items-center gap-3">
            <span className="text-[13px] text-muted-foreground">
              Selected <b className="text-base text-foreground">{fmtNumber(selected.length)}</b>
            </span>
            <Button size="sm" variant="outline" onClick={() => setShowHistory(true)}>
              📜 History
            </Button>
            <Button
              size="sm"
              className={GO_BTN}
              disabled={!canCreate}
              title={
                todo ?? `Create the campaign with ${chosen.length} SPOCs and send it for approval`
              }
              onClick={() => create.mutate()}
            >
              {create.isPending ? 'Creating…' : '📣 Create & Assign Campaign'}
            </Button>
          </span>
        </div>
        {(note || droppedBlocked > 0 || selected.length > 0) && (
          <p className="mt-1.5 text-muted-foreground">
            {[
              note,
              droppedBlocked > 0 &&
                `${droppedBlocked} ticked but blocked for this date — not taken`,
              selected.length > chosen.length &&
                chosen.length > 0 &&
                `${selected.length - chosen.length} without saved mails are left out until you generate them`,
            ]
              .filter(Boolean)
              .join(' · ')}
            {selected.length > 0 && todo && (
              <b className="font-semibold text-amber-700 dark:text-amber-400">
                {note || droppedBlocked > 0 ? ' · ' : ''}
                {todo}
              </b>
            )}
          </p>
        )}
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

      {/* ℹ Sender pool & schedule info (E5 — CASPA ccInfoBox: get_sender_pool_status + campaign_meta) */}
      <div className="space-y-1.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="font-semibold text-primary hover:underline"
            onClick={() => setShowInfo(v => !v)}
            aria-expanded={showInfo}
          >
            ℹ Sender pool &amp; schedule info {showInfo ? '▴ Hide' : '▾ Show'}
          </button>
          <span className={noSenders ? 'text-destructive' : 'text-muted-foreground'}>
            {noSenders
              ? `· ⚠ No sender mailbox allocated to you for B2B / ${category} / ${templateType === 'personal' ? 'Personalised' : 'Generic'}`
              : meta.data
                ? `· ${fmtNumber(pool.left)} of ${fmtNumber(pool.capacity)} sends left on ${date}`
                : '· Checking sender pool…'}
          </span>
          {canHolidays && showInfo && (
            <Button size="sm" variant="outline" className="h-7" onClick={() => setShowBoxes(true)}>
              📮 Sender mailboxes
            </Button>
          )}
        </div>
        {showInfo && (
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

      <div className="text-xs">
        {preset ? 'SPOCs picked in Templates' : `${stageLabel} SPOCs`}:{' '}
        <b>{list.isLoading ? '…' : fmtNumber(filtered ? shown.length : total)}</b>
        {filtered && ` after filters (of ${fmtNumber(rows.length)} loaded)`}
        {!filtered &&
          !loadingRest &&
          total > rows.length &&
          ` · first ${fmtNumber(rows.length)} loaded`}
        {check.data && !check.isFetching && ` · ${fmtNumber(check.data.ok)} can go in`}
        {(loadingRest || check.isFetching) && (
          <span className="text-muted-foreground">
            {loadingRest ? ' · loading more…' : ' · checking who can go in…'}
          </span>
        )}
        {rest.isError && (
          <span className="text-destructive"> · could not load the rest of the list</span>
        )}
        {check.isError && (
          <span className="text-destructive"> · could not check who can go in</span>
        )}
      </div>

      <div className="crm-box">
        <div className="crm-scroll" style={{ '--crm-scroll-h': '60vh' } as CSSProperties}>
          <table className="crm-sheet">
            <thead>
              <tr>
                <th className="w-8">
                  <input
                    type="checkbox"
                    aria-label="Select every row on this page"
                    title="Select every row on this page"
                    disabled={!pagePickable.length}
                    checked={pagePickable.length > 0 && pageTicked === pagePickable.length}
                    ref={el => {
                      if (el) el.indeterminate = pageTicked > 0 && pageTicked < pagePickable.length;
                    }}
                    onChange={e => {
                      if (e.target.checked) pickMany([...new Set([...selected, ...pagePickable])]);
                      else {
                        const off = new Set(pagePickable);
                        setSel(s => new Set([...s].filter(id => !off.has(id))));
                      }
                    }}
                  />
                </th>
                {HEADS.map(h => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(list.isLoading || list.isError || !shown.length) && (
                <tr>
                  <td colSpan={HEADS.length + 1} className="py-6 text-center text-muted-foreground">
                    {list.isLoading
                      ? 'Loading SPOCs…'
                      : list.isError
                        ? `Could not load SPOCs: ${toApiError(list.error).message}`
                        : `No ${stageLabel} SPOCs ${filtered ? 'match these filters' : 'for the current filters'}`}
                  </td>
                </tr>
              )}
              {pageRows.map((r, i) => {
                const why = isBlocked(r.id) ? blocks[r.id] : null;
                const name = [r.firstName, r.lastName].filter(Boolean).join(' ');
                const c = r.client;
                return (
                  <tr key={r.id} className={why ? 'opacity-60' : undefined}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Select ${name}`}
                        checked={sel.has(r.id) && !why}
                        disabled={!!why}
                        title={why ?? undefined}
                        onChange={e => toggle(r.id, e.target.checked)}
                      />
                    </td>
                    <td className="text-muted-foreground">{offset + i + 1}</td>
                    <td className="min-w-48">
                      <Link
                        href={`/clients/${c.id}`}
                        target="_blank"
                        className="font-semibold text-primary hover:underline"
                      >
                        {c.name}
                      </Link>
                    </td>
                    <td>{r.erp || '—'}</td>
                    <td>{c.company?.industry?.label ?? '—'}</td>
                    <td>{c.company?.category?.label ?? '—'}</td>
                    <td className="whitespace-nowrap">{moneyCell(c.csr?.authorisedCategory)}</td>
                    <td className="whitespace-nowrap">{moneyCell(c.csr?.itExpenses)}</td>
                    <td>{c.locations?.[0]?.state ?? '—'}</td>
                    <td className="whitespace-nowrap">{crore(c.csr?.latestSpentRs)}</td>
                    <td className="min-w-40">
                      <Link
                        href={`/spocs/${r.id}`}
                        target="_blank"
                        className="font-semibold hover:underline"
                      >
                        {name}
                      </Link>
                      {why && <div className="text-[11px] text-destructive">{why}</div>}
                    </td>
                    <td className="min-w-40">{r.designation ?? '—'}</td>
                    <td className="whitespace-nowrap">
                      {[r.addedBy?.firstName, r.addedBy?.lastName].filter(Boolean).join(' ') || '—'}
                    </td>
                    <td>{[r.city, r.state].filter(Boolean).join(', ') || '—'}</td>
                    <td>{r.email ?? '—'}</td>
                    <td className="whitespace-nowrap">{r.phone ?? '—'}</td>
                    <td className="whitespace-nowrap">
                      {saved[r.id] ? (
                        <button
                          type="button"
                          className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                          title="View the saved mails"
                          onClick={() => setViewSaved(saved[r.id]!)}
                        >
                          ✓ saved 📄
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {shown.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span>
            Showing {fmtNumber(offset + 1)} to {fmtNumber(offset + pageRows.length)} of{' '}
            {fmtNumber(shown.length)} SPOCs
          </span>
          <label className="inline-flex items-center gap-1.5">
            Rows
            <select
              className="h-7 rounded-md border bg-background px-1"
              value={size}
              onChange={e => {
                setSize(Number(e.target.value));
                setPage(1);
              }}
            >
              {PAGE_SIZES.map(n => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <span className="ml-auto flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={cur <= 1}
              onClick={() => setPage(cur - 1)}
            >
              ← Previous
            </Button>
            Page {cur} of {pages}
            <Button
              size="sm"
              variant="outline"
              disabled={cur >= pages}
              onClick={() => setPage(cur + 1)}
            >
              Next →
            </Button>
          </span>
        </div>
      )}

      {showBoxes && <SenderMailboxesDialog onClose={() => setShowBoxes(false)} />}
      {showHistory && <CampaignHistoryDialog onClose={() => setShowHistory(false)} />}
      {viewSaved && <SavedTemplateView id={viewSaved} onClose={() => setViewSaved(null)} />}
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
