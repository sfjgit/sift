// File: page.tsx
// Path: src/app/(app)/replies/page.tsx
//
// 💬 Replies: the inbox itself is features/replies/RepliesInbox (also a pop-up in the 🤖 Bot Room).

'use client';

import { useSearchParams } from 'next/navigation';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { RepliesInbox } from '@/features/replies/RepliesInbox';

export default function Page() {
  const v = useSearchParams().get('status');
  const status = v === 'answerable' || v === 'queued' || v === 'done' || v === 'all' ? v : 'open';
  return (
    <RequirePermission perm="spocs.read">
      <RepliesInbox start={{ status }} />
    </RequirePermission>
  );
}
