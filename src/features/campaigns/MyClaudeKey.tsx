// File: MyClaudeKey.tsx
// Path: src/features/campaigns/MyClaudeKey.tsx
//
// F1 — 🔑 My Claude key (CASPA ptpl_key): your own Claude API key. Personalised mails are written only with
// each person's own key (CASPA 3 Dec: the shared server key is never used for them). The key is never shown again — only sk-ant-...wxyz.

'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
import { api, toApiError } from '@/lib/api/client';

interface KeyState {
  hasOwn: boolean;
  masked: string;
  savedAt: string | null;
  hasShared: boolean;
  message: string;
}

export function MyClaudeKeyDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['me', 'ai-key'],
    queryFn: () => api.get<KeyState>('/me/ai-key'),
  });
  const [key, setKey] = useState('');
  const done = (s: KeyState) => {
    qc.setQueryData(['me', 'ai-key'], s);
    if (s.message) toast.success(s.message);
  };
  const fail = (e: unknown) => toast.error(toApiError(e).message);
  const save = useMutation({
    mutationFn: () => api.put<KeyState>('/me/ai-key', { key: key.trim() }),
    onSuccess: s => {
      setKey('');
      done(s);
    },
    onError: fail,
  });
  const del = useMutation({
    mutationFn: () => api.delete<KeyState>('/me/ai-key'),
    onSuccess: done,
    onError: fail,
  });
  const test = useMutation({
    mutationFn: () => api.post<KeyState>('/me/ai-key/test'),
    onSuccess: done,
    onError: fail,
  });
  const s = q.data;
  const busy = save.isPending || del.isPending || test.isPending;

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>🔑 My Claude key</DialogTitle>
          <DialogDescription>
            Personalised mails are written only with your own Claude key — the shared one is never
            used for them. The key is stored sealed and is never shown again — only its first and
            last characters.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <p>
            {q.isLoading
              ? 'Loading…'
              : s?.hasOwn
                ? `Your key: ${s.masked}`
                : 'No key of your own yet — personalised mails can’t be written until you add one.'}
          </p>
          <div className="flex gap-2">
            <Input
              type="password"
              autoComplete="off"
              placeholder="sk-ant-…"
              value={key}
              onChange={e => setKey(e.target.value)}
              aria-label="Claude API key"
            />
            <Button
              disabled={busy || !key.trim().startsWith('sk-ant-')}
              onClick={() => save.mutate()}
            >
              Save
            </Button>
          </div>
          {s?.hasOwn && (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={busy} onClick={() => test.mutate()}>
                {test.isPending ? 'Testing…' : 'Test key'}
              </Button>
              <Button variant="outline" size="sm" disabled={busy} onClick={() => del.mutate()}>
                Remove my key
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
