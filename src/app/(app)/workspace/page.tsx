// File: page.tsx
// Path: src/app/(app)/workspace/page.tsx
//
// The workspace became the dashboard (23 Dec 2026) and lives at /dashboard. Old links,
// bookmarks and shared filtered views still come here: send them on with every filter kept.

import { redirect } from 'next/navigation';

export default async function WorkspaceRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams))
    for (const one of Array.isArray(v) ? v : v === undefined ? [] : [v]) qs.append(k, one);
  const q = qs.toString();
  redirect(q ? `/dashboard?${q}` : '/dashboard');
}
