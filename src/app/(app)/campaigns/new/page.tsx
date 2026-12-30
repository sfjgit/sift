// File: page.tsx
// Path: src/app/(app)/campaigns/new/page.tsx
//
// The old "New campaign" form is gone (30 Dec): campaigns are made in 📣 Campaigns › Create Campaign, which
// sends them for approval. Old links and bookmarks land there, with the client / ticked SPOCs they carried.

import { redirect } from 'next/navigation';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams))
    (Array.isArray(v) ? v : [v]).forEach(x => x !== undefined && q.append(k, x));
  q.set('tab', 'create');
  redirect(`/campaigns?${q}`);
}
