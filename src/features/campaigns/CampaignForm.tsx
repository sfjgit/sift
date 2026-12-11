// File: CampaignForm.tsx
// Path: src/features/campaigns/CampaignForm.tsx
//
// Build a campaign: name, channel, which mail (Fresh / FU1–5), the audience (a SPOC filter),
// the subject + body template, and when it runs. The audience is a SAVED FILTER — the actual
// recipients are resolved by the CRM when n8n pulls, so it is always current. We never send from
// here; n8n does. The live count reassures you the filter matches real, contactable people.

'use client';

import { useMemo, useState } from 'react';
import { Loader2, Send, Users } from 'lucide-react';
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
import { spocsApi } from '@/lib/api/endpoints';
import type { CampaignChannel, CampaignInput, CampaignStage } from '@/types/campaigns';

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
  onSubmit,
}: {
  busy?: boolean;
  /** seeded by "New campaign for these" from the dashboard's current slice */
  initialBu?: string;
  initialSl?: string;
  onSubmit: (body: CampaignInput) => void;
}) {
  const [name, setName] = useState('');
  const [channel, setChannel] = useState<CampaignChannel>('EMAIL');
  const [stage, setStage] = useState<CampaignStage>('FRESH');
  const [buId, setBuId] = useState<string[]>(initialBu ? [initialBu] : []);
  const [slId, setSlId] = useState<string[]>(initialSl ? [initialSl] : []);
  const [leadStage, setLeadStage] = useState<string | null>(null);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [when, setWhen] = useState('');

  const bus = useMasters('business-units').data ?? [];
  const sls = useMasters('service-lines').data ?? [];

  // the audience filter, in the shape the backend's audienceWhere() reads
  const audience = useMemo(
    () => ({
      ...(buId.length && { businessUnitId: buId }),
      ...(slId.length && { serviceLineId: slId }),
      ...(leadStage && { leadStage }),
    }),
    [buId, slId, leadStage]
  );

  // live count — reassurance the filter matches real, contactable people
  const count = useQuery({
    queryKey: ['campaign-audience', channel, buId, slId, leadStage],
    queryFn: () =>
      spocsApi.list({
        ...(buId.length ? { businessUnitId: buId.join(',') } : {}),
        ...(slId.length ? { serviceLineId: slId.join(',') } : {}),
        ...(leadStage ? { leadStage } : {}),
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
    if (!body.trim()) {
      toast.error('Write the message');
      return null;
    }
    if (channel === 'EMAIL' && !subject.trim()) {
      toast.error('Email needs a subject');
      return null;
    }
    return {
      name: name.trim(),
      channel,
      stage,
      audience,
      subject: channel === 'EMAIL' ? subject.trim() : null,
      body: body.trim(),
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
        <Field label="Which mail">
          <Combobox
            value={stage}
            onChange={v => v && setStage(v as CampaignStage)}
            options={STAGES}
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

      <FormHeading hint="Use {{firstName}}, {{lastName}} and {{client}} — the CRM fills them per person.">
        Message
      </FormHeading>
      {channel === 'EMAIL' && (
        <Field label="Subject" htmlFor="c-sub" required>
          <Input
            id="c-sub"
            value={subject}
            onChange={e => setSubject(e.target.value)}
            placeholder="Partnering with {{client}} on skilling"
          />
        </Field>
      )}
      <Field label="Message" htmlFor="c-body" required>
        <Textarea
          id="c-body"
          rows={8}
          value={body}
          onChange={e => setBody(e.target.value)}
          placeholder="Hi {{firstName}}, …"
        />
      </Field>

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
