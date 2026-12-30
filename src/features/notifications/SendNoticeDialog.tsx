// File: SendNoticeDialog.tsx
// Path: src/features/notifications/SendNoticeDialog.tsx
//
// Send a notice (notices.send — managers and admins). To: some people, my team (who reports
// to me / whose lead I am), a role, or everyone. "Must read" makes it the pop-up nobody can
// skip at their next login. A notice can carry a link (N3, 26 Dec): a page of the app — paste its
// address or pick a client — or a web address; addresses typed in the message become links too.

'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Link2, Megaphone } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Segmented } from '@/components/ui/segmented';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { ClientPicker, UserMultiPicker } from '@/components/pickers/pickers';
import { notificationKeys } from '@/hooks/queries';
import { notificationsApi, rolesApi } from '@/lib/api/endpoints';
import { toApiError } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { isExternal, linkLabel, toLink } from '@/lib/links';
import type { NoticeInput } from '@/types/org';

type To = NoticeInput['to']['kind'];

export function SendNoticeDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const qc = useQueryClient();
  const [to, setTo] = useState<To>('team');
  const [userIds, setUserIds] = useState<string[]>([]);
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState(false);
  const [linkRaw, setLinkRaw] = useState('');
  const [clientId, setClientId] = useState('');
  const [busy, setBusy] = useState(false);
  const link = toLink(linkRaw);
  const badLink = !!linkRaw.trim() && !link;
  const roles = useQuery({
    queryKey: ['roles', 'for-notice'],
    queryFn: () => rolesApi.list({ limit: 100, page: 1 }),
    enabled: open && to === 'role',
  });

  const reset = () => {
    setTitle('');
    setBody('');
    setPriority(false);
    setLinkRaw('');
    setClientId('');
    setUserIds([]);
    setRoleIds([]);
  };

  const missing = !title.trim()
    ? 'a title'
    : to === 'people' && !userIds.length
      ? 'who gets it'
      : to === 'role' && !roleIds.length
        ? 'a role'
        : badLink
          ? 'a working link (a page of the app, or https://…) — or clear it'
          : null;

  const send = async () => {
    if (missing) return toast.error(`Add ${missing}.`);
    const target: NoticeInput['to'] =
      to === 'people'
        ? { kind: 'people', userIds }
        : to === 'role'
          ? { kind: 'role', roleIds }
          : { kind: to };
    setBusy(true);
    try {
      const r = await notificationsApi.sendNotice({
        title: title.trim(),
        ...(body.trim() && { body: body.trim() }),
        ...(link && { link }),
        priority,
        to: target,
      });
      toast.success(
        `Sent to ${r.sent} ${r.sent === 1 ? 'person' : 'people'}${priority ? ' — they must read it at their next login' : ''}`
      );
      void qc.invalidateQueries({ queryKey: notificationKeys.all });
      reset();
      onOpenChange(false);
    } catch (e) {
      toast.error(toApiError(e).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Megaphone className="size-4 text-primary" /> Send a notice
          </DialogTitle>
          <DialogDescription>
            It lands in their notifications. Must-read notices open at their next login and stay
            until they press “Got it”.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>To</Label>
            <Segmented<To>
              value={to}
              onChange={setTo}
              options={[
                { value: 'team', label: 'My team' },
                { value: 'people', label: 'People' },
                { value: 'role', label: 'A role' },
                { value: 'everyone', label: 'Everyone' },
              ]}
            />
            {to === 'team' && (
              <p className="text-xs text-muted-foreground">
                Everyone who reports to you, or whose team lead you are.
              </p>
            )}
            {to === 'people' && (
              <UserMultiPicker
                value={userIds}
                labels={labels}
                onChange={(ids, l) => {
                  setUserIds(ids);
                  setLabels(l);
                }}
                placeholder="Pick people…"
              />
            )}
            {to === 'role' && (
              <div className="flex flex-wrap gap-1.5">
                {(roles.data?.data ?? []).map(r => {
                  const on = roleIds.includes(r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() =>
                        setRoleIds(ids => (on ? ids.filter(x => x !== r.id) : [...ids, r.id]))
                      }
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-[13px]',
                        on
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'hover:border-primary/40 hover:bg-muted'
                      )}
                    >
                      {r.name}
                    </button>
                  );
                })}
                {roles.isLoading && (
                  <span className="text-xs text-muted-foreground">Loading roles…</span>
                )}
              </div>
            )}
            {to === 'everyone' && (
              <p className="text-xs text-muted-foreground">Every active person in the app.</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notice-title">Title</Label>
            <Input
              id="notice-title"
              value={title}
              maxLength={140}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. New pricing for KaaS from 1 January"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notice-body">Message (optional)</Label>
            <Textarea
              id="notice-body"
              rows={5}
              maxLength={2000}
              value={body}
              onChange={e => setBody(e.target.value)}
              placeholder="What they need to know or do."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notice-link" className="flex items-center gap-1.5">
              <Link2 className="size-3.5 text-muted-foreground" /> Link (optional)
            </Label>
            <div className="flex flex-wrap gap-2">
              <Input
                id="notice-link"
                value={linkRaw}
                maxLength={500}
                onChange={e => {
                  setLinkRaw(e.target.value);
                  setClientId('');
                }}
                placeholder="Paste a page of the app, or a web address"
                aria-invalid={badLink || undefined}
                className="min-w-56 flex-1"
              />
              <ClientPicker
                value={clientId}
                onChange={v => {
                  setClientId(v ?? '');
                  setLinkRaw(v ? `/clients/${v}` : '');
                }}
                placeholder="or pick a client"
                clearable
                className="w-48"
              />
            </div>
            <p className={cn('text-xs', badLink ? 'text-destructive' : 'text-muted-foreground')}>
              {badLink ? (
                'That isn’t a link. Copy the address of a page in the app, or a web address starting with https://'
              ) : link ? (
                <span className="inline-flex items-center gap-1">
                  {isExternal(link) && <ExternalLink className="size-3" />}
                  They get an <b className="font-semibold">Open</b> button →{' '}
                  {isExternal(link) ? linkRaw.trim() : linkLabel(link)}
                </span>
              ) : (
                'They get an Open button that takes them straight there. Addresses typed in the message become links too.'
              )}
            </p>
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-[:checked]:border-warning/50 has-[:checked]:bg-warning/5">
            <Switch checked={priority} onCheckedChange={setPriority} className="mt-0.5" />
            <span>
              <span className="block text-[14px] font-medium">Must read</span>
              <span className="block text-xs text-muted-foreground">
                Opens at their next login and can’t be closed until they press “Got it”. Use it for
                what truly matters — if everything is must-read, nothing is.
              </span>
            </span>
          </label>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => void send()} disabled={busy}>
            <Megaphone /> {priority ? 'Send must-read' : 'Send'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
