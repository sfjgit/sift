// File: TemplatePreview.tsx
// Path: src/features/campaigns/TemplatePreview.tsx
//
// CASPA's template viewer (tplPreviewOverlay / renderTemplatePreview): a tab per stage — First Contact,
// Follow-up 1–5 — the subject, and the body rendered as the mail is sent, inside a sandboxed frame
// (the template's HTML/CSS can't touch the CRM; scripts never run). Plain text shows as text.
// Opened from a template, a campaign, or one SPOC's mail in a campaign (📄, ?api=campaign_content).

'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FileText } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Segmented } from '@/components/ui/segmented';
import { Spinner } from '@/components/common/states';
import { api } from '@/lib/api/client';

export interface PreviewStage {
  stage?: string;
  label: string;
  subject?: string | null;
  body?: string | null;
}

export const STAGE_LABEL: Record<string, string> = {
  FRESH: 'First Contact',
  FU1: 'Follow-up 1',
  FU2: 'Follow-up 2',
  FU3: 'Follow-up 3',
  FU4: 'Follow-up 4',
  FU5: 'Follow-up 5',
};

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
  );

/** CASPA's frame document: the body as the mail client shows it */
export const mailDoc = (raw: string) => {
  const html = !raw.trim()
    ? '<p style="color:#888;font-family:sans-serif">No content</p>'
    : /<[a-z][\s\S]*>/i.test(raw)
      ? raw
      : `<pre style="white-space:pre-wrap;font-family:sans-serif;font-size:14px">${esc(raw)}</pre>`;
  return `<!doctype html><meta charset="utf-8"><body style="margin:16px;font-family:Arial,sans-serif;font-size:14px;color:#222">${html}</body>`;
};

export function MailFrame({ body, className }: { body: string; className?: string }) {
  return (
    <iframe
      title="Mail body"
      sandbox=""
      srcDoc={mailDoc(body)}
      className={className ?? 'h-[55vh] w-full rounded border bg-white'}
    />
  );
}

/** stage tabs + subject + rendered body */
export function TemplateStages({
  stages,
  action,
}: {
  stages: PreviewStage[];
  /** something to do with the mail on screen, beside its subject */
  action?: (stage: PreviewStage) => React.ReactNode;
}) {
  const [tab, setTab] = useState(0);
  const st = stages[Math.min(tab, stages.length - 1)];
  if (!st) return <p className="text-sm text-muted-foreground">No template content recorded.</p>;
  return (
    <div className="space-y-2">
      {stages.length > 1 && (
        <Segmented
          value={String(tab)}
          onChange={v => setTab(Number(v))}
          options={stages.map((s, i) => ({ value: String(i), label: s.label }))}
        />
      )}
      <div className="flex items-center gap-2 rounded border bg-surface px-3 py-2 text-sm">
        <p className="flex-1">
          <span className="mr-2 text-xs font-semibold text-muted-foreground uppercase">
            Subject
          </span>
          {st.subject?.trim() ? (
            <b>{st.subject}</b>
          ) : (
            <span className="text-muted-foreground">No subject</span>
          )}
        </p>
        {action?.(st)}
      </div>
      <MailFrame body={st.body ?? ''} />
    </div>
  );
}

export function TemplatePreviewDialog({
  title,
  meta,
  stages,
  loading,
  error,
  onClose,
  footer,
  action,
}: {
  title: string;
  meta?: string;
  stages: PreviewStage[];
  loading?: boolean;
  error?: string | null;
  onClose: () => void;
  footer?: React.ReactNode;
  action?: (stage: PreviewStage) => React.ReactNode;
}) {
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{meta || 'Template preview'}</DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : error ? (
          <p className="text-sm text-destructive">Could not load: {error}</p>
        ) : (
          <TemplateStages stages={stages} action={action} />
        )}
        {footer}
      </DialogContent>
    </Dialog>
  );
}

interface CampaignContent {
  campaign: { id: string; name: string; channel: string };
  spoc: { id: string; name: string; email: string | null } | null;
  templateName: string | null;
  templateType: string | null;
  source: 'spoc' | 'campaign' | 'template' | '';
  stages: PreviewStage[];
  /** BG21: this SPOC's own fresh mail — reviewed before it goes */
  review?: {
    status: string | null;
    by: string | null;
    at: string | null;
    canReview: boolean;
  } | null;
}
const SOURCE: Record<string, string> = {
  spoc: 'as it went to this SPOC',
  campaign: 'the campaign’s text',
  template: 'from the template library',
};

/** one campaign's mail — for one SPOC when given (CASPA openCampaignTemplate) */
export function MailContentDialog({
  campaignId,
  spocId,
  onClose,
}: {
  campaignId: string;
  spocId?: string | null;
  onClose: () => void;
}) {
  const q = useQuery({
    queryKey: ['campaign-content', campaignId, spocId ?? ''],
    queryFn: () =>
      api.get<CampaignContent>(`/campaigns/${campaignId}/content`, {
        spocId: spocId || undefined,
      }),
  });
  const d = q.data;
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  // BG21 — CASPA campaign_template_review: approve this SPOC's fresh mail, or reject it (cleared; it is not sent)
  const review = async (action: 'approve' | 'reject') => {
    if (!spocId) return;
    setBusy(true);
    try {
      await api.post(`/campaigns/${campaignId}/fresh-review`, { spocId, action });
      toast.success(
        action === 'approve' ? 'Fresh mail approved' : 'Fresh mail rejected — it will not be sent'
      );
      await qc.invalidateQueries({ queryKey: ['campaign-content', campaignId, spocId] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };
  const rv = d?.review;
  const footer = rv ? (
    <div className="flex flex-wrap items-center gap-2 border-t pt-2 text-xs">
      <span className="font-medium">Fresh mail review:</span>
      <span
        className={
          rv.status === 'approved'
            ? 'text-emerald-700'
            : rv.status === 'rejected'
              ? 'text-red-700'
              : 'text-muted-foreground'
        }
      >
        {rv.status === 'approved'
          ? 'approved'
          : rv.status === 'rejected'
            ? 'rejected — cleared, not sent'
            : 'not reviewed yet'}
        {rv.by ? ` · ${rv.by}` : ''}
        {rv.at ? ` · ${new Date(rv.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}` : ''}
      </span>
      {rv.canReview && rv.status !== 'rejected' && (
        <span className="ml-auto flex gap-1.5">
          {rv.status !== 'approved' && (
            <Button size="xs" disabled={busy} onClick={() => void review('approve')}>
              Approve fresh mail
            </Button>
          )}
          <Button
            size="xs"
            variant="destructive"
            disabled={busy}
            onClick={() => void review('reject')}
          >
            Reject (clears it)
          </Button>
        </span>
      )}
      {!rv.canReview && <span className="ml-auto text-muted-foreground">already sent</span>}
    </div>
  ) : null;
  const meta = d
    ? [
        d.campaign.name,
        d.templateType ? `Type: ${d.templateType}` : '',
        SOURCE[d.source] ?? '',
        d.spoc?.email ? `To ${d.spoc.email}` : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : '';
  return (
    <TemplatePreviewDialog
      title={
        d
          ? [d.spoc?.name, d.templateName ?? 'Mail content'].filter(Boolean).join(' · ')
          : 'Mail content'
      }
      meta={d && !d.stages.length ? 'No template content recorded for this campaign' : meta}
      stages={d?.stages ?? []}
      loading={q.isLoading}
      error={q.isError ? (q.error as Error)?.message || 'error' : null}
      onClose={onClose}
      footer={footer}
    />
  );
}

/** CASPA's 📄 beside a campaign: the mail content for that SPOC */
export function MailContentButton({
  campaignId,
  spocId,
}: {
  campaignId: string;
  spocId?: string | null;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={e => {
          e.stopPropagation();
          setOpen(true);
        }}
        title="View template / mail content"
        className="ml-1 inline-flex align-middle text-muted-foreground hover:text-primary"
      >
        <FileText className="size-3.5" />
      </button>
      {open && (
        <MailContentDialog
          campaignId={campaignId}
          spocId={spocId ?? null}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
