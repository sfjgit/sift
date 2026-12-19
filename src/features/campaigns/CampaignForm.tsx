// File: CampaignForm.tsx
// Path: src/features/campaigns/CampaignForm.tsx
//
// Build a campaign: name, channel, the audience (a SPOC filter), and THE WHOLE SEQUENCE —
// Fresh + FU1..FU5 — written together, usually by picking a reusable template. That is how
// CASPA works: one campaign is the whole follow-up chain, not one mail. The audience is a SAVED FILTER — the actual
// recipients are resolved by the CRM when n8n pulls, so it is always current. We never send from
// here; n8n does. The live count reassures you the filter matches real, contactable people.

'use client';

import { useMemo, useState } from 'react';
import { Eye, Loader2, Send, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Segmented } from '@/components/ui/segmented';
import { Field } from '@/components/forms/fields';
import { FormCanvas, FormHeading } from '@/components/forms/FormCanvas';
import { Combobox } from '@/components/pickers/Combobox';
import { MultiCombobox } from '@/components/pickers/MultiCombobox';
import { useMasters } from '@/hooks/queries';
import { cn } from '@/lib/utils';
import { campaignsApi, spocsApi } from '@/lib/api/endpoints';
import { STAGE_LABEL, TemplatePreviewDialog } from './TemplatePreview';
import type {
  CampaignChannel,
  CampaignInput,
  CampaignStage,
  CampaignTemplate,
} from '@/types/campaigns';

const STAGES: { value: CampaignStage; label: string }[] = [
  { value: 'FRESH', label: 'Fresh' },
  { value: 'FU1', label: 'FU 1' },
  { value: 'FU2', label: 'FU 2' },
  { value: 'FU3', label: 'FU 3' },
  { value: 'FU4', label: 'FU 4' },
  { value: 'FU5', label: 'FU 5' },
];

export function CampaignForm({
  busy,
  initialBu,
  initialSl,
  initialSpocIds,
  onSubmit,
}: {
  busy?: boolean;
  /** seeded by "New campaign for these" from the dashboard's current slice */
  initialBu?: string;
  initialSl?: string;
  /** handed over from the workspace: run this for exactly these ticked people */
  initialSpocIds?: string[];
  onSubmit: (body: CampaignInput) => void;
}) {
  const [name, setName] = useState('');
  const [channel, setChannel] = useState<CampaignChannel>('EMAIL');
  const [templateId, setTemplateId] = useState<string | null>(null);
  /** the sequence being written: { FRESH: {subject, body}, FU1: {...}, … } */
  const [msgs, setMsgs] = useState<Record<string, { subject: string; body: string }>>({
    FRESH: { subject: '', body: '' },
  });
  const [openStage, setOpenStage] = useState<CampaignStage>('FRESH');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [buId, setBuId] = useState<string[]>(initialBu ? [initialBu] : []);
  const [slId, setSlId] = useState<string[]>(initialSl ? [initialSl] : []);
  const [leadStage, setLeadStage] = useState<string | null>(null);
  const [when, setWhen] = useState('');
  // the ticked list from the workspace. Dropping it widens the campaign back to the filter,
  // which is a decision worth being able to make — and to see.
  const [spocIds, setSpocIds] = useState<string[]>(initialSpocIds ?? []);

  const bus = useMasters('business-units').data ?? [];
  const sls = useMasters('service-lines').data ?? [];
  const templates = useQuery({
    queryKey: ['campaign-templates'],
    queryFn: () => campaignsApi.templates(),
    staleTime: 60_000,
  });

  /** picking a template COPIES its text in — editing the template later never changes this */
  const applyTemplate = (id: string | null) => {
    setTemplateId(id);
    const t = templates.data?.find((x: CampaignTemplate) => x.id === id);
    if (!t) return;
    const next: Record<string, { subject: string; body: string }> = {};
    for (const m of t.messages) next[m.stage] = { subject: m.subject ?? '', body: m.body };
    if (!next.FRESH) next.FRESH = { subject: '', body: '' };
    setMsgs(next);
    setOpenStage('FRESH');
  };

  // the audience filter, in the shape the backend's audienceWhere() reads
  const audience = useMemo(
    () => ({
      ...(buId.length && { businessUnitId: buId }),
      ...(slId.length && { serviceLineId: slId }),
      ...(leadStage && { leadStage }),
      ...(spocIds.length && { spocIds }),
    }),
    [buId, slId, leadStage, spocIds]
  );

  // live count — reassurance the filter matches real, contactable people
  const count = useQuery({
    queryKey: ['campaign-audience', channel, buId, slId, leadStage, spocIds],
    queryFn: () =>
      spocsApi.list({
        ...(buId.length ? { businessUnitId: buId.join(',') } : {}),
        ...(slId.length ? { serviceLineId: slId.join(',') } : {}),
        ...(leadStage ? { leadStage } : {}),
        ...(spocIds.length ? { ids: spocIds.join(',') } : {}),
        approvalStatus: 'APPROVED',
        has: channel === 'WHATSAPP' ? 'phone' : 'email',
        limit: 1,
        page: 1,
      }),
    staleTime: 10_000,
  });
  const audienceSize = count.data?.meta?.total ?? 0;

  const build = (): CampaignInput | null => {
    if (!name.trim()) {
      toast.error('Name the campaign');
      return null;
    }
    // a stage counts as written only if it has a body; blanks are simply not part of the sequence
    const written = STAGES.map(s => s.value)
      .filter(st => msgs[st]?.body?.trim())
      .map(st => ({
        stage: st,
        subject: channel === 'EMAIL' ? msgs[st].subject.trim() || null : null,
        body: msgs[st].body.trim(),
      }));
    if (!written.length) {
      toast.error('Write at least the Fresh message');
      return null;
    }
    if (!written.some(m => m.stage === 'FRESH')) {
      toast.error('The sequence needs a Fresh message');
      return null;
    }
    if (channel === 'EMAIL' && written.some(m => !m.subject)) {
      toast.error('Every email stage needs a subject');
      return null;
    }
    return {
      name: name.trim(),
      channel,
      audience,
      messages: written,
      templateId,
      scheduledAt: when ? new Date(when).toISOString() : null,
    };
  };

  return (
    <FormCanvas width="wide" className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Campaign name" htmlFor="c-name" required className="sm:col-span-2">
          <Input
            id="c-name"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="CSR fresh outreach — Dec"
          />
        </Field>
        <Field label="Channel">
          <Segmented
            value={channel}
            onChange={setChannel}
            options={[
              { value: 'EMAIL', label: 'Email' },
              { value: 'WHATSAPP', label: 'WhatsApp' },
            ]}
          />
        </Field>
        <Field label="Start from a template" hint="Copies its text in; you can edit after">
          <Combobox
            value={templateId}
            onChange={applyTemplate}
            clearable
            placeholder="Write from scratch"
            options={(templates.data ?? []).map(t => ({
              value: t.id,
              label: t.name,
              hint: `${t.messages.length} stage${t.messages.length === 1 ? '' : 's'}`,
            }))}
          />
        </Field>
      </div>

      <FormHeading hint="Only approved SPOCs with the right contact are included; the list is resolved fresh when it runs.">
        Audience
      </FormHeading>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Business unit">
          <MultiCombobox
            value={buId}
            onChange={setBuId}
            options={bus.filter(b => b.isActive).map(b => ({ value: b.id, label: b.name }))}
          />
        </Field>
        <Field label="Service line">
          <MultiCombobox
            value={slId}
            onChange={setSlId}
            options={sls.filter(s => s.isActive).map(s => ({ value: s.id, label: s.name }))}
          />
        </Field>
        <Field label="Lead stage">
          <Combobox
            value={leadStage}
            onChange={setLeadStage}
            clearable
            options={[
              { value: 'MQL', label: 'MQL only' },
              { value: 'SQL', label: 'SQL only' },
            ]}
            placeholder="Any"
          />
        </Field>
      </div>
      <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
        <Users className="size-4" />
        {count.isFetching
          ? 'Counting…'
          : `${audienceSize.toLocaleString('en-IN')} SPOCs match`}{' '}
        with {channel === 'WHATSAPP' ? 'a mobile' : 'an email'} right now.
      </p>

      {/* handed over from the workspace. Say so plainly, and say what is being dropped: of the
          rows you ticked, only the approved ones with a usable address can actually be sent to. */}
      {spocIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
          <Users className="size-4 text-primary" />
          <span>
            Running for the <strong>{spocIds.length.toLocaleString('en-IN')}</strong> SPOCs you
            ticked in the workspace
            {!count.isFetching && audienceSize < spocIds.length && (
              <span className="text-muted-foreground">
                {' '}
                — {(spocIds.length - audienceSize).toLocaleString('en-IN')} of them cannot be sent
                to (not approved, or no {channel === 'WHATSAPP' ? 'mobile' : 'email'})
              </span>
            )}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto"
            onClick={() => setSpocIds([])}
          >
            Use the filter instead
          </Button>
        </div>
      )}

      <FormHeading hint="Fresh goes first; the follow-ups go out later, same campaign. Use {{firstName}}, {{lastName}} and {{client}} — the CRM fills them per person.">
        The sequence
      </FormHeading>
      <div className="flex flex-wrap gap-1.5">
        {STAGES.map(st => {
          const written = !!msgs[st.value]?.body?.trim();
          return (
            <button
              key={st.value}
              type="button"
              onClick={() => {
                setMsgs(m => (m[st.value] ? m : { ...m, [st.value]: { subject: '', body: '' } }));
                setOpenStage(st.value);
              }}
              className={cn(
                'rounded-md border px-2.5 py-1 text-[13px] font-medium transition-colors',
                openStage === st.value
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-input hover:bg-muted',
                written && openStage !== st.value && 'text-foreground'
              )}
            >
              {st.label}
              {written && <span className="ml-1 text-success">•</span>}
            </button>
          );
        })}
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="ml-auto h-7"
          disabled={!STAGES.some(st => msgs[st.value]?.body?.trim())}
          onClick={() => setPreviewOpen(true)}
          title="See every stage rendered as the mail is sent"
        >
          <Eye /> Preview
        </Button>
      </div>
      {previewOpen && (
        <TemplatePreviewDialog
          title={name.trim() || 'Campaign preview'}
          meta={`${channel === 'EMAIL' ? 'Email' : 'WhatsApp'} · as it will be sent ({{firstName}}, {{lastName}}, {{client}} are filled per person)`}
          stages={STAGES.filter(st => msgs[st.value]?.body?.trim()).map(st => ({
            label: STAGE_LABEL[st.value] ?? st.label,
            subject: channel === 'EMAIL' ? msgs[st.value]!.subject : null,
            body: msgs[st.value]!.body,
          }))}
          onClose={() => setPreviewOpen(false)}
        />
      )}

      {channel === 'EMAIL' && (
        <Field label={`${STAGES.find(s => s.value === openStage)?.label} subject`} htmlFor="c-sub">
          <Input
            id="c-sub"
            value={msgs[openStage]?.subject ?? ''}
            onChange={e =>
              setMsgs(m => ({
                ...m,
                [openStage]: {
                  ...(m[openStage] ?? { subject: '', body: '' }),
                  subject: e.target.value,
                },
              }))
            }
            placeholder="Partnering with {{client}} on skilling"
          />
        </Field>
      )}
      <Field label={`${STAGES.find(s => s.value === openStage)?.label} message`} htmlFor="c-body">
        <Textarea
          id="c-body"
          rows={8}
          value={msgs[openStage]?.body ?? ''}
          onChange={e =>
            setMsgs(m => ({
              ...m,
              [openStage]: { ...(m[openStage] ?? { subject: '', body: '' }), body: e.target.value },
            }))
          }
          placeholder="Hi {{firstName}}, …"
        />
      </Field>
      <p className="text-xs text-muted-foreground">
        Leave a follow-up blank to leave it out of the sequence.
      </p>

      <FormHeading>When it runs</FormHeading>
      <Field label="Schedule for" hint="Leave blank to save as a draft; n8n runs it at this time.">
        <Input type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} />
      </Field>

      <div className="flex items-center justify-end gap-2 border-t pt-3">
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            const b = build();
            if (b) onSubmit({ ...b, status: 'DRAFT' });
          }}
        >
          Save draft
        </Button>
        <Button
          disabled={busy}
          onClick={() => {
            const b = build();
            if (!b) return;
            if (!b.scheduledAt) {
              toast.error('Pick a time to schedule it, or save as draft');
              return;
            }
            onSubmit({ ...b, status: 'SCHEDULED' });
          }}
        >
          {busy ? <Loader2 className="animate-spin" /> : <Send />}
          Schedule
        </Button>
      </div>
    </FormCanvas>
  );
}
