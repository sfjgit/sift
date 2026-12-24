// File: capabilities.ts
// Path: src/features/manual/capabilities.ts
//
// "What can I do?" in plain words, read live from the signed-in user's permissions — the same
// map the backend checks, so the manual never promises something the server will refuse.

import {
  MODULES,
  type ModuleKey,
  type PermissionKey,
  type PermissionScope,
} from '@/config/permissions';

/** whose records a scoped grant covers, as a reader would say it */
export const SCOPE_PLAIN: Record<PermissionScope, string> = {
  OWN: 'only your own',
  TEAM: 'yours and your team’s',
  REPORTING: 'yours and your direct reports’',
  REPORTING_LINE: 'your whole reporting line’s',
  DEPARTMENT: 'your department’s',
  BU: 'your business units’',
  ALL: 'everyone’s',
  ASSIGNED_CLIENTS: 'the clients assigned to you',
};

export interface Capability {
  key: PermissionKey;
  label: string;
  /** plain words for whose records, when the grant is scoped */
  scope: string | null;
  /** defined but not switched on anywhere yet */
  reserved: boolean;
}

export interface ModuleCapabilities {
  module: ModuleKey;
  label: string;
  group: string;
  description: string;
  can: Capability[];
  cannot: Capability[];
}

const GROUP_ORDER = ['CRM', 'Insights', 'Administration'];

type Action = { label: string; scoped: boolean; reserved?: true };

export function capabilitiesFor(
  can: (k: PermissionKey) => boolean,
  scopeOf: (k: PermissionKey) => PermissionScope | null
): ModuleCapabilities[] {
  return (Object.keys(MODULES) as ModuleKey[])
    .map(mod => {
      const m = MODULES[mod] as {
        label: string;
        group: string;
        order: number;
        description: string;
        actions: Record<string, Action>;
      };
      const caps = Object.entries(m.actions).map(([action, a]) => {
        const key = `${mod}.${action}` as PermissionKey;
        const s = a.scoped ? scopeOf(key) : null;
        return {
          granted: can(key),
          cap: {
            key,
            label: a.label,
            scope: s ? SCOPE_PLAIN[s] : null,
            reserved: !!a.reserved,
          },
        };
      });
      return {
        order: m.order,
        group: m.group,
        out: {
          module: mod,
          label: m.label,
          group: m.group,
          description: m.description,
          can: caps.filter(c => c.granted).map(c => c.cap),
          cannot: caps.filter(c => !c.granted).map(c => c.cap),
        },
      };
    })
    .sort(
      (a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) || a.order - b.order
    )
    .map(x => x.out);
}
