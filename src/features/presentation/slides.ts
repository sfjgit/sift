// File: slides.ts
// Path: src/features/presentation/slides.ts
//
// What the presentation walks through. The CONTENT is not written here — it is read from
// appStatus.ts (the same data /docs uses), so a slide is never out of date with the app: close
// a gap, update appStatus, and the deck says so the next time it is opened.

import { AREAS, CASPA_PARITY, type Status } from '@/content/appStatus';

export interface AreaSlide {
  id: string;
  title: string;
  done: number;
  total: number;
  /** the pages a viewer can open to see it working */
  links: { label: string; href: string }[];
  features: { title: string; description: string; status: Status; where?: string }[];
}

/**
 * `where` in appStatus is prose for a human — "/clients → Stats", "/clients/[id]",
 * "/clients, /pipeline-runs", "every table". It is NOT a route. Turning it into one matters:
 * `<Link href="/clients/[id]">` THROWS in the app router ("Dynamic href … is not supported"),
 * which took the whole deck down on the client-page and spoc-page slides.
 *
 * So: split the prose apart, keep the path, cut it off at the first dynamic segment (a detail
 * page's list is the thing you can actually open in the room), and drop anything that is not a
 * plain route. A slide would rather show no link than a dead one in front of the CEO.
 */
export function routesFrom(where: string | undefined): string[] {
  if (!where) return [];
  const out: string[] = [];
  for (const chunk of where.split(',')) {
    const path = chunk.split('\u2192')[0]?.trim() ?? '';
    if (!path.startsWith('/')) continue;
    const kept: string[] = [];
    for (const seg of path.split('/').filter(Boolean)) {
      if (seg.startsWith('[')) break; // /clients/[id] -> /clients
      kept.push(seg);
    }
    const route = `/${kept.join('/')}`;
    if (kept.length && /^\/[a-z0-9/-]+$/.test(route)) out.push(route);
  }
  return out;
}

/** the areas worth presenting — the ones with something finished in them */
export function areaSlides(): AreaSlide[] {
  return AREAS.map(a => {
    const done = a.features.filter(f => f.status === 'done').length;
    const links: { label: string; href: string }[] = [];
    const seen = new Set<string>();
    for (const f of a.features) {
      for (const href of routesFrom(f.where)) {
        if (seen.has(href)) continue;
        seen.add(href);
        links.push({ label: href, href });
      }
    }
    return {
      id: a.id,
      title: a.title,
      done,
      total: a.features.length,
      links: links.slice(0, 6),
      features: a.features,
    };
  }).filter(a => a.done > 0);
}

/** how much of CASPA we have replaced, counted from the parity tables */
export function caspaScore() {
  const rows = CASPA_PARITY.flatMap(p => p.rows);
  const done = rows.filter(r => r.status === 'done').length;
  const partial = rows.filter(r => r.status === 'partial').length;
  return { done, partial, notStarted: rows.length - done - partial, total: rows.length };
}

/** every feature across the app, by status — the headline progress number */
export function featureScore() {
  const all = AREAS.flatMap(a => a.features);
  const done = all.filter(f => f.status === 'done').length;
  const partial = all.filter(f => f.status === 'partial').length;
  return { done, partial, notStarted: all.length - done - partial, total: all.length };
}
