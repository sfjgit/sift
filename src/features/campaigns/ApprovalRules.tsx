// File: ApprovalRules.tsx
// Path: src/features/campaigns/ApprovalRules.tsx
//
// ⚙ Who approves (admins): level 1 / 4 per creator, level 3 and the sales-person level per service line, the B2G chain.
// Opened from the Campaign Approvals board.

'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { UserPicker } from '@/components/pickers/pickers';
import { campaignApprovalsApi } from '@/lib/api/endpoints';
import type { ApprovalBuRule, ApprovalRules } from '@/types/campaignApprovals';

/** BG16 / BG17 / BG18 — CASPA's B2G lists: its own 4 levels, who may create, pass over after N minutes */
function BuRuleEditor({
  rule,
  names,
  onChange,
}: {
  rule: ApprovalBuRule | null;
  names: Record<string, string>;
  onChange: (r: ApprovalBuRule | null) => void;
}) {
  const blank: ApprovalBuRule = {
    businessUnit: 'B2G',
    peers: {},
    l2UserId: null,
    l3UserId: null,
    l4UserId: null,
    creatorIds: [],
    escalateMinutes: 30,
  };
  const upd = (patch: Partial<ApprovalBuRule>) => onChange({ ...(rule ?? blank), ...patch });
  const peers = Object.entries(rule?.peers ?? {});
  const level = (label: string, key: 'l2UserId' | 'l3UserId' | 'l4UserId', hint: string) => (
    <label className="space-y-0.5 text-xs">
      <span className="font-medium">{label}</span>
      <UserPicker
        value={rule?.[key] ?? null}
        clearable
        placeholder={hint}
        selectedLabel={rule?.[key] ? names[rule[key]] : undefined}
        onChange={v => upd({ [key]: v })}
      />
    </label>
  );
  return (
    <div className="space-y-2 rounded-lg border border-indigo-200 p-3">
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input
          type="checkbox"
          checked={!!rule}
          onChange={e => onChange(e.target.checked ? blank : null)}
        />
        B2G campaigns have their own chain
      </label>
      <p className="text-xs text-muted-foreground">
        A campaign whose SPOCs are all B2G follows this instead: level 1 the creator&apos;s peer,
        level 2 a fixed manager (no sales-person level), level 3 sales head, level 4 final.
      </p>
      {rule && (
        <>
          <div className="grid gap-2 sm:grid-cols-3">
            {level('Level 2 — manager', 'l2UserId', 'none (skipped)')}
            {level('Level 3 — sales head', 'l3UserId', 'none (skipped)')}
            {level('Level 4 — final', 'l4UserId', 'the creator’s level 4')}
          </div>
          <div className="space-y-1 text-xs">
            <div className="font-medium">Level 1 — each creator&apos;s peer</div>
            {peers.map(([creator, peer], i) => (
              <div key={i} className="flex items-center gap-2">
                <UserPicker
                  value={creator}
                  selectedLabel={names[creator]}
                  onChange={v => {
                    if (!v) return;
                    const next = Object.fromEntries(
                      peers.map(([c, p], j) => (j === i ? [v, p] : [c, p]))
                    );
                    upd({ peers: next });
                  }}
                />
                <span>→</span>
                <UserPicker
                  value={peer}
                  selectedLabel={names[peer]}
                  onChange={v => v && upd({ peers: { ...rule.peers, [creator]: v } })}
                />
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() =>
                    upd({ peers: Object.fromEntries(peers.filter((_, j) => j !== i)) })
                  }
                >
                  ✕
                </Button>
              </div>
            ))}
            <AddPair onAdd={(c, p) => upd({ peers: { ...rule.peers, [c]: p } })} />
          </div>
          <div className="space-y-1 text-xs">
            <div className="font-medium">
              Who may start B2G campaigns{' '}
              <span className="font-normal text-muted-foreground">(nobody listed = anyone)</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {rule.creatorIds.map(id => (
                <span key={id} className="rounded-full border px-2 py-0.5">
                  {names[id] ?? id.slice(0, 8)}{' '}
                  <button
                    type="button"
                    className="text-muted-foreground"
                    onClick={() => upd({ creatorIds: rule.creatorIds.filter(x => x !== id) })}
                  >
                    ✕
                  </button>
                </span>
              ))}
              <div className="min-w-48">
                <UserPicker
                  value={null}
                  placeholder="add a creator…"
                  onChange={v =>
                    v &&
                    !rule.creatorIds.includes(v) &&
                    upd({ creatorIds: [...rule.creatorIds, v] })
                  }
                />
              </div>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs">
            Pass an approver over after
            <Input
              type="number"
              min={0}
              className="h-7 w-20 text-xs"
              value={rule.escalateMinutes}
              onChange={e => upd({ escalateMinutes: Math.max(0, Number(e.target.value) || 0) })}
            />
            minutes idle (0 = never; the last level is never passed over)
          </label>
        </>
      )}
    </div>
  );
}

function AddPair({ onAdd }: { onAdd: (creator: string, peer: string) => void }) {
  const [c, setC] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-2">
      <UserPicker value={c} placeholder="creator…" onChange={v => setC(v)} />
      <span>→</span>
      <UserPicker
        value={null}
        placeholder="their peer (level 1)…"
        onChange={v => {
          if (c && v) {
            onAdd(c, v);
            setC(null);
          }
        }}
      />
    </div>
  );
}

export function ApprovalRulesDialog({ onClose }: { onClose: () => void }) {
  const q = useQuery({
    queryKey: ['campaign-approvals', 'rules'],
    queryFn: () => campaignApprovalsApi.rules(),
  });
  const [draft, setDraft] = useState<Omit<ApprovalRules, 'names'> | null>(null);
  const [bu, setBu] = useState<ApprovalBuRule | null | undefined>(undefined);
  const buNow = bu === undefined ? (q.data?.buRules?.[0] ?? null) : bu;
  const d = draft ?? (q.data ? { chains: q.data.chains, lines: q.data.lines } : null);
  const names = q.data?.names ?? {};
  const lines = (['CSR', 'KaaS', 'TaaS'] as const).map(
    sl =>
      d?.lines.find(l => l.serviceLine === sl) ?? {
        serviceLine: sl,
        l3UserId: null,
        salesLevel: false,
      }
  );
  const set = (x: Omit<ApprovalRules, 'names'>) => setDraft(x);
  const save = async () => {
    if (!d) return;
    try {
      await campaignApprovalsApi.saveRules({
        chains: d.chains,
        lines,
        buRules: buNow ? [buNow] : [],
      });
      toast.success('Saved — applies to campaigns submitted from now on');
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Save failed');
    }
  };
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Who approves</DialogTitle>
          <DialogDescription>
            Level 1 and level 4 per creator (the row without a creator is everyone else); level 3
            and the sales-person level (level 2) per service line. A level whose approver is the
            creator passes by itself.
          </DialogDescription>
        </DialogHeader>
        {!d ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="space-y-4">
            <div className="crm-box">
              <table className="crm-sheet">
                <thead>
                  <tr>
                    <th>Creator</th>
                    <th>Level 1</th>
                    <th>Level 4 (final)</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {d.chains.map((c, i) => {
                    const upd = (patch: Partial<(typeof d.chains)[number]>) =>
                      set({
                        ...d,
                        chains: d.chains.map((x, j) => (j === i ? { ...x, ...patch } : x)),
                      });
                    return (
                      <tr key={i}>
                        <td className="min-w-48">
                          {c.creatorId === null &&
                          i === d.chains.findIndex(x => x.creatorId === null) ? (
                            <span className="text-muted-foreground">Everyone else</span>
                          ) : (
                            <UserPicker
                              value={c.creatorId}
                              selectedLabel={c.creatorId ? names[c.creatorId] : undefined}
                              onChange={v => upd({ creatorId: v })}
                            />
                          )}
                        </td>
                        <td className="min-w-48">
                          <UserPicker
                            value={c.l1UserId}
                            clearable
                            placeholder="none (skipped)"
                            selectedLabel={c.l1UserId ? names[c.l1UserId] : undefined}
                            onChange={v => upd({ l1UserId: v })}
                          />
                        </td>
                        <td className="min-w-48">
                          <UserPicker
                            value={c.l4UserId}
                            selectedLabel={names[c.l4UserId]}
                            onChange={v => v && upd({ l4UserId: v })}
                          />
                        </td>
                        <td>
                          <button
                            type="button"
                            className="text-xs text-red-700 hover:underline"
                            onClick={() =>
                              set({ ...d, chains: d.chains.filter((_, j) => j !== i) })
                            }
                          >
                            remove
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                set({
                  ...d,
                  chains: [
                    ...d.chains,
                    { creatorId: null, l1UserId: null, l4UserId: d.chains[0]?.l4UserId ?? '' },
                  ],
                })
              }
            >
              + Add a creator
            </Button>
            <div className="crm-box">
              <table className="crm-sheet">
                <thead>
                  <tr>
                    <th>Service line</th>
                    <th>Level 3</th>
                    <th>Sales-person level (L2)</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map(l => {
                    const upd = (patch: Partial<typeof l>) =>
                      set({
                        ...d,
                        lines: lines.map(x =>
                          x.serviceLine === l.serviceLine ? { ...x, ...patch } : x
                        ),
                      });
                    return (
                      <tr key={l.serviceLine}>
                        <td className="font-medium">{l.serviceLine}</td>
                        <td className="min-w-48">
                          <UserPicker
                            value={l.l3UserId}
                            clearable
                            placeholder="none (skipped)"
                            selectedLabel={l.l3UserId ? names[l.l3UserId] : undefined}
                            onChange={v => upd({ l3UserId: v })}
                          />
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            checked={l.salesLevel}
                            onChange={e => upd({ salesLevel: e.target.checked })}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <BuRuleEditor rule={buNow} names={names} onChange={setBu} />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button onClick={save} disabled={d.chains.some(c => !c.l4UserId)}>
                Save
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
