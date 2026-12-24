// File: playbooks.ts
// Path: src/content/manual/playbooks.ts
//
// "What should I do?" — a routine per kind of user. The kind is worked out from the reader's
// permissions (not the role's name), so a renamed or new role still gets the right one:
//   admin     → super admin, or can manage users / roles
//   manager   → can assign clients, or sees a team
//   associate → CASPA Associate scope (SPOCs of the clients assigned to them)
//   executive → works their own SPOCs and clients
//   viewer    → can only look
// Steps whose `perm` the reader lacks are left out.

import type { PermissionKey, PermissionScope } from '@/config/permissions';

export type Persona = 'admin' | 'manager' | 'associate' | 'executive' | 'viewer';

export interface PlaybookStep {
  text: string;
  /** page to open for this step */
  href?: string;
  perm?: PermissionKey;
}

export interface Playbook {
  persona: Persona;
  /** "You are a …" */
  title: string;
  /** one sentence: the job in this app */
  summary: string;
  daily: PlaybookStep[];
  weekly: PlaybookStep[];
  /** things people in this seat get wrong */
  avoid: string[];
  /** who to ask when you need something you can't do */
  askFor: string;
}

export const PLAYBOOKS: Record<Persona, Playbook> = {
  associate: {
    persona: 'associate',
    title: 'Associate',
    summary:
      'You find and qualify the right people (SPOCs) at the clients assigned to you, call them, and keep their details clean so sales can follow up.',
    daily: [
      {
        text: 'Open the Dashboard. It already shows only your assigned clients’ SPOCs, with priority designations (P1–P4) first.',
        href: '/dashboard',
      },
      {
        text: 'Work the Call priority list top to bottom: call, then log what happened on the SPOC.',
        href: '/call-priority',
        perm: 'spocs.read',
      },
      {
        text: 'When you find a new person at a client, add them as a SPOC (search first — they may already exist).',
        href: '/spocs/new',
        perm: 'spocs.create',
      },
      {
        text: 'Fix wrong or missing phone numbers, e-mails and designations on the SPOC page as you go.',
        href: '/spocs',
        perm: 'spocs.update',
      },
      {
        text: 'Add a note on the client after every useful call, with the next step and a date.',
        href: '/clients',
        perm: 'client_notes.create',
      },
    ],
    weekly: [
      {
        text: 'Check Leads: move interested SPOCs forward (Pre-MQL → MQL) so sales can pick them up.',
        href: '/leads',
        perm: 'spocs.read',
      },
      {
        text: 'Look at SPOC activity to see which of your clients have nobody contacted yet.',
        href: '/spoc-activity',
        perm: 'spocs.read',
      },
    ],
    avoid: [
      'Adding a second SPOC for a person who already exists — add the new number to their contact list instead.',
      'Overwriting a filled field to “correct” it without checking — ask your lead if unsure.',
      'Leaving a call without a note; nobody else can see what was said.',
    ],
    askFor:
      'Your team lead or manager — for a client that should be assigned to you, an export, or deleting a record.',
  },
  executive: {
    persona: 'executive',
    title: 'Executive',
    summary:
      'You work your own clients and SPOCs: call, meet, follow up and move leads forward, and keep every record up to date.',
    daily: [
      { text: 'Open the Dashboard and switch to “Mine” to see your own work.', href: '/dashboard' },
      {
        text: 'Call down the Call priority list and log each call.',
        href: '/call-priority',
        perm: 'spocs.read',
      },
      {
        text: 'Check Replies for answers to outreach and respond the same day.',
        href: '/replies',
        perm: 'spocs.read',
      },
      {
        text: 'Log meetings with date, people met and the next step.',
        href: '/meetings',
        perm: 'clients.read',
      },
      {
        text: 'Add new contacts you meet as SPOCs on the right client.',
        href: '/spocs/new',
        perm: 'spocs.create',
      },
    ],
    weekly: [
      {
        text: 'Review your Leads: who became MQL / SQL this week, who needs a nudge.',
        href: '/leads',
        perm: 'spocs.read',
      },
      {
        text: 'Fill the Weekly review before your team meeting.',
        href: '/weekly-review',
        perm: 'clients.read',
      },
    ],
    avoid: [
      'Working from personal spreadsheets — if it isn’t in the CRM, nobody else can see it.',
      'Creating a client that already exists; search Clients first.',
    ],
    askFor: 'Your manager — for reassigning a client, approvals, or access to another team’s data.',
  },
  manager: {
    persona: 'manager',
    title: 'Manager',
    summary:
      'You see your team’s work, assign clients, approve what needs approving and track progress across business units.',
    daily: [
      {
        text: 'Open the Dashboard on “Team” or “Everyone” to see where things stand today.',
        href: '/dashboard',
      },
      {
        text: 'Clear the Approvals queue (new SPOCs, status changes).',
        href: '/approvals',
        perm: 'spocs.read',
      },
      {
        text: 'Check Campaign approvals before campaigns can go out.',
        href: '/campaign-approvals',
        perm: 'spocs.read',
      },
    ],
    weekly: [
      {
        text: 'Balance the load: move clients between people in Assignments.',
        href: '/assignments',
        perm: 'clients.assign',
      },
      {
        text: 'Run the Weekly review with the team.',
        href: '/weekly-review',
        perm: 'clients.read',
      },
      {
        text: 'Look at SPOC sales review and Reports for the numbers you report upward.',
        href: '/reports',
        perm: 'reports.read',
      },
      {
        text: 'Hand over a leaver’s clients in Handovers so nothing is orphaned.',
        href: '/admin/handovers',
        perm: 'clients.assign',
      },
    ],
    avoid: [
      'Approving in bulk without opening a few records first.',
      'Reassigning a client without telling the person who had it.',
    ],
    askFor: 'An admin — for new users, role changes or pick-list changes.',
  },
  admin: {
    persona: 'admin',
    title: 'Admin',
    summary:
      'You run the app for everyone: users and roles, pick-lists, integrations and data health. Changes here affect every user.',
    daily: [
      {
        text: 'Glance at System alerts for failures.',
        href: '/admin/alerts',
        perm: 'system_alerts.read',
      },
      {
        text: 'Answer new Support tickets.',
        href: '/support',
      },
      {
        text: 'Use the Dashboard on “Everyone” for the full picture.',
        href: '/dashboard',
      },
    ],
    weekly: [
      {
        text: 'Review Users: deactivate leavers, set roles for new joiners.',
        href: '/admin/users',
        perm: 'users.read',
      },
      {
        text: 'Check Roles & access when someone says they can’t see something.',
        href: '/admin/roles',
        perm: 'roles.read',
      },
      {
        text: 'Look at AI usage & cost.',
        href: '/admin/ai-usage',
        perm: 'ai_assistant.usage_view',
      },
      {
        text: 'Check Login history for unusual sign-ins.',
        href: '/admin/auth-logs',
        perm: 'audit.view_login_history',
      },
    ],
    avoid: [
      'Changing several roles at once — change one, check it with “View as”, then the next.',
      'Deleting pick-list values or roles in use — deactivate them instead.',
    ],
    askFor: 'The product owner — for anything that needs a code change.',
  },
  viewer: {
    persona: 'viewer',
    title: 'Viewer',
    summary: 'You can look up clients and contacts. To change anything you need more access.',
    daily: [
      { text: 'Use the Dashboard and its filters to find what you need.', href: '/dashboard' },
      { text: 'Search Clients by name, city or country.', href: '/clients', perm: 'clients.read' },
    ],
    weekly: [],
    avoid: ['Keeping notes outside the CRM — ask for edit access instead.'],
    askFor: 'Your manager or an admin — for edit access.',
  },
};

type Can = (k: PermissionKey) => boolean;
type ScopeOf = (k: PermissionKey) => PermissionScope | null;

/** which routine fits this reader, from what they are allowed to do */
export function personaFor(opts: {
  isSuperAdmin: boolean;
  can: Can;
  scopeOf: ScopeOf;
  caspaUserType?: number | null;
}): Persona {
  const { isSuperAdmin, can, scopeOf, caspaUserType } = opts;
  if (isSuperAdmin || can('users.update') || can('roles.update')) return 'admin';
  if (scopeOf('spocs.read') === 'ASSIGNED_CLIENTS' || caspaUserType === 35) return 'associate';
  const wide = ['TEAM', 'REPORTING', 'REPORTING_LINE', 'DEPARTMENT', 'BU', 'ALL'].includes(
    scopeOf('clients.read') ?? ''
  );
  if (can('clients.assign') || wide) return 'manager';
  if (can('spocs.update') || can('clients.update') || can('spocs.create')) return 'executive';
  return 'viewer';
}
