// File: WaRules.tsx
// Path: src/features/campaigns/WaRules.tsx
//
// G12 — CASPA's WhatsApp rules per dashboard (whatsapp_health_dashboard.php > Settings > Dashboards, 16–17 Dec 2026).
// sift has one working screen, so one rule set per company (GET/PUT /wa-campaigns/rules, outreach.manage):
//   which WhatsApp parts are on · people the rules never apply to · people with no WhatsApp at all ·
//   ▶ Send Now limits: most contacts in one click, messages not offered, Sunday, hours (India time).
// Everything is ON until an admin switches a part off. The server refuses what is off; useWaRulesMine() lets every
// screen hide it too.

'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { SectionHead } from '@/components/caspa/kit';
import { Button } from '@/components/ui/button';
import { MultiCombobox } from '@/components/pickers/MultiCombobox';
import { toApiError } from '@/lib/api/client';
import { waCampaignsApi } from '@/lib/api/endpoints';
import type { WaPart, WaRules } from '@/types/whatsapp';

/** what is off for ME (every WhatsApp screen hides those parts) */
export function useWaRulesMine() {
  return useQuery({
    queryKey: ['wa-campaigns', 'rules', 'mine'],
    queryFn: waCampaignsApi.rulesMine,
    staleTime: 60_000,
  });
}

export const WA_PART_LABEL: Record<WaPart, string> = {
  status: 'WhatsApp Status',
  meet: '📅 Calendly Meetings',
  create: 'WA Create Campaign (📅 Schedule)',
  send: '▶ Send Now',
  templates: 'WA Templates',
  report: 'WhatsApp Report',
  waem: '📧 Email → WhatsApp',
  botroom: '🤖 Bot Room',
  approvals: '✅ WhatsApp Approvals',
};

export function WaRulesPane() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['wa-campaigns', 'rules', 'all'], queryFn: waCampaignsApi.rules });
  const [edit, setEdit] = useState<WaRules | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  if (q.isLoading) return <p className="text-muted-foreground">Loading…</p>;
  if (q.isError) return <p className="text-destructive">{toApiError(q.error).message}</p>;
  const d = q.data!;
  const r = edit ?? d.rules;
  const set = (p: Partial<WaRules>) => {
    setEdit({ ...r, ...p });
    setMsg('');
  };
  const users = d.users.map(u => ({ value: u.id, label: u.name }));
  async function save() {
    setBusy(true);
    try {
      await waCampaignsApi.saveRules(r);
      setEdit(null);
      setMsg('Saved — it applies at once.');
      await qc.invalidateQueries({ queryKey: ['wa-campaigns', 'rules'] });
    } catch (e) {
      setMsg(toApiError(e).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-4">
      <p className="text-muted-foreground">
        ⚙️ WhatsApp rules for everyone — everything is on until you switch a part off. The server
        refuses what is off; the screens hide it.
      </p>
      <section>
        <SectionHead>WhatsApp parts</SectionHead>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-1">
          {d.parts.map(p => (
            <label key={p} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={!r.off.includes(p)}
                onChange={e =>
                  set({ off: e.target.checked ? r.off.filter(x => x !== p) : [...r.off, p] })
                }
              />
              {WA_PART_LABEL[p]}
              {r.off.includes(p) && <span className="text-[10px] text-destructive">off</span>}
            </label>
          ))}
        </div>
      </section>
      <section className="grid gap-3 md:grid-cols-2">
        <div>
          <SectionHead>Full access</SectionHead>
          <p className="mb-1 text-[11px] text-muted-foreground">
            The rules never apply to these people.
          </p>
          <MultiCombobox
            value={r.full}
            onChange={full => set({ full, none: r.none.filter(x => !full.includes(x)) })}
            options={users}
            placeholder="Nobody"
          />
        </div>
        <div>
          <SectionHead>No WhatsApp</SectionHead>
          <p className="mb-1 text-[11px] text-muted-foreground">
            These people see and send no WhatsApp at all.
          </p>
          <MultiCombobox
            value={r.none}
            onChange={none => set({ none, full: r.full.filter(x => !none.includes(x)) })}
            options={users}
            placeholder="Nobody"
          />
        </div>
      </section>
      <section>
        <SectionHead>▶ Send Now limits</SectionHead>
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-muted-foreground">
              Most contacts in one Send (0 = no limit)
            </span>
            <input
              type="number"
              min={0}
              max={100000}
              className="h-7 w-28 rounded border bg-background px-2"
              value={r.maxClick}
              onChange={e =>
                set({ maxClick: Math.max(0, Math.min(100000, Number(e.target.value) || 0)) })
              }
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-muted-foreground">Allowed from (India time)</span>
            <input
              type="time"
              className="h-7 rounded border bg-background px-2"
              value={r.sendFrom}
              onChange={e => set({ sendFrom: e.target.value || '00:00' })}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-muted-foreground">to</span>
            <input
              type="time"
              className="h-7 rounded border bg-background px-2"
              value={r.sendTo}
              onChange={e => set({ sendTo: e.target.value || '23:59' })}
            />
          </label>
          <label className="flex items-center gap-2 pb-1">
            <input
              type="checkbox"
              checked={r.sunday}
              onChange={e => set({ sunday: e.target.checked })}
            />
            Sends on Sunday
          </label>
        </div>
        <div className="mt-2">
          <span className="text-[11px] text-muted-foreground">Messages not offered</span>
          <MultiCombobox
            value={r.hideMsgs}
            onChange={hideMsgs => set({ hideMsgs })}
            options={d.messages.map(m => ({
              value: m.id,
              label: m.name,
              hint: m.serviceLine ?? undefined,
            }))}
            placeholder="Every approved message is offered"
          />
        </div>
      </section>
      <div className="flex items-center gap-2">
        <Button size="sm" disabled={busy || !edit} onClick={save}>
          Save rules
        </Button>
        {edit && (
          <Button size="sm" variant="ghost" onClick={() => setEdit(null)}>
            Undo changes
          </Button>
        )}
        {msg && <span className="text-muted-foreground">{msg}</span>}
      </div>
    </div>
  );
}
