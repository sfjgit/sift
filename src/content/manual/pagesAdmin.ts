// File: pagesAdmin.ts
// Path: src/content/manual/pagesAdmin.ts
//
// Manual entries for the admin screens (People & access, Setup, Data & health) and the
// Help group (support, what's built, help center, notifications, settings). Written from
// the page code — keep in step with src/app/(app)/admin/**, /support, /docs, /help,
// /notifications and /settings.

import type { ManualControl, ManualPage } from './types';

/** the standard table toolbar (src/components/data-table/DataTable.tsx) */
const tableControls = (o: {
  search?: string;
  filters?: string;
  templates?: boolean;
  rowMenu?: boolean;
}): ManualControl[] => [
  ...(o.search
    ? [
        {
          label: o.search,
          does: 'Type a few letters to narrow the rows; the cross clears it. Press / to jump into this box.',
        },
      ]
    : []),
  ...(o.filters
    ? [
        {
          label: 'Filters',
          does: `Opens the filter sheet (${o.filters}); each active filter shows as a chip you can click to change or remove.`,
        },
      ]
    : []),
  ...(o.templates
    ? [
        {
          label: 'Templates',
          does: 'Saves the current filters and columns under a name, or opens one you saved; sharing a template with everyone needs the share right.',
        },
        {
          label: 'Share with everyone (in Save as template)',
          does: 'Makes your saved template visible to every user.',
          perm: 'views.share' as const,
        },
      ]
    : []),
  {
    label: 'Columns',
    does: 'Opens the column bar where you show, hide and reorder columns.',
  },
  {
    label: 'Rows per page / page arrows',
    does: 'Moves between pages and changes how many rows show at once.',
  },
  {
    label: 'Focus the table (panel icon)',
    does: 'Hides the search and filters so the table gets the whole screen; Show controls brings them back.',
  },
  {
    label: '⋯ More table options',
    does: 'Holds Columns and Full screen (Esc to leave full screen).',
  },
  {
    label: '⋯ → Export (CSV / Excel)',
    does: 'Downloads this page, or every matching row, as a CSV or Excel file.',
    superAdmin: true,
  },
  ...(o.rowMenu
    ? [
        {
          label: 'Right-click a row',
          does: 'Opens the same actions as the row’s ⋯ button.',
        },
      ]
    : []),
];

export const ADMIN_PAGES: ManualPage[] = [
  // ── People & access ───────────────────────────────────────────────────────
  {
    route: '/admin/users',
    title: 'Users',
    group: 'People & access',
    perm: 'users.read',
    what: 'The list of everyone who can sign in to the CRM, with their role, team and reporting line.',
    when: 'Admins and HR use it to add new joiners, fix someone’s role or manager, reset a password, or switch off a leaver’s account.',
    howTo: [
      {
        task: 'Add a new team member',
        perm: 'users.create',
        steps: [
          'Click + New user at the top right.',
          'Fill first name, last name and work email (the email can’t be changed later).',
          'Pick their Role, Department, Designation, Reports to and Team lead.',
          'Tick their Business units and Service lines — BU-scoped access follows these.',
          'Click Create user. They get an email with a link to set their own password (valid 24 hours).',
        ],
      },
      {
        task: 'Change someone’s role or manager',
        perm: 'users.update',
        steps: [
          'Find the person with the search box or Filters.',
          'Click the ⋯ at the end of their row and choose Edit.',
          'Change Role, Reports to or Team lead.',
          'Click Save changes — it applies on their next click, no need to sign out.',
        ],
      },
      {
        task: 'Switch off someone who has left',
        perm: 'users.deactivate',
        steps: [
          'Open the ⋯ menu on their row and choose Deactivate.',
          'Confirm. They are signed out at once and can’t sign in again.',
          'If they still hold clients, SPOCs or open tasks, a yellow message offers Reassign now.',
          'Click Reassign now (or go to Handovers later) to give their work to someone else.',
        ],
      },
      {
        task: 'Reset a forgotten password',
        perm: 'users.reset_password',
        steps: [
          'Open the ⋯ menu on their row and choose Reset password.',
          'Type a new password (at least 8 characters) twice.',
          'Click Reset password and share the new password with them privately.',
          'They are signed out on every device and must use the new password.',
        ],
      },
      {
        task: 'See the CRM exactly as someone else sees it',
        steps: [
          'Open the ⋯ menu on their row and choose Sign in as user.',
          'Confirm. You land on their dashboard with their permissions.',
          'A yellow bar at the top shows whose account you are in.',
          'Click Back to my account in that bar when you are done.',
        ],
      },
    ],
    controls: [
      {
        label: '+ New user',
        does: 'Opens the new-user form; saving it creates the account and emails a set-password link.',
        perm: 'users.create',
      },
      ...tableControls({
        search: 'Search name, email, employee ID or phone…',
        filters: 'Role, Department, Designation, Business unit, Service line, Reports to, Status',
        templates: true,
        rowMenu: true,
      }),
      {
        label: 'Click a row',
        does: 'Opens that person’s profile page.',
      },
      {
        label: '⋯ → Open profile',
        does: 'Opens that person’s profile page.',
      },
      {
        label: '⋯ → Edit',
        does: 'Opens the user form to change their details, role, managers, BUs and service lines.',
        perm: 'users.update',
      },
      {
        label: '⋯ → Reset password',
        does: 'Sets a new password for an active user and signs them out everywhere (not shown for yourself).',
        perm: 'users.reset_password',
      },
      {
        label: '⋯ → Sign in as user',
        does: 'Lets you use the CRM as that active person with their permissions; anything you change is logged under your own name.',
        superAdmin: true,
      },
      {
        label: '⋯ → Deactivate / Reactivate',
        does: 'Blocks or restores sign-in; their clients, SPOCs and history stay as they are (not shown for yourself or super admins).',
        perm: 'users.deactivate',
      },
      {
        label: 'Super admin switch (in the user form)',
        does: 'Gives the person every permission and the right to sign in as others.',
        superAdmin: true,
      },
    ],
    tips: [
      'Deactivate instead of deleting — nobody’s history is lost, and you can reactivate later.',
      'Hidden columns you can switch on: Joined, Last name, Phone and Location.',
      'Sign in as user is not read-only: every change you make in that mode really happens and is recorded against your account.',
      'Super admin accounts can only be edited by another super admin, and can’t be deactivated.',
    ],
  },
  {
    route: '/admin/users/[id]',
    title: 'User profile',
    group: 'People & access',
    perm: 'users.read',
    what: 'One person’s full profile: details, place in the organisation, who reports to them and when the record changed.',
    when: 'Admins and managers open it to check someone’s role, manager, business units or team before changing access or handing over work.',
    howTo: [
      {
        task: 'Check who someone manages',
        steps: [
          'Open the person from Users.',
          'Look at the Direct reports card (people whose reporting manager is them).',
          'Look at the Team members card (people who have them as team lead).',
          'Click a name to open that person’s profile.',
        ],
      },
      {
        task: 'See every SPOC a person handles',
        steps: [
          'Open the person’s profile.',
          'Click the SPOCs handled number at the top.',
          'The SPOCs page opens, filtered to that person.',
        ],
      },
      {
        task: 'Update their details',
        perm: 'users.update',
        steps: [
          'Click Edit at the top right.',
          'Change what is needed in the form.',
          'Click Save changes.',
        ],
      },
    ],
    controls: [
      {
        label: 'Users (breadcrumb)',
        does: 'Goes back to the users list.',
      },
      {
        label: 'Email address (under the name)',
        does: 'Opens your mail app with a new email to them.',
      },
      {
        label: 'Sign in as',
        does: 'Lets you use the CRM as this person; a yellow bar lets you switch back and every change is logged under your name.',
        superAdmin: true,
      },
      {
        label: 'Edit',
        does: 'Opens the user form for this person.',
        perm: 'users.update',
      },
      {
        label: '⋯ More actions → Reset password',
        does: 'Sets a new password and signs them out on every device.',
        perm: 'users.reset_password',
      },
      {
        label: '⋯ More actions → Deactivate / Reactivate',
        does: 'Blocks or restores their sign-in; if they still hold work you are offered a handover.',
        perm: 'users.deactivate',
      },
      {
        label: 'SPOCs handled',
        does: 'Opens the SPOCs list filtered to the contacts this person owns.',
      },
      {
        label: 'Direct reports / Team size',
        does: 'Show how many people report to them and how many they lead as team lead.',
      },
      {
        label: 'Names in Reports to, Team lead, Direct reports, Team members',
        does: 'Open that person’s profile.',
      },
    ],
    tips: [
      'If you see ‘User not found’, the person may be outside the people your role lets you see.',
      'Business units and service lines shown here decide BU-scoped access for this person.',
    ],
  },
  {
    route: '/admin/roles',
    title: 'Roles & access',
    group: 'People & access',
    perm: 'roles.read',
    what: 'All roles as cards; a role is a set of permissions, and every user has exactly one role.',
    when: 'Admins use it when a new kind of job needs different access, or to see how many people share a role.',
    howTo: [
      {
        task: 'Create a new role',
        perm: 'roles.create',
        steps: [
          'Click + New role.',
          'Type a Name (e.g. Regional manager) and a short Description.',
          'Click Create role — its permission page opens.',
          'Tick what the role can do and pick a scope for each, then Save permissions.',
        ],
      },
      {
        task: 'Rename or delete a role',
        steps: [
          'Click the ⋯ on the role’s card.',
          'Choose Rename to change its name or description.',
          'Choose Delete to remove it — only works when nobody has the role.',
          'Move people to another role first (Users → Edit) if the delete is refused.',
        ],
      },
    ],
    controls: [
      {
        label: '+ New role',
        does: 'Opens a small form for the name and description, then takes you to the new role’s permissions.',
        perm: 'roles.create',
      },
      {
        label: 'Role card',
        does: 'Shows the role’s description, how many users have it and how many permissions it holds; click to open it.',
      },
      {
        label: 'System badge',
        does: 'Marks a role that ships with the CRM; it can’t be renamed, deleted or edited.',
      },
      {
        label: '⋯ → Rename',
        does: 'Changes the role’s name and description.',
        perm: 'roles.update',
      },
      {
        label: '⋯ → Delete',
        does: 'Deletes the role after you confirm; the server refuses while anyone still has it.',
        perm: 'roles.delete',
      },
    ],
    tips: [
      'To customise a system role, create a new role and give it the access you want.',
      'Super admin is not a role — it is a switch on the user, and it always has every permission.',
    ],
  },
  {
    route: '/admin/roles/[id]',
    title: 'Role permissions',
    group: 'People & access',
    perm: 'roles.read',
    what: 'The permission grid for one role: what it can do in each module, and how far each right reaches (its scope).',
    when: 'Admins open it to give or take away a right, or to widen or narrow whose records a role can see.',
    howTo: [
      {
        task: 'Give a role a new right',
        perm: 'roles.assign_permissions',
        steps: [
          'Find the module (e.g. Client SPOCs) in the grid.',
          'Tick the action (e.g. Edit). Anything it needs is ticked for you.',
          'For actions with a scope box, pick how far it reaches — it starts at Own.',
          'Check the ‘unsaved changes’ bar at the bottom and click Save permissions.',
        ],
      },
      {
        task: 'Understand the scope choices',
        steps: [
          'Own — only records the person owns.',
          'Team — their own plus those of people whose team lead they are. Direct reports — their own plus their direct reports’.',
          'Reporting line — their own plus everyone under them at any level. Department / Business unit — everyone in their department or business units.',
          'Everyone — all records. Assigned clients — every SPOC of the clients assigned to them (CASPA Associates, CSR line, validated email).',
        ],
      },
      {
        task: 'Undo changes you have not saved',
        steps: [
          'Look at the bar at the bottom showing the number of unsaved changes.',
          'Click Discard to go back to what is saved.',
        ],
      },
    ],
    controls: [
      {
        label: 'Rename',
        does: 'Changes the role’s name and description (not for system roles).',
        perm: 'roles.update',
      },
      {
        label: 'Tick box next to an action',
        does: 'Grants or removes that right; granting also ticks what it needs, removing also clears what depends on it.',
        perm: 'roles.assign_permissions',
      },
      {
        label: 'Scope box (Own, Team, … Everyone)',
        does: 'Sets whose records the right covers; actions without a scope show ‘no scope’.',
        perm: 'roles.assign_permissions',
      },
      {
        label: 'Grant all / Clear (per module)',
        does: 'Ticks or clears every action of that module in one go.',
        perm: 'roles.assign_permissions',
      },
      {
        label: 'Discard',
        does: 'Throws away the changes you have not saved yet.',
        perm: 'roles.assign_permissions',
      },
      {
        label: 'Save permissions',
        does: 'Saves every change in the grid for this role.',
        perm: 'roles.assign_permissions',
      },
      {
        label: 'People with this role',
        does: 'Lists who has the role; click a name to open their profile.',
      },
      {
        label: 'See all N',
        does: 'Opens Users filtered to this role when the list is long.',
      },
      {
        label: 'How scopes work',
        does: 'Explains each scope in one line, straight from the server.',
      },
    ],
    tips: [
      'Give the narrowest scope that lets people do their job — Own or Team first, Everyone only when needed.',
      'System roles are read-only; the grid is greyed out for them.',
      'A changed row is highlighted until you save, so you can review before saving.',
    ],
  },
  {
    route: '/admin/org',
    title: 'Org structure',
    group: 'People & access',
    perm: 'org.manage',
    what: 'The building blocks of the organisation — the reporting tree, business units, service lines, departments and designations.',
    when: 'Admins use it to add a new department or job title, check the reporting tree, or retire a business unit.',
    howTo: [
      {
        task: 'Add a new department or designation',
        steps: [
          'Click the Departments (or Designations) tab.',
          'Click + New department (or + New designation).',
          'Type a Name and, if you like, a short Code.',
          'Click Create. It now appears in user pickers.',
        ],
      },
      {
        task: 'Retire one that is no longer used',
        steps: [
          'Open the right tab and find the row.',
          'Click the row’s ⋯ and choose Deactivate.',
          'Confirm. It disappears from pickers; existing records keep it.',
          'If people are still on it (not for business units), move them first in Users.',
        ],
      },
      {
        task: 'Look at someone’s team in the tree',
        steps: [
          'Stay on the Reporting tree tab.',
          'Type a name in the search box.',
          'Click the person’s card to see people below, clients, SPOCs, open and overdue tasks.',
          'Use the fold button on a card to hide or show the people under them.',
        ],
      },
    ],
    controls: [
      {
        label: 'Reporting tree tab',
        does: 'Shows who reports to whom as a chart you can drag and zoom.',
      },
      {
        label: 'Search name, role, department…',
        does: 'Finds people in the tree.',
      },
      {
        label: 'Zoom in / Zoom out / Fit',
        does: 'Make the chart bigger, smaller, or fit it to the screen.',
      },
      {
        label: 'Fold / Show N people below',
        does: 'Hides or shows the people under that card.',
      },
      {
        label: 'Person card',
        does: 'Opens a side panel with People below, Clients assigned, SPOCs handled, Open tasks and Overdue; the client and SPOC numbers open those lists.',
      },
      {
        label: 'Business units / Service lines / Departments / Designations tabs',
        does: 'Switch to the table for that list.',
      },
      ...tableControls({
        search: 'Search business units… (etc.)',
        filters: 'Status',
        rowMenu: true,
      }),
      {
        label: '+ New business unit / service line / department / designation',
        does: 'Opens a form with Name and Code to add a new entry.',
      },
      {
        label: 'Click a row / ⋯ → Edit',
        does: 'Opens the same form to rename it or change its code.',
      },
      {
        label: '⋯ → Deactivate / Activate',
        does: 'Hides it from pickers or brings it back; departments, designations and service lines are refused while users are still on them.',
      },
    ],
    tips: [
      'Business units (e.g. B2B / B2I / B2G) and service lines (e.g. KaaS / TaaS / CSR) are different lists — don’t mix them.',
      'Deactivate rather than rename an old entry, so past records keep their meaning.',
      'The Code is shown next to the name in pickers and exports — keep it short.',
    ],
  },
  {
    route: '/admin/handovers',
    title: 'Handovers',
    group: 'People & access',
    perm: 'clients.assign',
    what: 'The place to move a person’s clients, SPOCs and open tasks to someone else, step by step, with history kept.',
    when: 'Admins and team leads use it when someone leaves, goes on long leave or changes team.',
    howTo: [
      {
        task: 'Hand over a leaver’s work',
        steps: [
          'Find the person under ‘Left with work still on them’ and click Reassign.',
          'Step 1 — pick who receives the work.',
          'Step 2 — tick the clients to move (or Tick all to transfer).',
          'Step 3 — tick the SPOCs to move.',
          'Step 4 — review the summary and click Hand over to <name>.',
        ],
      },
      {
        task: 'Move work for a team change',
        steps: [
          'Under ‘Move someone’s work’, pick the person (active or not).',
          'Click Open their work.',
          'Follow the same four steps as for a leaver.',
        ],
      },
      {
        task: 'Undo a transfer made by mistake',
        steps: [
          'Open the same person’s handover again.',
          'In Clients or SPOCs, switch to Transferred.',
          'Click Reverse on the client or SPOC to put it back.',
        ],
      },
    ],
    controls: [
      {
        label: 'Left with work still on them',
        does: 'Lists deactivated people who still hold clients, SPOCs or tasks, with the counts.',
      },
      {
        label: 'CASPA accounts without a login',
        does: 'Lists imported CASPA staff who never got a CRM login, so their work has no active owner.',
      },
      {
        label: 'Reassign',
        does: 'Opens the four-step handover for that person.',
      },
      {
        label: 'Pick a person… / Open their work',
        does: 'Opens the handover for anyone you choose, active or not.',
      },
      {
        label: 'Steps bar (Who receives · Clients · SPOCs · Review & hand over)',
        does: 'Shows where you are; Back and Next move between steps.',
      },
      {
        label: 'Find a client… / Find a SPOC or client…',
        does: 'Narrows the list inside a step.',
      },
      {
        label: 'To transfer / Transferred / All',
        does: 'Switches between what still needs moving, what has moved and everything.',
      },
      {
        label: 'Tick all to transfer (N)',
        does: 'Ticks every client that still needs a new owner.',
      },
      {
        label: 'Reverse',
        does: 'Undoes one recorded transfer for that client or SPOC.',
      },
      {
        label: 'Hand over to <name>',
        does: 'Moves the ticked clients and SPOCs; their pending tasks, calls and meetings go with them to the receiver’s Today list.',
      },
    ],
    tips: [
      'Done tasks, notes, calls and status changes stay under the old person’s name — that is the history.',
      'Ticking a client moves that person’s SPOCs at it as well; use the SPOCs step for SPOCs only.',
      'The bell and email ‘X left — reassign’ links open this page straight on that person.',
    ],
  },
  {
    route: '/admin/auth-logs',
    title: 'Login history',
    group: 'People & access',
    perm: 'audit.view_login_history',
    what: 'Every sign-in, sign-out, failed attempt, password change and account switch-on or switch-off, newest first, in your time zone.',
    when: 'Admins and security reviewers use it to check who signed in when, or to look into failed sign-ins.',
    howTo: [
      {
        task: 'Check one person’s sign-ins this month',
        steps: [
          'Click Filters.',
          'Pick the person under Person.',
          'Set From and To dates.',
          'Read the When, Event, IP address and Device columns.',
        ],
      },
      {
        task: 'Spot failed sign-in attempts',
        steps: [
          'Click Filters.',
          'Under Event, pick Failed sign-in.',
          'Look for many failures from the same IP address in a short time.',
        ],
      },
    ],
    controls: [
      ...tableControls({
        filters: 'Person, Department, Event, From, To',
        templates: true,
      }),
      {
        label: 'Event pill',
        does: 'Shows what happened: Signed in, Signed out, Session refreshed, Failed sign-in, Password reset, Password changed, Account created, Deactivated or Reactivated.',
      },
      {
        label: 'Device column',
        does: 'Shows the browser and system used, e.g. Chrome on Windows.',
      },
    ],
    tips: [
      'There is no search box here — use Filters to narrow the list.',
      'The To date includes the whole of that day.',
    ],
  },

  // ── Setup ─────────────────────────────────────────────────────────────────
  {
    route: '/admin/lookups',
    title: 'Pick-lists',
    group: 'Setup',
    perm: 'lookups.manage',
    what: 'The options people choose from in drop-downs across the CRM — industries, sales statuses, SPOC sources and more.',
    when: 'Admins use it when a new option is needed in a drop-down, or an old one should stop being offered.',
    howTo: [
      {
        task: 'Add a new option to a drop-down',
        steps: [
          'Click the list on the left (e.g. Sales status).',
          'Click + Add value.',
          'Type the Label people will see; Code and Order are optional.',
          'Click Add value.',
        ],
      },
      {
        task: 'Stop offering an old option',
        steps: [
          'Pick the list on the left and find the value.',
          'Click the row’s ⋯ and choose Deactivate.',
          'Confirm. Records that already use it keep showing it.',
        ],
      },
      {
        task: 'Change the order options appear in',
        steps: [
          'Click the value’s row to edit it.',
          'Change Order — lower numbers come first.',
          'Click Save.',
        ],
      },
    ],
    controls: [
      {
        label: 'List of pick-list types (left; a drop-down on phones)',
        does: 'Chooses which pick-list you are editing; the number shows how many values it has.',
      },
      ...tableControls({
        search: 'Search <list>…',
        filters: 'Status, Kind (System / Custom)',
        rowMenu: true,
      }),
      {
        label: '+ Add value',
        does: 'Opens the form to add a value to the chosen list.',
      },
      {
        label: 'Click a row / ⋯ → Edit',
        does: 'Opens the form to change the label, code or order.',
      },
      {
        label: '⋯ → Deactivate / Activate',
        does: 'Hides the value from drop-downs or brings it back (not offered for System values).',
      },
      {
        label: 'System badge',
        does: 'Marks a built-in value; its code is fixed and it can’t be deactivated.',
      },
    ],
    tips: [
      'Never delete — deactivate. Old records keep their value.',
      'The Code is a stable key used by imports and integrations; don’t change it once data uses it.',
      'Location type code BRANCH drives the branch counts, so keep that value.',
    ],
  },
  {
    route: '/admin/integrations',
    title: 'Integrations',
    group: 'Setup',
    perm: 'integrations.manage',
    what: 'The health and settings of the CSR pipeline — the research engine behind the Run buttons.',
    when: 'Admins use it when runs stop working, to test API keys, or to switch a pipeline step on or off.',
    howTo: [
      {
        task: 'Check if the pipeline is working',
        steps: [
          'Look at the status pill: Online, Reachable but worker offline, or Not reachable.',
          'Click Check now to test again.',
          'Under API keys, click Test next to a key to confirm it still works.',
        ],
      },
      {
        task: 'Limit how often a step can be run',
        steps: [
          'Go to the Steps panel.',
          'Type a number in Clients per user (blank = no limit).',
          'Type a number in Re-run after (days) (blank = any time).',
          'Press Enter or click away — it saves on its own.',
        ],
      },
      {
        task: 'Replace the callback key',
        steps: [
          'In Callback key, click Rotate key and confirm.',
          'Copy the new key from the box that opens.',
          'Put it into the pipeline server’s settings as CRM_CALLBACK_KEY straight away.',
        ],
      },
    ],
    controls: [
      {
        label: 'Edit (next to the address)',
        does: 'Lets you change the pipeline’s web address, then Save or Cancel; hidden when the address is fixed on the server.',
      },
      {
        label: 'Check now',
        does: 'Runs the health check again.',
      },
      {
        label: 'Service on / off switch',
        does: 'Turns the whole pipeline connection on or off.',
      },
      {
        label: 'API keys → Test',
        does: 'Checks that key with its provider and tells you if it works; keys themselves stay on the pipeline server.',
      },
      {
        label: 'Credit limits',
        does: 'Shows the limits set on the pipeline, for reference only.',
      },
      {
        label: 'Clients per user',
        does: 'Caps how many clients one person can run that step for; super admins are exempt.',
      },
      {
        label: 'Re-run after (days)',
        does: 'Stops a finished step being run again for the same client for that many days, unless something new came in.',
      },
      {
        label: 'Step on / off switch',
        does: 'Switching a step off hides its Run button for everyone.',
      },
      {
        label: 'Runs in the last 24 hours',
        does: 'Counts recent runs by status.',
      },
      {
        label: 'Rotate key / Copy key',
        does: 'Makes a new callback key (the old one stops working at once) and copies it for you.',
      },
    ],
    tips: [
      'After rotating the callback key, results from running jobs are refused until the pipeline has the new key.',
      'If things fail, also check System alerts — the CRM raises an alert when the engine is down.',
    ],
  },
  {
    route: '/admin/run-slots',
    title: 'Run slots',
    group: 'Setup',
    perm: 'run_slots.manage',
    what: 'Rules for how many pipeline runs people may start per day, week or month.',
    when: 'Admins use it to control spending on paid research tools, for everyone, a role or one person.',
    howTo: [
      {
        task: 'Set a limit for everyone',
        steps: [
          'In Add a rule, keep For on Everyone.',
          'Pick a Step, or All steps together.',
          'Pick Day, Week or Month and type the number of Runs.',
          'Click + Add.',
        ],
      },
      {
        task: 'Give one role or person more runs',
        steps: [
          'In Add a rule, set For to A role or One person.',
          'Pick the role or search the person.',
          'Pick the step, period and number, then click + Add.',
          'Their rule now wins over the one for everyone.',
        ],
      },
      {
        task: 'Change or pause a rule',
        steps: [
          'Find the rule under Rules.',
          'Change the Runs number and press Enter, or use the switch to pause it.',
          'Click the bin icon to remove it for good.',
        ],
      },
    ],
    controls: [
      {
        label: 'For: Everyone / A role / One person',
        does: 'Chooses who the new rule is for.',
      },
      {
        label: 'Role / Person',
        does: 'Picks the role or the person when the rule is not for everyone.',
      },
      {
        label: 'Step',
        does: 'One pipeline step, or All steps together (each run counts once).',
      },
      {
        label: 'Period: Day / Week / Month',
        does: 'How long the count lasts before it resets.',
      },
      {
        label: 'Runs',
        does: 'How many runs are allowed in the period.',
      },
      {
        label: '+ Add',
        does: 'Saves the new rule.',
      },
      {
        label: 'Runs box on a rule',
        does: 'Changes that rule’s number when you press Enter or click away.',
      },
      {
        label: 'Rule on / off switch',
        does: 'Pauses or resumes the rule without deleting it.',
      },
      {
        label: 'Remove rule (bin)',
        does: 'Deletes the rule after you confirm.',
      },
    ],
    tips: [
      'The most specific rule wins: a person’s own rule, then their role’s, then the one for everyone.',
      'Failed, empty or skipped runs don’t use a slot. Slots reset at midnight, on Monday and on the 1st (India time).',
      'Super admins have no slots. To free someone else, give their role ‘Pipeline steps → No run-slot limit’.',
    ],
  },
  {
    route: '/admin/ai',
    title: 'AI assistant settings',
    group: 'Setup',
    perm: 'ai_assistant.settings_manage',
    what: 'Switches, monthly budget, usage limits and prices for the AI assistant (Command mode, AI Canvas and Disha the guide).',
    when: 'Admins use it to turn AI modes on or off, control monthly spend, and set how much each role may use the AI.',
    howTo: [
      {
        task: 'Set the monthly AI budget',
        steps: [
          'In Budget, type the Monthly budget (₹).',
          'In Alert at (% used), type when to be warned, e.g. 50, 80, 100.',
          'Click Save.',
        ],
      },
      {
        task: 'Limit how much a role can use the AI',
        steps: [
          'In Quotas, find the role’s row.',
          'Type a number under a column (e.g. Command / day). Leave it empty to follow the default.',
          'Click Save quotas.',
        ],
      },
      {
        task: 'Give one person a higher limit',
        steps: [
          'In Person overrides, search the person.',
          'Pick the Mode and Per (day, week or month).',
          'Type the Limit (empty = unlimited) and an optional Reason.',
          'Click + Add.',
        ],
      },
    ],
    controls: [
      {
        label: 'System status',
        does: 'Shows server-side problems (AI switched off, no model key, read-only wall missing); not editable here.',
      },
      {
        label: 'Command mode switch',
        does: 'Turns the Ctrl/⌘+J command bar on or off for the whole workspace.',
      },
      {
        label: 'AI Canvas (beta) switch',
        does: 'Turns the report-building AI Canvas on or off for the whole workspace.',
      },
      {
        label: 'Monthly budget (₹) / Alert at (% used) / Save',
        does: 'Sets the workspace’s monthly AI spend and when to warn.',
      },
      {
        label: 'Quotas table',
        does: 'Sets per-role limits for Command, Canvas and Export per day and Disha per day, week and month; the Default row covers every role.',
      },
      {
        label: 'Reset (on a role row)',
        does: 'Puts that role back on the default limits when you save.',
      },
      {
        label: 'Save quotas',
        does: 'Saves every change in the quotas table.',
      },
      {
        label: 'Person overrides → + Add / Remove',
        does: 'Adds a limit for one person that beats their role and the default, or removes it after you confirm.',
      },
      {
        label: 'Pricing → Add price',
        does: 'Adds model prices ($ per million tokens and the USD → ₹ rate) from a date; older costs never change.',
        superAdmin: true,
      },
      {
        label: 'Learned commands → On switch',
        does: 'Turns a learned phrase on or off; learned phrases are answered for free without calling the AI model.',
      },
    ],
    tips: [
      'Who may use each mode is set per role in Roles & access (AI assistant permissions).',
      'Order of limits: a person’s override, then their role, then the default. Super admins are not exempt.',
      'When the budget is used up, AI Canvas drops to basic mode (saved templates only) until next month.',
    ],
  },
  {
    route: '/admin/ai-usage',
    title: 'AI usage & cost',
    group: 'Setup',
    perm: 'ai_assistant.usage_view',
    what: 'What the AI assistant costs this month, who uses it and who is close to their limit.',
    when: 'Admins and finance check it to watch AI spend against the budget and spot heavy users.',
    howTo: [
      {
        task: 'See this month’s AI spend',
        steps: [
          'Open the page — it starts at the 1st of this month to today.',
          'Read the Budget this month bar (spent of budget, and the % used).',
          'Scroll to the charts for usage by mode, role and day.',
        ],
      },
      {
        task: 'Check one team’s usage',
        steps: [
          'Pick a Role and/or Business unit at the top.',
          'Pick a Mode if you only want Command, Canvas or Export.',
          'The numbers and charts update on their own.',
        ],
      },
      {
        task: 'Send the numbers to someone',
        steps: ['Set the filters you want.', 'Click Export to Excel.'],
      },
    ],
    controls: [
      {
        label: 'Export to Excel',
        does: 'Downloads the usage for the current filters as an Excel file.',
      },
      {
        label: 'From / To',
        does: 'Sets the date range.',
      },
      {
        label: 'Role / Business unit',
        does: 'Limits the figures to one role or business unit.',
      },
      {
        label: 'Mode: All / Command / Canvas / Export',
        does: 'Limits the figures to one AI mode.',
      },
      {
        label: 'Budget this month',
        does: 'Shows spend against the monthly budget; turns amber at 80% and red when used up.',
      },
      {
        label: 'Template hit rate warning',
        does: 'Appears when too few requests are answered by free learned commands (target 50%).',
      },
      {
        label: 'Quota table',
        does: 'Lists each person’s use today and this month against their daily limit, with a Near limit tag.',
      },
    ],
    tips: [
      'To raise the budget or change limits, go to AI assistant settings.',
      'Quota counts are always for the current day and month, whatever dates you pick.',
    ],
  },

  // ── Data & health ─────────────────────────────────────────────────────────
  {
    route: '/admin/data-map',
    title: 'Data map',
    group: 'Data & health',
    superAdmin: true,
    what: 'A picture of how the CRM’s data is built — every table, what it is for, how they link — and every change to that structure.',
    when: 'Super admins and developers use it to understand where a piece of data lives before an import, report or fix.',
    howTo: [
      {
        task: 'Find where a field is stored',
        steps: [
          'Type the field or table name in Find a table or field.',
          'Click the table that lights up.',
          'Read its fields, links in and out and change history in the side panel.',
        ],
      },
      {
        task: 'Focus on one area',
        steps: [
          'Click the area chips (Client, people, CSR…) to switch areas on or off.',
          'Drag and zoom the map to look around.',
          'Click ⓘ on a table to read what it is and why it exists.',
        ],
      },
      {
        task: 'See what changed in the structure',
        steps: [
          'Click History.',
          'Read the list of every structure change since the first version.',
        ],
      },
    ],
    controls: [
      {
        label: 'Map / History (N)',
        does: 'Switches between the picture and the list of structure changes.',
      },
      {
        label: 'Find a table or field',
        does: 'Highlights the tables that match.',
      },
      {
        label: 'Area chips',
        does: 'Show or hide a group of tables; hover for what the area holds.',
      },
      {
        label: 'Click a table',
        does: 'Lights up its links and opens a side panel with every field, its links and when it changed.',
      },
      {
        label: 'ⓘ What is this?',
        does: 'Explains what a table or field is and why it exists.',
      },
      {
        label: 'Zoom controls and mini-map',
        does: 'Zoom, fit the view and jump around the map.',
      },
    ],
    tips: [
      'Arrows start at the table that holds the link.',
      'This page only reads — nothing here changes data.',
    ],
  },
  {
    route: '/admin/recycle-bin',
    title: 'Recycle bin',
    group: 'Data & health',
    perm: 'recycle_bin.read',
    what: 'Everything deleted, changed or added, kept with how it was before, so you can put it back.',
    when: 'Use it when something was deleted or changed by mistake — by a person or by the AI.',
    howTo: [
      {
        task: 'Bring back something deleted',
        perm: 'recycle_bin.restore',
        steps: [
          'Keep the Deleted tab selected.',
          'Type its name in Search by name… or click a category chip.',
          'Click Restore on the row.',
        ],
      },
      {
        task: 'Undo a wrong edit',
        perm: 'recycle_bin.restore',
        steps: [
          'Click the Changed tab.',
          'Find the change — each row shows field: old → new.',
          'Click Change back to put the old values back.',
        ],
      },
      {
        task: 'Undo a whole action (e.g. a bulk change)',
        perm: 'recycle_bin.restore',
        steps: [
          'Find any one row from that action.',
          'Click Undo action — everything that one action did is put back.',
        ],
      },
    ],
    controls: [
      {
        label: 'Deleted · N / Changed · N / Added · N',
        does: 'Switches between deletions, edits and new records.',
      },
      {
        label: 'Search by name…',
        does: 'Finds entries by the record’s name.',
      },
      {
        label: 'Category chips (All, Client, SPOC…)',
        does: 'Show only one kind of record.',
      },
      {
        label: 'Restore / Change back / Remove again',
        does: 'Puts that one record back as it was before (Remove again deletes something that was added).',
        perm: 'recycle_bin.restore',
      },
      {
        label: 'Undo action',
        does: 'Puts back everything the same single action did.',
        perm: 'recycle_bin.restore',
      },
      {
        label: 'by AI tag',
        does: 'Marks a change made through the AI assistant.',
      },
      {
        label: 'Load older',
        does: 'Shows the next 50 older entries.',
      },
    ],
    tips: [
      'Restore and Undo action work straight away with no ‘are you sure?’ — check the row first.',
      'Your role’s scope decides whose changes you can see and put back.',
    ],
  },
  {
    route: '/admin/alerts',
    title: 'System alerts',
    group: 'Data & health',
    perm: 'system_alerts.read',
    what: 'Problems the CRM noticed on its own — pipeline engine down, runs failing, server errors.',
    when: 'Admins check it when something seems broken; people with this right also get these alerts in the bell.',
    howTo: [
      {
        task: 'Check what is wrong right now',
        steps: [
          'Stay on the Open tab.',
          'Read each alert’s title, severity and how many times it happened.',
          'Click Open to go to the page the alert points to.',
        ],
      },
      {
        task: 'Mark a fixed problem as resolved',
        perm: 'system_alerts.manage',
        steps: [
          'Find the alert on the Open tab.',
          'Click Resolve, or Resolve all on this page.',
          'Find it later under the Resolved tab.',
        ],
      },
    ],
    controls: [
      {
        label: 'Refresh',
        does: 'Loads the latest alerts (the page also refreshes every 30 seconds).',
      },
      {
        label: 'Open (N) / Resolved tabs',
        does: 'Switches between current problems and ones already cleared.',
      },
      {
        label: 'Error / Warning / Info counts',
        does: 'Show how many open alerts there are of each kind.',
      },
      {
        label: 'Resolve all on this page',
        does: 'Marks every alert shown on this page as resolved.',
        perm: 'system_alerts.manage',
      },
      {
        label: 'Open',
        does: 'Goes to the page related to the alert.',
      },
      {
        label: 'Resolve',
        does: 'Marks that one alert as resolved.',
        perm: 'system_alerts.manage',
      },
      {
        label: 'Previous / Next',
        does: 'Moves between pages of 25 alerts.',
      },
    ],
    tips: [
      'Repeats are counted on one row (×N) instead of flooding the list.',
      'Alerts clear themselves when the problem goes away.',
    ],
  },

  // ── Help ──────────────────────────────────────────────────────────────────
  {
    route: '/support',
    title: 'Support tickets',
    group: 'Help',
    what: 'Where you report a problem or suggest a feature, and follow what happens to it.',
    when: 'Anyone can use it when something goes wrong or they have an idea; the support team uses it to see and fix every ticket.',
    howTo: [
      {
        task: 'Report a problem',
        steps: [
          'Click Report a problem (or press Ctrl+Shift+B on any page).',
          'Write a short title and what you did and what happened.',
          'Pick How bad is it?',
          'Optional: click ‘Show us how it happens — record the steps’, repeat the steps, then press Stop.',
          'Click Send.',
        ],
      },
      {
        task: 'Suggest a new feature',
        steps: ['Click Suggest a feature.', 'Write the idea and why it would help.', 'Click Send.'],
      },
      {
        task: 'Follow your ticket',
        steps: [
          'Pick Problems or Ideas.',
          'Click a status chip, or search by words or #number.',
          'Click the ticket to see its progress and comments.',
        ],
      },
    ],
    controls: [
      {
        label: 'Suggest a feature',
        does: 'Opens the form for a new idea.',
      },
      {
        label: 'Report a problem',
        does: 'Opens the form with a screenshot of the page and a replay of the last ~2 minutes already attached.',
      },
      {
        label: 'Problems / Ideas',
        does: 'Switches between bug reports and feature ideas.',
      },
      {
        label: 'Everyone’s / Mine',
        does: 'Shows all tickets or only the ones you reported.',
        perm: 'support.manage',
      },
      {
        label: 'Search or #number',
        does: 'Finds tickets by words or by ticket number.',
      },
      {
        label: 'Status chips (All open, each step, All closed)',
        does: 'Show tickets at that stage, with a count.',
      },
      {
        label: 'Click a ticket',
        does: 'Opens the ticket.',
      },
      {
        label: 'Form: Something is wrong / An idea',
        does: 'Changes the kind of ticket.',
      },
      {
        label: 'Form: How bad is it?',
        does: 'Minor, Annoying, Blocks part of my work or Can’t work.',
      },
      {
        label: 'Form: remove (screenshot / replay)',
        does: 'Leaves that attachment out of the ticket.',
      },
      {
        label: 'Form: Show us how it happens — record the steps',
        does: 'Hides the form while you repeat the steps; press Stop to attach the recording.',
      },
    ],
    tips: [
      'Passwords are never recorded in screenshots or replays.',
      'Without the support right you only see your own tickets.',
    ],
  },
  {
    route: '/support/[id]',
    title: 'Ticket',
    group: 'Help',
    what: 'One ticket: what happened, the screen replay and screenshot, its stage, and the comments.',
    when: 'Reporters use it to follow progress and answer questions; the support team uses it to diagnose and move the ticket along.',
    howTo: [
      {
        task: 'Show support the steps when they ask',
        steps: [
          'Look for the yellow ‘Support asked to see the steps’ box.',
          'Click Record the steps.',
          'Go to where it went wrong and do the same thing again.',
          'Press Stop — the recording is added to the ticket.',
        ],
      },
      {
        task: 'Triage a new problem',
        perm: 'support.manage',
        steps: [
          'Watch the screen replay and read the automatic diagnosis.',
          'Set Assigned to and Severity in the Triage box.',
          'Click a stage in the steps bar to move the ticket.',
          'If it is unclear, click Ask <name> to show the steps.',
        ],
      },
      {
        task: 'Add a comment',
        steps: ['Type in Write a comment… under Progress.', 'Click Send.'],
      },
    ],
    controls: [
      {
        label: 'Stage steps',
        does: 'Show where the ticket is; clicking one moves it there.',
        perm: 'support.manage',
      },
      {
        label: 'Page link (after ‘on’)',
        does: 'Opens the page the ticket was reported from.',
      },
      {
        label: 'Record the steps / Record it myself',
        does: 'Records a new screen replay of the steps and attaches it to this ticket.',
      },
      {
        label: 'Before reporting / Steps N',
        does: 'Switches between the replays attached to the ticket.',
      },
      {
        label: 'Evidence (console, network, clicks, browser & screen)',
        does: 'Shows the technical details the browser captured.',
        perm: 'support.manage',
      },
      {
        label: 'Assigned to',
        does: 'Sets who is working on the ticket.',
        perm: 'support.manage',
      },
      {
        label: 'Severity',
        does: 'Sets how serious the problem is.',
        perm: 'support.manage',
      },
      {
        label: 'Ask <name> to show the steps',
        does: 'Asks the reporter to record the steps; they see a yellow box on the ticket.',
        perm: 'support.manage',
      },
      {
        label: 'Ask the AI to diagnose / Diagnose again',
        does: 'Sends the text evidence (never the screenshot or replay) to the AI for a likely cause and fix — about ₹0.05.',
        perm: 'support.diagnose',
      },
      {
        label: 'Write a comment… / Send',
        does: 'Adds your comment to the Progress log.',
      },
    ],
    tips: [
      'The Progress log lists every stage change, assignment and comment with who did it.',
      'Inactive stretches in a replay are skipped; use the speed buttons to go faster.',
    ],
  },
  {
    route: '/docs',
    title: "What's built",
    group: 'Help',
    what: 'A status report of the CRM: what works today, what is partly done, what is not started, old CASPA vs new, open to-dos and the changelog.',
    when: 'Managers and the owner read it to see progress and blockers; anyone can check if a feature exists yet.',
    howTo: [
      {
        task: 'Check if a feature is ready',
        steps: [
          'Type the feature or page in Search features, pages, CASPA fields….',
          'Read the Status column: Done, Partly done or Not started.',
          'Click Clear to see everything again.',
        ],
      },
      {
        task: 'Share the status as a PDF',
        steps: ['Click Download PDF.', 'In the print window, choose Save as PDF.'],
      },
    ],
    controls: [
      {
        label: 'Download PDF',
        does: 'Opens the print window with a clean full copy of the page.',
      },
      {
        label: 'All features / Done / Partly done / Not started',
        does: 'Counters that also filter the tables to that status.',
      },
      {
        label: 'Search features, pages, CASPA fields…',
        does: 'Filters the feature and CASPA tables by words.',
      },
      {
        label: 'Clear',
        does: 'Removes the search and status filter.',
      },
      {
        label: 'Features / Old CASPA vs new / Pending / Changelog',
        does: 'Jump to that section of the page.',
      },
    ],
    tips: [
      'Read the Blockers box first — it says what is stopping progress and who it waits on.',
      'The date under the title shows when the page was last updated.',
    ],
  },
  {
    route: '/help',
    title: 'Help center',
    group: 'Help',
    what: 'Searchable questions and answers, guided tours, keyboard shortcuts and where to get more help.',
    when: 'Anyone who is stuck or new; help admins also write and publish the FAQs here.',
    howTo: [
      {
        task: 'Find an answer',
        steps: [
          'Type your question in Search questions and answers….',
          'Or click a category chip.',
          'Click a question to open its answer, and tell us if it helped.',
        ],
      },
      {
        task: 'Take a guided tour',
        steps: [
          'Scroll to Product tours.',
          'Click a tour — it points at the real buttons on the page.',
          'Press Esc to stop any time.',
        ],
      },
      {
        task: 'Write a new FAQ',
        perm: 'help.manage',
        steps: [
          'Switch on Manage FAQs.',
          'Click + New FAQ.',
          'Fill Question, Answer, Category and, if it belongs to a page, Page.',
          'Switch on Published when it is ready, then save.',
        ],
      },
    ],
    controls: [
      {
        label: 'Search questions and answers…',
        does: 'Finds FAQs by words; the cross clears it.',
      },
      {
        label: 'How the pipeline works',
        does: 'Opens a guide to the journey from a client to a reply and what each Run step does.',
      },
      {
        label: 'Manage FAQs switch',
        does: 'Shows drafts and the Edit / Delete buttons on each FAQ.',
        perm: 'help.manage',
      },
      {
        label: '+ New FAQ',
        does: 'Opens the FAQ form (Question, Answer with preview, Category, Page, Order, Published).',
        perm: 'help.manage',
      },
      {
        label: 'Edit / Delete (on an FAQ)',
        does: 'Changes the FAQ, or removes it for everyone with its feedback counts after you confirm.',
        perm: 'help.manage',
      },
      {
        label: 'Category chips',
        does: 'Show only FAQs in that category; click again or All to clear.',
      },
      {
        label: 'Was this helpful? Yes / No',
        does: 'Sends your feedback on that answer.',
      },
      {
        label: 'Product tours',
        does: 'Start a short guided walkthrough.',
      },
      {
        label: 'View all shortcuts',
        does: 'Opens the list of keyboard shortcuts.',
      },
      {
        label: 'Find an admin',
        does: 'Opens the Users list so you can find an admin.',
        perm: 'users.read',
      },
      {
        label: 'Replay tours in settings',
        does: 'Opens Settings → Preferences where you can replay every tour.',
      },
    ],
    tips: [
      '⌘ K (Ctrl K) searches anything; / jumps to a table’s search; ? shows all shortcuts.',
      'FAQs marked ‘Not visible to users yet’ are drafts only managers can see.',
    ],
  },
  {
    route: '/notifications',
    title: 'Notifications',
    group: 'Help',
    what: 'Your full inbox of alerts — assignments, notes on your records, reminders for meetings and follow-ups, pipeline results and notices from your managers. A MUST READ notice opens in a pop-up when you log in and stays until you press “Got it”; your other unread notifications show once per login, where you can open, ignore or ignore them all.',
    when: 'Everyone; open it from the bell when you want to see older notifications or clean up. Managers and admins also send notices from here.',
    howTo: [
      {
        task: 'Catch up on what you missed',
        steps: [
          'Click the Unread tab.',
          'Click a notification — it is marked read and opens the record.',
          'Click Mark all read when you are done.',
        ],
      },
      {
        task: 'Send a notice to your team (managers and admins)',
        perm: 'notices.send',
        steps: [
          'Click Send a notice.',
          'Choose who gets it: My team, People, A role or Everyone.',
          'Write a title and, if needed, a message.',
          'Switch on Must read only for what truly matters — it opens at their next login and can’t be closed until they press “Got it”.',
          'Click Send.',
        ],
      },
      {
        task: 'Clean up your inbox',
        steps: [
          'Click the bin on any single notification to delete it.',
          'Or click Clear read and confirm to delete everything already read.',
        ],
      },
    ],
    controls: [
      {
        label: 'Mark all read',
        does: 'Marks every notification as read — except MUST READ notices, which you acknowledge one by one with “Got it”.',
      },
      {
        label: 'Send a notice',
        does: 'Managers and admins: sends a notice to people, your team, a role or everyone; “Must read” makes it a pop-up they can’t skip.',
      },
      {
        label: 'Clear read',
        does: 'Deletes every notification you have read, after you confirm; unread ones stay.',
      },
      {
        label: 'All / Unread (N)',
        does: 'Shows everything, or only what you haven’t read.',
      },
      {
        label: 'Click a notification',
        does: 'Marks it read and opens the page it is about.',
      },
      {
        label: 'Bin (on a notification)',
        does: 'Deletes that one notification.',
      },
      {
        label: 'Previous / Next page',
        does: 'Moves through your notifications 20 at a time.',
      },
    ],
    tips: ['The bell at the top shows the same notifications in a short list.'],
  },
  {
    route: '/settings',
    title: 'Settings',
    group: 'Help',
    what: 'Your own account: profile details, password, and how the CRM looks for you.',
    when: 'Everyone; use it to change your password, switch to dark mode, or replay the tours.',
    howTo: [
      {
        task: 'Change your password',
        steps: [
          'Click the Security tab.',
          'Type your Current password.',
          'Type a New password (at least 8 characters) and confirm it.',
          'Click Update password — you stay signed in on this device.',
        ],
      },
      {
        task: 'Switch to dark mode or another colour',
        steps: [
          'Click the Preferences tab.',
          'Under Appearance, pick Light, Dark or System.',
          'Under Colour, click a dot to change buttons and links.',
        ],
      },
      {
        task: 'Replay the guided tours',
        steps: [
          'Click the Preferences tab.',
          'Click Replay all tours.',
          'Click Start now in the message, or open any page to see its tour.',
        ],
      },
    ],
    controls: [
      {
        label: 'Profile / Security / Preferences tabs',
        does: 'Switch between your details, password and look-and-feel.',
      },
      {
        label: 'Your details',
        does: 'Shows your name, employee ID, email, role, department and designation (read-only).',
      },
      {
        label: 'View full profile',
        does: 'Opens your full profile page.',
        perm: 'users.read',
      },
      {
        label: 'Current / New / Confirm new password',
        does: 'Fields for changing your password; a bar shows how strong the new one is.',
      },
      {
        label: 'Update password',
        does: 'Saves your new password.',
      },
      {
        label: 'Appearance: Light / Dark / System',
        does: 'Sets the theme on this device.',
      },
      {
        label: 'Colour dots',
        does: 'Sets the colour of buttons, links and highlights on this device.',
      },
      {
        label: 'Collapse sidebar',
        does: 'Shows only icons in the sidebar for more room.',
      },
      {
        label: 'Replay all tours',
        does: 'Resets every page’s tour so it plays again next time you open that page.',
      },
      {
        label: 'View shortcuts',
        does: 'Opens the list of keyboard shortcuts.',
      },
    ],
    tips: [
      'Profile details are managed by your admins — ask one if something is wrong.',
      'Theme and colour are saved per device, so set them again on a new laptop.',
    ],
  },
];
