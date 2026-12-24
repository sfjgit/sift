// File: index.ts
// Path: src/content/manual/index.ts
//
// Every manual entry in sidebar order. A page's lock (perm / anyPerm / superAdmin) and icon come
// from src/config/navigation.ts when the entry doesn't set its own, so the manual and the
// sidebar never disagree about who can open a page.

import { Compass, FileText, type LucideIcon } from 'lucide-react';
import { FOOTER_NAV, NAV_SECTIONS, type NavItem, type NavSection } from '@/config/navigation';
import { ACCOUNTS_PAGES } from './pagesAccounts';
import { ADMIN_PAGES } from './pagesAdmin';
import { HOME_PAGES } from './pagesHome';
import { SALES_PAGES } from './pagesSales';
import type { ManualPage } from './types';

export type { ManualControl, ManualHowTo, ManualPage } from './types';

export interface ManualEntry extends ManualPage {
  /** anchor id: "/clients/[id]" → "clients-id" */
  slug: string;
  icon: LucideIcon;
  tone: NonNullable<NavSection['tone']>;
}

const NAV_ITEMS: { item: NavItem; section: NavSection | null; order: number }[] = [
  ...NAV_SECTIONS.flatMap(section => section.items.map(item => ({ item, section }))),
  ...FOOTER_NAV.map(item => ({ item, section: null })),
].map((x, order) => ({ ...x, order }));

/** the sidebar entry a page hangs from: exact href, else the longest parent ("/clients/[id]" → "/clients") */
const navFor = (route: string) =>
  NAV_ITEMS.filter(n => route === n.item.href || route.startsWith(`${n.item.href}/`)).sort(
    (a, b) => b.item.href.length - a.item.href.length
  )[0];

export const slugOf = (route: string) =>
  route === '*'
    ? 'everywhere'
    : route
        .replace(/^\//, '')
        .replace(/\[([^\]]+)\]/g, '$1')
        .replace(/[^a-z0-9]+/gi, '-');

export const MANUAL: ManualEntry[] = [
  ...HOME_PAGES,
  ...ACCOUNTS_PAGES,
  ...SALES_PAGES,
  ...ADMIN_PAGES,
]
  .map(p => {
    const nav = navFor(p.route);
    const locked = p.perm || p.anyPerm || p.superAdmin;
    return {
      entry: {
        ...p,
        perm: locked ? p.perm : nav?.item.perm,
        anyPerm: locked ? p.anyPerm : nav?.item.anyPerm,
        superAdmin: locked ? p.superAdmin : nav?.item.superAdmin,
        slug: slugOf(p.route),
        icon: p.route === '*' ? Compass : (nav?.item.icon ?? FileText),
        tone: nav?.section?.tone ?? 'slate',
      } satisfies ManualEntry,
      // "Everywhere" first; sub-pages right after their parent
      order: p.route === '*' ? -1 : (nav?.order ?? 999),
      depth: p.route.split('/').length,
    };
  })
  .sort((a, b) => a.order - b.order || a.depth - b.depth)
  .map(x => x.entry);

/** the manual entry for a path: the most specific route that matches */
export function manualFor(pathname: string): ManualEntry | null {
  const toRe = (route: string) =>
    new RegExp(`^${route.replace(/\[[^\]]+\]/g, '(?!new$)[^/]+')}/?$`);
  return (
    MANUAL.filter(m => m.route !== '*' && toRe(m.route).test(pathname)).sort(
      (a, b) => b.route.length - a.route.length
    )[0] ?? null
  );
}
