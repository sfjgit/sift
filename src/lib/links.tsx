// File: links.tsx
// Path: src/lib/links.tsx
//
// Links inside notices (N3, 26 Dec 2026): a notice can carry one link ("Open"), and web / app
// addresses typed in its message become clickable. A link is either a page of this app
// (/clients/…) or a web address (https://…) — the server refuses anything else.

'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

/** true for a web address (opens in a new tab); app pages start with "/" */
export const isExternal = (href: string) => /^https?:\/\//i.test(href);

/**
 * What a person pastes → what we store. An address of this app (copied from the address bar)
 * becomes its path, so it opens here and not as a web page; "www.x.com" gets https://.
 * Returns '' for something that isn't a link.
 */
export function toLink(raw: string): string {
  const v = raw.trim();
  if (!v) return '';
  if (/^\/(?!\/)\S*$/.test(v)) return v;
  if (/^www\.\S+$/i.test(v)) return `https://${v}`;
  if (/^https?:\/\/\S+$/i.test(v)) {
    try {
      const u = new URL(v);
      if (typeof window !== 'undefined' && u.origin === window.location.origin)
        return `${u.pathname}${u.search}${u.hash}` || '/';
    } catch {
      return '';
    }
    return v;
  }
  return '';
}

/** go there: app pages in place, web addresses in a new tab */
export function openHref(push: (href: string) => void, href: string) {
  if (isExternal(href)) window.open(href, '_blank', 'noopener,noreferrer');
  else push(href);
}

/** web addresses and app paths in plain text → links (everything else stays text) */
const LINK_RE = /(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"]|(?<=^|\s)\/[a-z][\w\-/?=&%.#]*[\w/=#-])/gi;

export function Linkified({ text, newTab = false }: { text: string; newTab?: boolean }) {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK_RE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const href = m[0];
    const cls = 'font-medium text-primary underline underline-offset-2 hover:no-underline';
    out.push(
      isExternal(href) || newTab ? (
        <a key={at} href={href} target="_blank" rel="noopener noreferrer" className={cls}>
          {href}
        </a>
      ) : (
        <Link key={at} href={href} className={cls}>
          {href}
        </Link>
      )
    );
    last = at + href.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

/** a short readable form of a link, for a button or a hint */
export const linkLabel = (href: string) => {
  if (!isExternal(href)) return href.length > 48 ? `${href.slice(0, 47)}…` : href;
  try {
    const u = new URL(href);
    return u.hostname.replace(/^www\./, '') + (u.pathname.length > 1 ? u.pathname : '');
  } catch {
    return href;
  }
};
