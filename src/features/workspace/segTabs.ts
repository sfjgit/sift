// File: segTabs.ts
// Path: src/features/workspace/segTabs.ts
//
// The dashboard's tabs, also on the Campaigns window (CASPA segTabs / campSegTabs, 16 Dec 2026):
//   All · IT · Non-IT · IT-Expenses · Implementor · Donor      an industry / CSR role: the `segment` filter
//   SPSU · CPSU · Skilling                                     B2G clients by department category: the business
//                                                              unit B2G + the "Sub category" filter
// CASPA keeps every tab on screen: a B2G tab switches the business unit to B2G, an industry tab picked on B2G
// switches it back to B2B, and "Priority designations" (a B2B default) does not follow to B2G.
// withTab() is the one rule: the numbers on the tabs, the click and the Campaigns window all use it.

import { useQuery } from '@tanstack/react-query';
import { useMasters } from '@/hooks/queries';
import { spocsApi } from '@/lib/api/endpoints';

export const DEP_TABS = ['SPSU', 'CPSU', 'Skilling'] as const;
export type DepTab = (typeof DEP_TABS)[number];
export const isDepTab = (v: string): v is DepTab => (DEP_TABS as readonly string[]).includes(v);

/** the designation filter's "Priority designations (P1–P4)" */
const PRIORITY = '__priority__';

type Params = Record<string, unknown>;
export type TabUnits = { b2g?: string; b2b?: string };

const list = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(String) : v ? String(v).split(',') : [];
const csv = (v: string[]) => (v.length ? v.join(',') : undefined);
const onB2g = (p: Params, u: TabUnits) => !!u.b2g && list(p.businessUnitId).join() === u.b2g;

/** the tab these list parameters are on: '' = All */
export function tabOf(p: Params, u: TabUnits): string {
  if (p.segment) return String(p.segment);
  const sub = list(p.subCategory);
  return onB2g(p, u) && sub.length === 1 && isDepTab(sub[0]!) ? sub[0]! : '';
}

/** the same list parameters on another tab; every other filter stays */
export function withTab(p: Params, tab: string, u: TabUnits, priorityDefault = false): Params {
  const was = onB2g(p, u);
  const rest = list(p.subCategory).filter(v => !isDepTab(v));
  if (isDepTab(tab))
    return {
      ...p,
      segment: undefined,
      businessUnitId: u.b2g,
      subCategory: tab,
      ...(!was && { desig: csv(list(p.desig).filter(d => d !== PRIORITY)) }),
    };
  const out: Params = { ...p, segment: tab || undefined, subCategory: csv(rest) };
  if (!tab || !was) return out;
  return {
    ...out,
    businessUnitId: u.b2b,
    ...(priorityDefault && !list(p.desig).length && { desig: PRIORITY }),
  };
}

/** what a click writes into the dashboard's address */
export function tabPatch(p: Params, tab: string, u: TabUnits, priorityDefault = false) {
  const n = withTab(p, tab, u, priorityDefault);
  return {
    seg: String(n.segment ?? ''),
    bu: list(n.businessUnitId)[0] ?? null,
    subCategory: list(n.subCategory),
    desig: list(n.desig),
  };
}

export function useTabUnits(): TabUnits {
  const bus = useMasters('business-units').data ?? [];
  const id = (code: string) => bus.find(b => b.code === code || b.name === code)?.id;
  return { b2g: id('B2G'), b2b: id('B2B') };
}

/** which B2G tabs this person gets and the SPOCs behind each under these filters */
export function useDepTabs(p: Params, u: TabUnits, enabled = true) {
  // any of the tabs gives the parameters they share: the server leaves the tab itself out
  const params = { ...withTab(p, DEP_TABS[0], u), subCategory: undefined };
  return useQuery({
    queryKey: ['spocs', 'dep-tabs', params],
    queryFn: () => spocsApi.depTabs(params),
    enabled: enabled && !!u.b2g,
    placeholderData: prev => prev,
  });
}
