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

/**
 * What the AI assistant can do FOR you — the same list and the same permission checks
 * as the server's planner (sift-backend services/ai/action.service TOOL_DEFS). It
 * proposes; you confirm; then the normal page endpoints run with your own access.
 */
export interface AiAction {
  perm: PermissionKey;
  superAdmin?: boolean;
  does: string;
  say: string;
}

export const AI_ACTIONS: AiAction[] = [
  {
    perm: 'clients.assign',
    does: 'Assign clients to people',
    say: '“assign these to Priya” (on Clients)',
  },
  { perm: 'spocs.assign', does: 'Give SPOCs a new handler', say: '“move her SPOCs to Ravi”' },
  {
    perm: 'spocs.update',
    does: 'Set the sales status of SPOCs',
    say: '“mark these as In Discussion”',
  },
  {
    perm: 'spocs.update',
    does: 'Correct a SPOC’s email, phone, designation…',
    say: '“change his phone to 98450 12345” (on a SPOC)',
  },
  {
    perm: 'clients.update',
    does: 'Correct a client’s website, short name, group, LinkedIn',
    say: '“set the website to acme.com” (on a client)',
  },
  {
    perm: 'client_notes.create',
    does: 'Add a note to a client or SPOC',
    say: '“add a note: wants a call after Pongal”',
  },
  {
    perm: 'client_notes.create',
    does: 'Create a task or a call reminder — asks when it is due',
    say: '“remind me to call him on Friday”',
  },
  {
    perm: 'client_notes.create',
    does: 'Book a meeting — it opens the form filled in and asks for anything missing (who, date, time, virtual or in person)',
    say: '“set up a meeting with him tomorrow 3 pm, online”',
  },
  {
    perm: 'spocs.create',
    does: 'Add a new SPOC to a client',
    say: '“add Ravi Kumar, HR head, ravi@acme.com”',
  },
  {
    perm: 'clients.create',
    does: 'Create a new client — asks whether it is a company, government body or college (that sets its business unit)',
    say: '“create a client called Acme Industries”',
  },
  {
    perm: 'spocs.delete',
    superAdmin: true,
    does: 'Delete SPOCs (to the Recycle bin)',
    say: '“delete this SPOC”',
  },
  {
    perm: 'clients.delete',
    superAdmin: true,
    does: 'Delete clients (to the Recycle bin)',
    say: '“delete these clients”',
  },
];

export const aiActionsFor = (can: (k: PermissionKey) => boolean, isSuperAdmin: boolean) =>
  AI_ACTIONS.filter(a => can(a.perm) && (!a.superAdmin || isSuperAdmin));
