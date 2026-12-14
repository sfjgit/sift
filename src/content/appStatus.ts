// File: appStatus.ts
// Path: src/content/appStatus.ts
//
// "What's built" — the single source for the /docs page. Update this file
// after every piece of work: the feature's status, a changelog line, and the
// pending list. Plain data only; the page renders it and prints it as a PDF.

export type Status = 'done' | 'partial' | 'not-started';
export type Waiting = 'user' | 'dev' | 'owner';

export interface Feature {
  title: string;
  /** one plain-English line */
  description: string;
  status: Status;
  /** where to find it in the app */
  where?: string;
  note?: string;
}

export interface Area {
  id: string;
  title: string;
  features: Feature[];
}

export interface ParityRow {
  /** what the old CASPA (PHP) page did */
  old: string;
  /** what the new CRM does instead */
  now: string;
  status: Status;
}

export interface PendingItem {
  title: string;
  waitsOn: Waiting;
  note?: string;
}

export interface ChangelogEntry {
  date: string;
  items: string[];
  /** still being built on that date */
  inProgress?: string[];
}

export const LAST_UPDATED = '2026-12-13';

// ── where we stand, in a line or two (shown at the top of /docs) ─────────────
export const HEADLINE = {
  title: 'Sales & marketing CRM — the CASPA replacement',
  updated: '2026-12-13',
  summary:
    "The sales & marketing half of CASPA is rebuilt, with one known gap. Shipped 11 Dec 2026: meetings (full form + calendar + approval), assignments, the SPOC dashboard (coverage + CSR spend), key accounts, lead qualification (MQL/SQL/Call), campaigns with the n8n contract, weekly plan & review, and SPOC release requests. The gap, found by reading CASPA's own database on 13 Dec: B2G tenders \u2014 5,068 tenders, 2,361 documents, 4,653 outcomes, and we have two text fields. It is on hold because tenders live in a separate database owned by another team. Campaigns are built but cannot send until n8n holds a service key. Out of scope on purpose: Targets/Achievement, and the non-CRM ERP (training, NDA, attendance, payroll).",
  done: [
    'Meetings — full form, /meetings calendar, lead approval; revenue is a real number now',
    'Assignments — 5 tabs, per-service-line counts, history',
    'SPOC Dashboard — coverage figures, CSR spend (₹25,728 Cr in dev), chips, Category Report, MQL/SQL/Call buttons',
    'Key accounts',
    'Lead qualification + Campaigns — MQL/SQL marking, builder, results from provider webhooks, message log, n8n API contract',
    'Weekly Plan & Review — per-BU weekly actuals + next-week plan + team roll-up',
    'SPOC release / takeover requests',
    'Filter sheet restyled clean, watermark removed, URL-filter bug fixed, BU×SL switch on clients + spocs',
  ],
};

// ── the things actually stopping progress, by who clears them ────────────────
export const BLOCKERS: { title: string; owner: 'You' | 'Owner' | 'Dev'; why: string }[] = [
  {
    title:
      'Give Chetan a service key (campaigns:read + campaigns:write) and point his n8n at docs/N8N_CAMPAIGN_API.md',
    owner: 'You',
    why: 'Every campaign is built and idle until this exists — n8n cannot pull an audience or report sends without it. This is the #1 blocker.',
  },
  {
    title: 'CASPA → CRM data import — needs PRODUCTION MySQL access',
    owner: 'Owner',
    why: 'The dev DB is a tiny subset. Every figure looks small next to CASPA until the real data lands. Test-DB access we now have; production we do not.',
  },
  {
    title:
      'Confirm the optional Weekly Review extras + campaign template library + CSR-category bands',
    owner: 'Owner',
    why: 'A few decisions that turn into dev tasks: the per-service-line split and closing-questions sections on Weekly Review, a reusable Fresh/FU template library, and the exact CSR spend bands for one dashboard breakdown.',
  },
  {
    title:
      'Run REVOKE SELECT ON "ChangeLog" FROM ai_readonly; and sign off the AI read-only deviation',
    owner: 'Owner',
    why: 'Security housekeeping carried over from earlier — unrelated to the sales work, but still open.',
  },
];

// ── features by area ─────────────────────────────────────────────────────────

export const AREAS: Area[] = [
  {
    id: 'sales-cycle',
    title: 'The sales cycle (CASPA parity)',
    features: [
      {
        title: 'SPOC Dashboard',
        description:
          'Total Clients, Clients without SPOC, Missing data, Any gap, CSR spend and Category Report — every number clicks through to those records.',
        status: 'done',
        where: '/dashboard',
      },
      {
        title: 'Lead qualification (MQL / SQL / Call priority)',
        description:
          'Mark a SPOC as MQL or SQL, set call priority, in bulk from the list or one at a time.',
        status: 'done',
        where: '/dashboard',
      },
      {
        title: 'Assignments & reassignment',
        description:
          'Five tabs, per-service-line SPOC counts, and a history of who held an account when.',
        status: 'done',
        where: '/assignments',
      },
      {
        title: 'Meetings — full CASPA form',
        description:
          'One-step create from the SPOC, tabbed form, mode / category, attendees both sides, MOM, proposal, revenue as a real number, and lead approval.',
        status: 'done',
        where: '/meetings',
      },
      {
        title: 'Meetings calendar',
        description: 'Month and list view of what is booked and what was held.',
        status: 'done',
        where: '/meetings',
      },
      {
        title: 'Key accounts',
        description: 'The starred accounts, with the ones that have nothing booked called out.',
        status: 'done',
        where: '/key-accounts',
      },
      {
        title: 'Campaign builder (Fresh + FU1–FU5)',
        description:
          'CASPA\u2019s six-stage sequence built from reusable templates, with an audience rule per stage and a numbered campaign.',
        status: 'done',
        where: '/campaigns',
      },
      {
        title: 'Message log per SPOC',
        description:
          'Every campaign message sent to a person, with what the provider reported back — delivered, opened, replied.',
        status: 'done',
        where: '/spocs',
      },
      {
        title: 'Actually sending the messages',
        description:
          'n8n pulls the audience per stage and reports sends back; the provider posts delivery events to our webhook. The contract is written and the endpoints are live.',
        status: 'partial',
        where: '/campaigns',
        note: 'Blocked on issuing Chetan a service key — nothing sends until that exists.',
      },
      {
        title: 'Weekly plan & review',
        description:
          'Per business unit, each week: what happened, and the plan for next week, rolled up for the team. Past weeks are read-only.',
        status: 'done',
        where: '/weekly-review',
      },
      {
        title: 'SPOC release / takeover requests',
        description:
          'Ask to release a SPOC or take one over; approving it moves the handler and writes the history.',
        status: 'done',
        where: '/spoc-releases',
      },
      {
        title: 'My workspace',
        description: 'One page for my open tasks, meetings and the accounts I hold.',
        status: 'done',
        where: '/workspace',
      },
      {
        title: 'B2G tenders — sourcing, bidding, documents, outcomes',
        description:
          "CASPA's whole B2G sales pipeline: 5,068 tenders (148 columns), 2,361 tender documents and 4,653 outcomes, plus its own sourced-tenders and tenders permission modules. We hold two text fields (tenderPortal, tenderAuthority) on the government add-on — nothing else.",
        status: 'not-started',
        note: 'ON HOLD — tenders live in a separate database and are run by another team. Needs their coordination and a second DB connection before anything can be designed.',
      },
      {
        title: 'Targets & achievement',
        description: 'CASPA\u2019s leadtargets.php.',
        status: 'not-started',
        note: 'Out of scope on purpose.',
      },
    ],
  },
  {
    id: 'clients-list',
    title: 'Clients list',
    features: [
      {
        title: 'One clients table',
        description:
          'All clients in one spreadsheet-style table with search, sort and paging or endless scroll.',
        status: 'done',
        where: '/clients',
      },
      {
        title: 'Filters',
        description:
          'Status, category, industry, BU, service line, country/state/city, CSR spend range, created dates, handler, assigned, key account, projects, CSR eligible, programme filters, pipeline step done / not done.',
        status: 'done',
        where: '/clients',
      },
      {
        title: 'Filter panel (Zoho style)',
        description: 'All filters in a panel on the left of the table, plus filter chips above it.',
        status: 'done',
        where: '/clients',
      },
      {
        title: 'Columns bar',
        description:
          'Show, hide and drag columns; CASPA-style coloured column groups; per-user layouts.',
        status: 'done',
        where: '/clients',
      },
      {
        title: 'Templates (saved views)',
        description: 'Save a filter + column layout and reopen it later.',
        status: 'done',
        where: '/clients',
      },
      {
        title: 'Column access by role',
        description: 'Admins choose which roles may see which columns.',
        status: 'partial',
        where: '/clients',
        note: 'Hidden in the screen and exports only; the API and the client page are not gated yet.',
      },
      {
        title: 'Export',
        description:
          'Excel / CSV of the shown columns, the page or every matching row, with extra sheets (offices, CSR by FY, reports, SPOCs).',
        status: 'done',
        where: '/clients',
      },
      {
        title: 'Stats panel',
        description:
          'Numbers and top-lists above the table that follow the filters; click a bar to filter.',
        status: 'done',
        where: '/clients → Stats',
      },
      {
        title: 'Pipeline step columns',
        description: 'Run each pipeline step from the row and see its last result.',
        status: 'done',
        where: '/clients',
      },
      {
        title: 'Key account star, projects, CSR eligible',
        description: 'Sales marks from CASPA on each client.',
        status: 'done',
        where: '/clients',
      },
      {
        title: 'Bulk actions',
        description: 'Select rows to assign people or change status in one go.',
        status: 'done',
        where: '/clients',
      },
      {
        title: 'Right-click row menu',
        description:
          'Right-click any row for its actions, copy a cell / row, open in a new tab, select, hide a column. The ⋯ button still works.',
        status: 'done',
        where: 'every table',
      },
      {
        title: 'Business views (CSR / B2G / B2I / B2B)',
        description: 'A view switch by line of business.',
        status: 'partial',
        where: '/clients → CSR ▾',
        note: 'Only CSR is live; the others are placeholders until their columns are defined.',
      },
      {
        title: 'Group-by summaries',
        description: 'Totals grouped by client / category / state inside the table.',
        status: 'not-started',
        note: 'The Stats panel covers counts; a totals row and group-by are still open.',
      },
    ],
  },
  {
    id: 'client-page',
    title: 'Client detail page',
    features: [
      {
        title: 'Client information (inline edit)',
        description:
          'Firmographics, financials and ownership; click a value to edit it in place — no edit pop-ups.',
        status: 'done',
        where: '/clients/[id]',
      },
      {
        title: 'Activity & tasks',
        description:
          'Comments, calls, emails, WhatsApp, meetings and tasks in one panel with history filters.',
        status: 'done',
        where: '/clients/[id]',
      },
      {
        title: 'Branch offices + map',
        description: 'Office list and map; the branch finder fills it.',
        status: 'done',
        where: '/clients/[id]',
      },
      {
        title: 'CSR figures & programmes',
        description:
          'CSR spend by financial year and programmes (sectors, locations, agency, beneficiaries).',
        status: 'done',
        where: '/clients/[id]',
      },
      {
        title: 'Reports & attachments',
        description: 'BRSR / annual / CSR reports and other files.',
        status: 'done',
        where: '/clients/[id]',
      },
      {
        title: 'SPOC details',
        description: "The client's SPOCs with the pipeline steps that find and check them.",
        status: 'done',
        where: '/clients/[id]',
      },
      {
        title: 'Technographics',
        description: 'Technology used by the client.',
        status: 'done',
        where: '/clients/[id]',
      },
      {
        title: 'Outreach',
        description: 'Email drafts per SPOC, reviewed and marked as sent by hand.',
        status: 'done',
        where: '/clients/[id]',
      },
      {
        title: 'Pipeline runs',
        description: 'Every step run on this client with its result.',
        status: 'done',
        where: '/clients/[id]',
      },
      {
        title: 'Meetings',
        description:
          'Every meeting with the client: when, SPOC, agenda, who, status, minutes; Excel export.',
        status: 'done',
        where: '/clients/[id] → Meetings',
      },
      {
        title: 'Comments / observations per section',
        description: 'A comment box under each section, as in CASPA; they also appear in Activity.',
        status: 'done',
        where: '/clients/[id]',
      },
      {
        title: 'Import from Excel (branches, programmes)',
        description:
          'Download the template, pick a file, preview, import; bad rows are listed with the reason.',
        status: 'done',
        where: '/clients/[id] → Branch offices / CSR programmes',
      },
      {
        title:
          'Sales & marketing assets (pitch deck, sales brief, LinkedIn / WhatsApp templates, request campaign)',
        description: 'CASPA built these per client and per SPOC with approval steps.',
        status: 'not-started',
        note: 'Needs the engine to build them; order to decide.',
      },
    ],
  },
  {
    id: 'spocs-list',
    title: 'SPOCs list',
    features: [
      {
        title: 'One SPOCs table',
        description:
          'All SPOCs (CASPA had 4+ copies of this list) with quick tabs: All, My SPOCs, Ready to contact, Inactive.',
        status: 'done',
        where: '/spocs',
      },
      {
        title: 'Filters',
        description:
          'Client, handler, sales status, BU, service line, approval, email status, data quality, key account, projects, data flag, ERP.',
        status: 'done',
        where: '/spocs',
      },
      {
        title: 'Stats panel',
        description:
          'Coverage of email / mobile / LinkedIn etc. and counts by status, handler, category, state, BU and quality.',
        status: 'done',
        where: '/spocs → Stats',
      },
      {
        title: 'Bulk "Update field"',
        description: 'Set sales status, data flag, ERP or projects on many SPOCs.',
        status: 'done',
        where: '/spocs',
      },
      {
        title: 'Reassign / deactivate',
        description: 'Move SPOCs to another handler, or deactivate (history kept).',
        status: 'done',
        where: '/spocs',
      },
      {
        title: 'Right-click row menu',
        description: 'Same row actions on right-click.',
        status: 'done',
        where: '/spocs',
      },
      {
        title: 'Table settings like Clients',
        description: 'Column group bands, CASPA-roster default columns, column access by role.',
        status: 'not-started',
      },
      {
        title: 'New SPOC fields as columns / filters',
        description:
          'Location, role category, decision authority, call connected etc. in the table and filters.',
        status: 'not-started',
      },
    ],
  },
  {
    id: 'spoc-page',
    title: 'SPOC detail page',
    features: [
      {
        title: 'Zoho-style page',
        description:
          'Header with status strip, jump list on the left, field blocks, related lists — everything edits in place.',
        status: 'done',
        where: '/spocs/[id]',
      },
      {
        title: 'All CASPA SPOC fields',
        description:
          'Mobile 1–3, LinkedIn, location, experience, org type, role category, decision authority, revenue, ERP, call connected.',
        status: 'done',
        where: '/spocs/[id]',
      },
      {
        title: 'Sales marks',
        description:
          'Key account (one holder), data flag (contact / email / both wrong), projects.',
        status: 'done',
        where: '/spocs/[id]',
      },
      {
        title: 'Sales status history',
        description: 'Every status change is logged as "Old → New" in activity.',
        status: 'done',
        where: '/spocs/[id]',
      },
      {
        title: 'Quick log buttons',
        description: 'Log a call / email / WhatsApp / meeting from the header.',
        status: 'done',
        where: '/spocs/[id]',
      },
      {
        title: 'Email drafts, data quality, ownership, runs',
        description: 'Related lists at the bottom of the page.',
        status: 'done',
        where: '/spocs/[id]',
      },
      {
        title: 'GPS / distance',
        description: 'Latitude, longitude and distance from office.',
        status: 'partial',
        note: 'Stored in the database, not shown on the page yet.',
      },
    ],
  },
  {
    id: 'work',
    title: 'Activity, tasks & meetings',
    features: [
      {
        title: 'Comments',
        description: 'Comments on a client or tagged to a SPOC; your own can be edited.',
        status: 'done',
      },
      {
        title: 'Calls, emails, WhatsApp logs',
        description: 'Log an interaction; a connected call marks the SPOC as call connected.',
        status: 'done',
      },
      {
        title: 'Tasks',
        description: 'Tasks with assignee, due date, status and a close note.',
        status: 'done',
      },
      {
        title: 'Meetings (simple)',
        description: 'A meeting as a task with notes.',
        status: 'done',
      },
      {
        title: 'Meetings — the full CASPA form',
        description:
          'Mode / category, attendees both sides, MOM 1–4 + files, proposal (status, date, amount, file), MOU upload, credit letter, GPS check-in with photo, lead approval.',
        status: 'done',
        where: '/meetings',
      },
      {
        title: '"My tasks" page',
        description: 'One list of my open tasks and meetings across clients.',
        status: 'done',
        where: '/workspace',
      },
      {
        title: 'Send email / WhatsApp from the CRM',
        description:
          'Messages are composed, staged and logged here; n8n sends them and the provider reports back.',
        status: 'partial',
        where: '/campaigns',
        note: 'Waiting on the n8n service key before anything actually goes out.',
      },
    ],
  },
  {
    id: 'org',
    title: 'Org chart & people',
    features: [
      {
        title: 'Org chart page',
        description:
          'Reporting tree with drag, zoom, fold, search, people stats (clients, SPOCs, tasks, overdue) and a details panel.',
        status: 'done',
        where: '/org',
      },
      {
        title: 'Reporting tree in admin',
        description: 'The same tree as the first tab of Org structure.',
        status: 'done',
        where: '/admin/org',
      },
      {
        title: '"My team" = full reporting chain',
        description:
          'Team reports and permissions follow everyone under you, not just direct reports.',
        status: 'done',
      },
    ],
  },
  {
    id: 'map',
    title: 'Map & 3D',
    features: [
      {
        title: 'Office map',
        description:
          'Clustered map of client offices and SPOCs, colour by type / industry / CSR band, optional 3D pins.',
        status: 'done',
        where: '/map',
      },
      {
        title: 'Landing globe',
        description: 'Decorative 3D globe on the sign-in landing page.',
        status: 'done',
      },
      { title: 'More 3D pages', description: 'Wanted later.', status: 'not-started' },
    ],
  },
  {
    id: 'pipeline',
    title: 'Pipeline engine & branch finder',
    features: [
      {
        title: 'Pipeline steps from the CRM',
        description:
          'Reports, report SPOCs, figures, enrich, Apollo, validate, emails — run per client, results saved into the CRM.',
        status: 'done',
        where: '/clients, /pipeline-runs',
      },
      { title: 'Run all', description: 'Run every step in order for a client.', status: 'done' },
      {
        title: 'Run slots & rerun rules',
        description: 'Daily / weekly / monthly run limits per user and a rerun waiting period.',
        status: 'done',
        where: '/admin/run-slots',
      },
      {
        title: 'Branch finder',
        description: 'Finds branch offices and the current website.',
        status: 'partial',
        note: 'Built and tested; not seeded on the shared DB yet.',
      },
      {
        title: 'CASPA data import',
        description: 'One-time import of CASPA clients and SPOCs.',
        status: 'not-started',
        note: 'Needs CASPA MySQL access.',
      },
    ],
  },
  {
    id: 'outreach',
    title: 'Outreach, approvals, reports',
    features: [
      {
        title: 'Outreach board',
        description: 'Email packs: draft → reviewed → sent → replied / no reply / bounced.',
        status: 'done',
        where: '/outreach',
      },
      {
        title: 'SPOC approvals',
        description: 'Approve or reject SPOCs found by the pipeline.',
        status: 'done',
        where: '/approvals',
      },
      {
        title: 'Reports page',
        description: 'Ready-made reports with drill-down and export.',
        status: 'done',
        where: '/reports',
      },
      {
        title: 'Dashboard',
        description: 'Home page numbers and work.',
        status: 'done',
        where: '/dashboard',
      },
      {
        title: 'Email campaigns',
        description:
          'CASPA campaign stages (fresh, FU1–FU5) from reusable templates, with results coming back from the provider.',
        status: 'done',
        where: '/campaigns',
      },
      {
        title: 'Sender rotation & daily caps',
        description: '3 per domain / 50 per sender per day, and the sender report.',
        status: 'not-started',
        note: 'Deferred — confirm with Chetan whether n8n or the CRM owns the throttle.',
      },
    ],
  },
  {
    id: 'ai',
    title: 'AI assistant',
    features: [
      {
        title: 'Voice assistant (Jarvis)',
        description:
          'Always-listening orb; wake word, "wait" stops it, mute / unmute, speaks answers.',
        status: 'done',
        note: 'Not yet tested with a real microphone by us.',
      },
      {
        title: 'Page-aware commands',
        description: 'Filter the page, reset filters, go back, show stats — by voice or typing.',
        status: 'done',
      },
      {
        title: 'Explain this',
        description: 'Plain summary of what is on screen from live numbers (no AI cost).',
        status: 'partial',
        note: 'Clients, SPOCs, one client, one SPOC, dashboard. Other pages not yet.',
      },
      {
        title: 'Canvas reports',
        description:
          'Charts with a table under each, built from questions; follow-ups edit the same canvas.',
        status: 'done',
        where: '/ai-canvas',
      },
      {
        title: 'Saved threads & history',
        description: 'Conversations kept per CRM area, like ChatGPT / Claude.',
        status: 'done',
      },
      {
        title: 'Memory',
        description: 'The same question is answered from memory without calling the AI again.',
        status: 'done',
      },
      {
        title: '"Do you mean…"',
        description: 'Asks when unsure; learns from your correction.',
        status: 'done',
      },
      {
        title: 'Suggestions',
        description: 'Ready questions per page plus your top 5.',
        status: 'done',
      },
      {
        title: 'AI actions with undo',
        description:
          'Assign clients, reassign SPOCs, set sales status — after you confirm, with Undo. Never deletes.',
        status: 'done',
      },
      {
        title: 'Free-hand questions (super admin only)',
        description: 'The AI may write one read-only database query when no ready report fits.',
        status: 'partial',
        note: 'Built and guarded; the AI path not live-tested yet (daily quota).',
      },
      {
        title: 'One AI planner for filter vs report',
        description: 'Let the AI decide between filtering the page and building a report.',
        status: 'not-started',
      },
      {
        title: 'Usage, quotas & cost',
        description: 'Per-user quotas and a cost page.',
        status: 'done',
        where: '/admin/ai-usage',
      },
    ],
  },
  {
    id: 'recycle',
    title: 'Recycle bin & undo',
    features: [
      {
        title: 'Every change kept',
        description: 'Before-image of every add / change / delete is saved.',
        status: 'done',
      },
      {
        title: 'Restore & undo',
        description: 'Put one thing back, or undo everything one action did.',
        status: 'done',
        where: '/admin/recycle-bin',
      },
    ],
  },
  {
    id: 'admin',
    title: 'Admin',
    features: [
      {
        title: 'Users',
        description: 'Add, edit, deactivate, reset password, sign in as user.',
        status: 'done',
        where: '/admin/users',
      },
      {
        title: 'Roles & permissions',
        description: 'Per-module permissions with scope (own / team / all).',
        status: 'done',
        where: '/admin/roles',
      },
      {
        title: 'Org structure',
        description: 'Reporting tree, business units, service lines, departments, designations.',
        status: 'done',
        where: '/admin/org',
      },
      {
        title: 'Pick-lists (lookups)',
        description: 'Edit statuses, categories, projects and other drop-down values.',
        status: 'done',
        where: '/admin/lookups',
      },
      {
        title: 'Integrations',
        description: 'Engine status, health and key test.',
        status: 'done',
        where: '/admin/integrations',
      },
      {
        title: 'Run slots',
        description: 'Pipeline run limits.',
        status: 'done',
        where: '/admin/run-slots',
      },
      {
        title: 'System alerts',
        description: 'Engine and system problems in one list.',
        status: 'done',
        where: '/admin/alerts',
      },
      {
        title: 'Sign-in logs',
        description: 'Who signed in, when and from where.',
        status: 'done',
        where: '/admin/auth-logs',
      },
      {
        title: 'AI settings',
        description: 'Modes, quotas, user overrides, templates, pricing.',
        status: 'done',
        where: '/admin/ai',
      },
    ],
  },
  {
    id: 'tables',
    title: 'Tables (everywhere)',
    features: [
      {
        title: 'Saved views, filters, columns, export',
        description: 'The same table features on every list.',
        status: 'done',
      },
      {
        title: 'Right-click menu',
        description: 'Row actions on right-click with a one-time tip.',
        status: 'done',
      },
      {
        title: 'Full screen & density',
        description: 'Lift the table over the whole window; compact or comfortable rows.',
        status: 'done',
      },
      {
        title: 'Keyboard',
        description: '"/" focuses search, N adds a new record.',
        status: 'done',
      },
    ],
  },
  {
    id: 'platform',
    title: 'Security, speed & support',
    features: [
      {
        title: 'Company (tenant) isolation',
        description: 'Every database read and write is limited to your company.',
        status: 'done',
      },
      {
        title: 'AI guardrails',
        description:
          'AI never sees raw rows, names are masked, delete requests refused, read-only database user.',
        status: 'done',
      },
      {
        title: 'Speed: one query per screen call',
        description: 'Related data loaded in one database query — clients list 3 s → 0.55 s.',
        status: 'done',
      },
      {
        title: 'AI canvas loads only when opened',
        description: 'Charts code no longer slows every page.',
        status: 'done',
      },
      {
        title: 'Slow-request meter',
        description: 'Every response reports its database time; slow calls are logged.',
        status: 'done',
      },
      {
        title: 'Report a problem (bug tickets)',
        description:
          'Help → Report a problem or Ctrl+Shift+B. Attaches a screenshot, a replay of the last ~2 minutes of the screen, browser errors, failed API calls and the clicks before it (never typed values; passwords always masked).',
        status: 'done',
        where: '/support',
      },
      {
        title: 'Record the steps',
        description:
          'The reporter (or support) records a screen replay while doing the steps again; support can ask for it with one button and the reporter is notified.',
        status: 'done',
        where: '/support',
      },
      {
        title: 'Automatic diagnosis',
        description:
          'Every bug is read on arrival: failed calls matched to the server’s own error and stack (by request id), browser errors, numbered steps that led there, likely area. Free, no AI.',
        status: 'done',
      },
      {
        title: 'AI diagnosis (on request)',
        description:
          'Button on a bug: likely cause, files to look at, suggested fix. Text evidence only, never the screenshot or replay (~₹0.05). Needs support.diagnose.',
        status: 'done',
      },
      {
        title: 'Suggest a feature (separate pipeline)',
        description:
          'Ideas go New → Under review → Planned → In progress → Shipped / Declined; bugs go New → Needs steps → Investigating → Fixed → Closed / Won’t fix.',
        status: 'done',
        where: '/support',
      },
      {
        title: 'Ticket progress & notifications',
        description:
          'Status changes, assignment, comments and recordings in one timeline; the reporter is notified at each step.',
        status: 'done',
      },
      {
        title: 'Help center & tours',
        description: 'FAQs, product tours, shortcuts, pipeline guide.',
        status: 'done',
        where: '/help',
      },
      {
        title: 'Notifications',
        description: 'In-app notifications with links.',
        status: 'done',
        where: '/notifications',
      },
    ],
  },
];

// ── old CASPA vs new (client page + SPOC page) ───────────────────────────────

export const CASPA_PARITY: { page: string; source: string; rows: ParityRow[] }[] = [
  {
    page: 'Sales & marketing — checked against the live CASPA test server (11 Dec 2026)',
    source:
      'http://15.252.54.149/caspa/ signed in as a super admin and as two sales people, so this is what each role actually sees, not what the PHP looks like it does. Only sales / marketing / CRM pages are listed: CASPA also runs training, delivery, attendance, NDAs, invoices and payroll, and none of that is ours to rebuild.',
    rows: [
      {
        old: 'B2G tenders — sourced tenders, tender records, tender documents, outcomes and awards (b2g.kaas.tenders + b2g.kaas.sourced_tenders)',
        now: 'Nothing. Only tenderPortal / tenderAuthority as text on the government add-on. For B2G the tender IS the sales process, so a B2G sales person cannot work in the CRM today. ON HOLD — separate database, separate team.',
        status: 'not-started',
      },
      {
        old: 'combined_spoc_dashboard.php — the SPOC dashboard + MQL / SQL / Call Priority marks, the per-SPOC message log, and the campaign actions on the toolbar',
        now: 'SPOC Dashboard (/dashboard) with Call priority / MQL / SQL / New-campaign-for-these buttons; MQL/SQL/Call marks + a Msgs column (click for the message log) on the SPOC list; Campaigns (/campaigns) for the sends.',
        status: 'done',
      },
      {
        old: 'Dashboard: total CSR spend and the biggest CSR spenders (live: ₹3.19 lakh crore across 7,061 clients)',
        now: 'SPOC Dashboard — CSR spend card: total + top 10 spenders, each a link to the client (our dev data: ₹25,728 Cr across 852)',
        status: 'done',
      },
      {
        old: 'Dashboard: Programs coverage — clients with / without skilling programmes and placement execution (live: 28,999 vs 41,399 and 1,720 vs 68,678)',
        now: 'SPOC Dashboard — Programmes panel: clients with / without a CSR programme. Placement execution not tracked here yet.',
        status: 'partial',
      },
      {
        old: 'Dashboard: Worked / Not worked, for SPOCs and for clients (live: 6,331 vs 81,062 and 1,774 vs 13,885)',
        now: 'SPOC Dashboard — Worked panel for clients, with OUR definition (has a task / call / meeting). Confirm the rule, and the SPOC side is still to add.',
        status: 'partial',
      },
      {
        old: 'Dashboard: SPOCs by CSR category, and a "Categories represented" count',
        now: "Categories-represented count is computed; SPOCs-by-CSR-category band still needs CASPA's exact band boundaries from the team.",
        status: 'partial',
      },
      {
        old: 'client_assignment_report.php — Assigned / Unassigned clients and SPOCs, history, and the four assign actions',
        now: 'Assignments (/assignments), same five tabs, same columns, same four actions',
        status: 'done',
      },
      {
        old: 'meeting_approval.php — a lead approves a completed meeting',
        now: 'On the meeting itself, where the meeting is read',
        status: 'done',
      },
      {
        old: "meeting_review_form.php — Weekly Plan & Review: per BU, meetings (in person / virtual), data grabbing, emails planned, proposals submitted / closed (no. + ₹), remarks, this week and next week's plan",
        now: "Weekly review (/weekly-review): one card per business unit, this week + next week; a lead's team view with the roll-up and who has not filed. Past weeks lock. CASPA's day-of-week edit gates dropped as workflow cruft.",
        status: 'done',
      },
      {
        old: 'leadtargets.php / kaas_leadtargets.php — Target vs Achieved per salesperson, and the KPI behind it',
        now: '—',
        status: 'not-started',
      },
      {
        old: 'performance_leadtargets.php (+ ongoing / yet-to-start), pm_leadtargets.php — PR (year-month) completed, ongoing, yet to start',
        now: '—',
        status: 'not-started',
      },
      {
        old: 'approve_spocs.php — a handler asks to RELEASE a SPOC (give it up) or TAKEOVER one; a lead approves / rejects',
        now: "SPOC releases (/spoc-releases): the queue with CASPA's columns; raise from a SPOC's menu; an approved request changes the owner and writes to Assignments → History.",
        status: 'done',
      },
      {
        old: 'validate_client.php — Validate Client Name / Validate SPOC (de-duplicating and cleaning what was imported)',
        now: '—  (bulk field edit and the data-quality columns cover part of it)',
        status: 'partial',
      },
      {
        old: 'marketing_dashboard_outreach.php — Campaign Performance',
        now: 'Outreach (/outreach) — packs and sends, not campaign performance',
        status: 'partial',
      },
      {
        old: 'b2i_activity_dashboard.php — Call Status Report: per message, delivered / not delivered / read / replied / clicked',
        now: 'Calls and their result are on the timeline; the per-message WhatsApp tracking is not ours',
        status: 'partial',
      },
      {
        old: 'DATA-OPS POV (the "_Developer" accounts — CSR / KaaS / TaaS / B2G data associates, checked 11 Dec 2026 as dev06/dev19/dev21). A SECOND role we had not seen: these people feed the database, they do not sell. Their menu is enrichment, not targets.',
        now: 'The pipeline runs cover most of it (enrich · apollo · validate · reports · figures)',
        status: 'partial',
      },
      {
        old: 'enrichment_management.php — the campaign engine: Fresh Mail + Follow-up FU1–FU5, per client category / industry / distance band, with mail templates (FM Sub / FM Body / FU bodies). This is a staged EMAIL CAMPAIGN sender.',
        now: 'We write outreach emails (step8_emails) but do NOT send Fresh/FU1–5 as a campaign on a schedule',
        status: 'partial',
      },
      {
        old: 'view_apollo_credits_1.php — Apollo credit balance / usage tracking',
        now: 'We call Apollo (step6_apollo) but do not show credits left',
        status: 'partial',
      },
      {
        old: 'scheduler_update.php — the cron that drives the campaign sends and enrichment runs',
        now: 'Runs are started by hand or per client; no org-wide scheduler (OFF by owner choice — GCP cost)',
        status: 'not-started',
      },
      {
        old: 'domain_health_dashboard.php — SendGrid domain / sender health (deliverability)',
        now: '—  (we have no bulk email sending to monitor yet)',
        status: 'not-started',
      },
      {
        old: 'csr_data_report.php / data_completeness_report.php — data completeness per client / SPOC',
        now: 'Coverage figures on the SPOC Dashboard cover the SPOC side',
        status: 'partial',
      },
      {
        old: 'spoc_dynamic_dashboard.php — SPOC reports: state against service line (CSR / ESG / KaaS / OEM / Skilling / TaaS)',
        now: 'Reports (/reports) — build your own; this exact cross-tab is not a preset',
        status: 'partial',
      },
      {
        old: 'dynamic_relationship_dashboard.php — Client reports, one column per salesperson',
        now: 'Reports (/reports)',
        status: 'partial',
      },
    ],
  },
  {
    page: 'Client page',
    source:
      'update_d_csr_sales.php (6,616 lines, checked section by section on 16 Nov), view_d_csr.php',
    rows: [
      {
        old: 'CSR Skilling Programs (last 2 years) as its own section: attachments by FY, add / replace attachments, saved programmes, add programmes, bulk upload',
        now: 'CSR skilling programmes section in the same order (summary table like CASPA, or all details)',
        status: 'done',
      },
      {
        old: 'Page layout: collapsible coloured cards, each with its own Save',
        now: 'One card per topic, open/closed remembered, left jump rail, edit in place (no Save buttons)',
        status: 'done',
      },
      {
        old: 'ICP firmographics: name, state, district, industry, category, CIN, employee size, pincode, address, website, LinkedIn, country',
        now: 'Client information (inline edit); address from the head office',
        status: 'done',
      },
      {
        old: 'Sub category, LinkedIn employees, Listed (Yes/No)',
        now: 'Client information',
        status: 'done',
      },
      {
        old: 'Foundation name and foundation website',
        now: 'Client information',
        status: 'done',
      },
      {
        old: 'Latitude / longitude of the client',
        now: 'GPS row (from the head office, opens Google Maps)',
        status: 'done',
      },
      {
        old: 'Approx. distance (km) from our office',
        now: '—',
        status: 'not-started',
      },
      {
        old: 'Company logo upload',
        now: '—',
        status: 'not-started',
      },
      {
        old: 'Financials: revenue, market cap, paid-up and authorised capital',
        now: 'Client information → Financials (market cap editable; the rest per FY under CSR figures)',
        status: 'done',
      },
      {
        old: 'CSR spent category band (0–50 Cr … > 1000 Cr)',
        now: 'Worked out from the latest CSR spend',
        status: 'done',
      },
      {
        old: 'No. of beneficiaries',
        now: 'Total of all programmes',
        status: 'done',
      },
      {
        old: 'Technographics: HRMS, LMS, CRM, cloud, ERP',
        now: 'Taken off the client page for now (16 Nov, your call); data kept',
        status: 'partial',
      },
      {
        old: 'Branch offices: saved list with state / district / pincode / lat / lng',
        now: 'Branch offices section + map + branch finder',
        status: 'done',
      },
      {
        old: 'Add several branch offices by hand',
        now: 'Add office',
        status: 'done',
      },
      {
        old: 'Branch offices bulk upload (Excel / CSV) + template',
        now: 'Import from Excel (template, preview, skipped rows with reasons)',
        status: 'done',
      },
      {
        old: 'CSR budget / spent / unspent per FY',
        now: 'CSR figures per FY with chart',
        status: 'done',
      },
      {
        old: 'Saved attachments by FY: BRS (listed only), CSR report, impact assessment, annual report, CSR action plan + budget/spent/unspent',
        now: 'CSR skilling programmes → Attachments by financial year (+ CSR spent category per year)',
        status: 'done',
      },
      {
        old: 'CSR programmes: FY, name, sector, locations, budget, beneficiaries, implementor, report link, totals row',
        now: 'CSR programmes table with totals',
        status: 'done',
      },
      {
        old: 'SDG mapping on programmes',
        now: 'SDG picker on the programme, SDGs column, in the Excel export',
        status: 'done',
      },
      {
        old: 'Programmes export to Excel',
        now: 'Export to Excel',
        status: 'done',
      },
      {
        old: 'Programmes bulk upload (Excel / CSV)',
        now: 'Import from Excel (sector matched to Schedule VII; SDGs read from numbers)',
        status: 'done',
      },
      {
        old: 'Existing SPOCs table with “select the fields to display”, drag to reorder',
        now: 'SPOC details = the full SPOCs table (columns, filters, right-click, export)',
        status: 'done',
      },
      {
        old: 'Download all SPOC data (admin)',
        now: 'Export on the SPOC table',
        status: 'done',
      },
      {
        old: 'SPOC step icons (LinkedIn, contact, validate, email pack)',
        now: 'Run pills on the section + pipeline runs',
        status: 'done',
      },
      {
        old: 'New SPOC form on the page',
        now: 'Add SPOC',
        status: 'done',
      },
      {
        old: 'Comments / observations under every section',
        now: 'Comments / observations under every section (also shown in Activity)',
        status: 'done',
      },
      {
        old: 'Existing meetings table',
        now: 'Meetings section (when, SPOC, agenda, with, status, minutes) + Excel export',
        status: 'done',
      },
      {
        old: 'Meeting MOM files, proposal, MOU, GPS check-in, lead approval',
        now: 'Meeting notes and minutes only',
        status: 'partial',
      },
      {
        old: 'Ask AI about this client',
        now: 'AI assistant on every page (page-aware)',
        status: 'done',
      },
      {
        old: 'Run enrichment / re-check branches buttons',
        now: 'Run all steps + per-section run pills',
        status: 'done',
      },
      {
        old: 'Sales assets: pitch deck (PPT) request → build → publish, sales brief',
        now: 'Sales assets section with both cards (work in progress — engine not connected)',
        status: 'partial',
      },
      {
        old: 'Marketing assets per SPOC: generic, personalised, LinkedIn, WhatsApp templates with approve / remove / restore',
        now: 'Marketing assets section: SPOC picker + 4 cards; personalised email shows the real draft; the rest work in progress',
        status: 'partial',
      },
      {
        old: 'Request marketing asset / request PPT for ticked SPOCs',
        now: '—',
        status: 'not-started',
      },
      {
        old: 'Request campaign with send summary (precheck)',
        now: 'Button in place (coming soon)',
        status: 'partial',
      },
      {
        old: 'Enrichment pending approval (approve / reject sections)',
        now: '—',
        status: 'not-started',
      },
      {
        old: 'CSR data approvals: chat-researched values with sources, approve writes with backup',
        now: 'Recycle bin + undo keeps old values; no proposal / approval queue',
        status: 'partial',
      },
      {
        old: 'Key account, projects (NASSCOM / STPI / AWS-Restart), CSR eligible',
        now: 'Sales marks',
        status: 'done',
      },
    ],
  },
  {
    page: 'SPOC page',
    source: 'spoc_edit.php, csr_spoc.php, combined_spoc_dashboard.php, add_meeting_new.php',
    rows: [
      {
        old: 'Name, designation, email, LinkedIn',
        now: 'SPOC information + Contact',
        status: 'done',
      },
      { old: 'Mobile 1, 2, 3', now: 'Mobile, Mobile 2, Mobile 3', status: 'done' },
      { old: 'State, district, city, pincode, address', now: 'Location block', status: 'done' },
      {
        old: 'GPS latitude / longitude, approx. distance (km)',
        now: 'Stored, not shown on the page',
        status: 'partial',
      },
      {
        old: 'Total / current-org experience',
        now: 'Total experience, At this org',
        status: 'done',
      },
      {
        old: 'Organisation type, role category, decision authority, SPOC revenue',
        now: 'Additional details',
        status: 'done',
      },
      {
        old: 'ERP, connected call status',
        now: 'Business block (ERP, Call connected)',
        status: 'done',
      },
      {
        old: 'SPOC status / sales status',
        now: 'Sales status with change history',
        status: 'done',
      },
      {
        old: 'Tasks (task name, date, time, status)',
        now: 'Tasks in Activity & tasks',
        status: 'done',
      },
      {
        old: 'Meetings (date, time, status, mode, MOM, attendees, proposal, MOU, GPS check-in, photo)',
        now: 'Simple meeting with notes',
        status: 'partial',
      },
      {
        old: 'Training / placement history (vendor, training, trainer, placement year)',
        now: '—',
        status: 'not-started',
      },
      { old: 'Key account (one holder), data flag', now: 'Sales marks', status: 'done' },
      {
        old: 'SPOC dashboard (counts by status, handler…)',
        now: 'SPOCs Stats panel that follows filters',
        status: 'done',
      },
      {
        old: 'Several copies of the SPOC list',
        now: 'One table with quick tabs and filters',
        status: 'done',
      },
      { old: 'WhatsApp send from dashboard', now: 'WhatsApp logged, not sent', status: 'partial' },
      { old: 'Email campaigns (fresh, FU1–FU5, daily limits)', now: '—', status: 'not-started' },
      { old: 'Bulk status update', now: 'Bulk "Update field"', status: 'done' },
      { old: 'Release request approval', now: '—', status: 'not-started' },
      { old: 'Excel ID-list upload as a filter', now: '—', status: 'not-started' },
      { old: 'Distance buckets filter', now: '—', status: 'not-started' },
    ],
  },
];

// ── open to-do list ──────────────────────────────────────────────────────────

export const PENDING: PendingItem[] = [
  {
    title: 'B2G tenders — the one real coverage gap (ON HOLD)',
    waitsOn: 'owner',
    note: 'Read straight from the CASPA database on 13 Dec 2026: tbl_b2g_tenders 5,068 rows / 148 columns, tbl_b2g_tender_documents 2,361, tbl_tender_outcomes 4,653, and two dedicated permission modules. We have two text fields. This is structural, not a usage guess, so a production-vs-test difference does not soften it. Held deliberately: tenders sit in a separate database owned by another team — needs their coordination and a second connection before it can be scoped.',
  },
  {
    title: 'Lead qualification + campaigns — DONE (11 Dec 2026), end to end',
    waitsOn: 'user',
    note: "CASPA's MQL / SQL / Call Priority / WhatsApp layer, rebuilt as proper tables. Backend: lead stages on SPOC (NONE→MQL→SQL + call-priority) with marking API; Campaign / CampaignRecipient / MessageEvent models; campaign CRUD; the n8n service surface (audience pull, dispatch confirm, webhook ingest) — contract in crm-core-service/docs/N8N_CAMPAIGN_API.md. Web: a Lead column on the SPOC list with +MQL / SQL / Call-today marking (per row and bulk), lead-stage + call-priority filters, a Campaigns page (/campaigns) with a builder (audience filter + live count + Fresh/FU stage + templated message + schedule) and a results view (sent/delivered/opened/replied, all from the provider webhooks). Only waiting on: hand Chetan a service key.",
  },
  {
    title:
      'Hand Chetan a service key with campaigns:read + campaigns:write, and point his n8n at docs/N8N_CAMPAIGN_API.md',
    waitsOn: 'user',
    note: 'n8n cannot pull an audience or report sends until it has a key. The endpoints are live.',
  },
  {
    title: 'Weekly Plan & Review — DONE (11 Dec 2026)',
    waitsOn: 'owner',
    note:
      'CASPA meeting_review_form.php rebuilt at /weekly-review: one card per business unit, this week + next week, a lead\u2019s team view with the roll-up and who has not filed, and past weeks lock. What is still open is a decision, not dev work: whether to add the per-service-line split and the closing-questions section.',
  },
  {
    title:
      'SPOC Dashboard: total CSR spend + biggest CSR spenders, Programs coverage, Worked / Not worked, SPOCs by CSR category, Categories count',
    waitsOn: 'dev',
    note: 'The five figures the live dashboard has and ours does not (11 Dec 2026). CSR spend and programmes we already hold, so those are mostly display. "Worked / Not worked" needs a definition first — CASPA derives it from campaign activity, which we do not send the same way.',
  },
  {
    title:
      'Target vs Achieved / PR (year-month) for salespeople (CASPA leadtargets.php, kaas_leadtargets.php, performance_leadtargets.php, pm_leadtargets.php)',
    waitsOn: 'owner',
    note: 'A whole sales-management surface we have nothing for. Part of it is HR, not CRM (CTC, date of joining, employment status, exit date) — worth agreeing where the line is before building any of it.',
  },
  {
    title: 'SPOC release / takeover requests — DONE (11 Dec 2026)',
    waitsOn: 'dev',
    note: "Built from approve_spocs.php. /spoc-releases is the lead's queue (To decide / Raised by me / All); raise RELEASE or TAKEOVER from a SPOC's action menu. Because our handlerId is required, an approved RELEASE hands the SPOC to the deciding lead (who redistributes via Assignments); a TAKEOVER hands it to the requester. Every approve writes the move to ClientSpocAssignment, so it appears in Assignments → History.",
  },
  {
    title:
      'Calendar & scheduler — what is left: week and agenda views, the streak heatmap, and the emailed reminders (reminder before, morning digest, weekly summary, overdue nudge)',
    waitsOn: 'user',
    note: 'The month calendar, the meetings list and in-app / desktop reminders 30 minutes before a meeting shipped 10 Dec 2026 (/meetings). Everything still open needs a server-side scheduler, and automatic email timers are OFF by the owner’s choice (Google Cloud cost) — so this waits on that decision, not on dev.',
  },
  {
    title:
      'Move the phone app onto the standard meeting fields (categoryId, revenueAmountRs) and drop the CASPA ones',
    waitsOn: 'dev',
    note: 'The API writes and returns both since 10 Dec 2026, so nothing is broken today. When the phone app sends the new ones, delete config/meetingCategories.ts, MeetingDetail.category and MeetingDetail.revenueGenerated.',
  },
  {
    title:
      'SPOC page: contact list (+ more numbers, mark wrong, add) and a Merge button for super admins',
    waitsOn: 'dev',
    note: 'API ready (25 Nov): GET/POST /api/spocs/:id/contacts, PATCH /api/spocs/contacts/:contactId, POST /api/spocs/:id/merge; GET /api/spocs/:id returns contacts.',
  },
  {
    title: 'Placements made / trainings executed for a client (CASPA spoc_edit.php sections)',
    waitsOn: 'owner',
    note: 'No table for them in the new CRM yet — where should this data come from?',
  },
  {
    title:
      'Give "Support tickets" grants (support.manage / support.diagnose) to the people who fix bugs',
    waitsOn: 'user',
    note: 'Admin → Roles. Super admin already has them; everyone can report.',
  },
  {
    title: 'Full CASPA meetings (MOM, proposal, MOU, GPS check-in, lead approval)',
    waitsOn: 'dev',
  },
  {
    title:
      'Client page — CASPA sales & marketing assets: pitch deck + sales brief, LinkedIn / WhatsApp templates with approval, request campaign',
    waitsOn: 'user',
    note: 'Needs the engine to build decks / templates; decide order.',
  },
  {
    title:
      'Client page — approval queues: enrichment sections, AI-researched field values with sources',
    waitsOn: 'user',
  },
  { title: 'Client page — company logo, approx. distance from our office', waitsOn: 'dev' },
  { title: 'SPOCs table settings like Clients (bands, defaults, column access)', waitsOn: 'dev' },
  { title: 'Explain & stats on the other pages', waitsOn: 'dev' },
  { title: 'One AI planner for filter-vs-report', waitsOn: 'dev' },
  {
    title: 'Email campaigns and WhatsApp sending',
    waitsOn: 'user',
    note: 'Provider and rules to decide.',
  },
  {
    title:
      'Lift your AI daily quota (Admin → AI → User overrides) and test the 5 free-hand questions',
    waitsOn: 'user',
  },
  { title: 'Run REVOKE SELECT ON "ChangeLog" FROM ai_readonly;', waitsOn: 'owner' },
  { title: 'Sign-off of the AI read-only deviation (Rahul Y H)', waitsOn: 'owner' },
  {
    title: 'CASPA → CRM data import — needs PRODUCTION MySQL access',
    waitsOn: 'owner',
    note:
      'Test-DB access arrived 13 Dec 2026 and the schema is mapped, but the importer only fills empty fields — so importing test data would silently block the real production values later. Waiting on production credentials, not on dev.',
  },
  { title: 'Seed the branch finder step on the shared DB', waitsOn: 'user' },
  {
    title:
      'Data tidy-ups: duplicate "Siva Sarathy", "Legacy user 3860", managers without a manager, legacyCaspaId',
    waitsOn: 'user',
  },
  {
    title: 'Measure the recycle-bin write overhead (batch loops or DB triggers if needed)',
    waitsOn: 'dev',
  },
];

// ── changelog, newest first ──────────────────────────────────────────────────

export const CHANGELOG: ChangelogEntry[] = [
  {
    date: '2026-12-10',
    items: [
      'Clients list: the view switch now has the two axes the data has — business unit (All / B2B / B2G / B2I: what a record is) and service line (All / CSR / KaaS / TaaS: what we sell them), and they combine. "CSR" used to sit in the same list as the three business units as if it were a fourth one; it is a service line, and a CSR client can sit under any business unit, so B2I + CSR now means "colleges we do CSR work with, with the CSR columns on". Service lines come from the masters, so one an admin adds appears on its own. Each combination remembers its own "My default" columns (an old "CSR" default is still read).',
      'Clients list: "Make this my default view" in the same switch pins the list you land on. It writes the saved-template default that already existed — nothing new to learn, just somewhere you can find it.',
      "Meetings on the web: the full meeting form (mode and link, attendees, category, minutes 1–4, proposal status / date / amount, revenue, MOU programme with semesters, credits, students and courses, files, client visit, notes) opens from a client's Meetings list, from Activity & tasks, from the SPOC page and from the new Meetings page. The phone app has had this form since 19 Nov; the web could only book a meeting as a bare task, so a lead could not read or sign off what a meeting produced without picking up a phone.",
      'A meeting is booked and filled in with ONE save (POST /meetings writes the task and the meeting in one transaction), from every place one can be made — the Meetings page, a client, a SPOC, and the Meeting tab of Activity & tasks, which was still asking for a title and a date and making an empty task out of them. There is no “book it, then fill it in” any more — that second step is why the CRM filled up with meetings that hold nothing, and a stopped booking no longer leaves a bare task behind.',
      "The meeting form is TABS, not one long scroll — Meeting · Minutes · Proposal · Programme · Files · Visit & notes — so each part is one short screen instead of three screens of scrolling, and a dot on a tab shows which parts already have something in them. Save sits in the form's own bar, so it never needs scrolling to.",
      'A meeting starts with WHO, not which client: pick the person, and their client (and a first title) fill themselves in. That is how meetings are actually arranged, and it is one field instead of two.',
      'The meeting form opens in place — under its row on a client, a SPOC or the Meetings page — never as a sheet or a dialog over the top. One open at a time; Escape closes it; closing puts the keyboard back on the row you opened.',
      'New page — Assignments (/assignments), rebuilt from CASPA’s client_assignment_report.php with its five tabs and its words: Assigned Clients · Assigned SPOCs · Unassigned Clients · Unassigned SPOCs · History. Client rows carry Id, Client Name, State, Category, Pincode, Key Account, Assign Sales and a count pill per service line (KaaS / TaaS / CSR), so you can see at a glance which parts of the business actually have somebody at that client. Actions are CASPA’s four: Assign Client, Transfer Client + SPOCs, Remove Assignment, Reassign SPOC Owner.',
      'Three of those four already had endpoints and are reused rather than rewritten, so there is one place that assigns a client instead of two that can drift. Only Transfer Client + SPOCs is new: it moves the client AND the SPOCs at it in ONE transaction, because doing that in two steps is how a client ends up with a new owner whose SPOCs still belong to whoever left.',
      'Assignments and Handovers are deliberately separate screens: an assignment is a STATE you edit (who is on this client today), a handover is an EVENT recorded because somebody left, kept so it can be reversed. CASPA ran the two together.',
      'History needed no new table — ClientAssignment and ClientSpocAssignment already keep every row that ever existed with who did it and when it ended, so the history IS the data rather than a second copy of it that can disagree. CASPA kept two separate ownership logs for this.',
      '“Unassigned SPOCs” means the one thing it can mean here: every SPOC has a handler (the column cannot be empty, unlike CASPA’s spoc_by), so the tab lists the ones whose owner is no longer an active user — in practice, nobody is working them. On the live data that is 11,120 of them, which is worth somebody’s attention.',
      'New page — SPOC Dashboard (/dashboard), rebuilt from CASPA’s combined_spoc_dashboard.php. Total Clients · Clients (distinct in view, with SPOC) · Clients without SPOC · SPOCs (with the average per client) · Unique emails; a Missing data band (No email, No mobile, No LinkedIn, Any gap); SPOCs by client category, by state and by designation; and a Category Report that cuts Total Clients / Clients (with SPOC) / SPOCs / Has Email / No Email / Has Mobile / No Mobile / Has Email & Mobile / Has LinkedIn by Client Category, Business Unit, Service Line or State. No money on it — there is none on CASPA’s either.',
      'Both of CASPA’s chip rows are there — “Missing data” (No email, No mobile, No LinkedIn, Any gap, Duplicate email) and “Has data” (Has email, Has mobile, Has email & mobile, Has LinkedIn) — and every one of them opens the SPOC list filtered to exactly those people. That needed real filters to land on, so the SPOC list now takes Has, Missing and Duplicate email; picking several of Has or Missing ANDs them, which is how “Has email & mobile” works.',
      'Every label on that page is CASPA’s own word, taken from the file as it appeared on screen — not ours and not a nicer synonym. The people who will read it have used those words for years; a renamed label only means somebody asks what it is and nobody can answer.',
      'Every figure on it opens the records behind it, the way CASPA’s did (“click any number to see those records”). That needed a real filter to land on, so the SPOC list now takes a Missing filter — no email, no mobile, no LinkedIn, no designation, or missing anything — which is useful on its own and is what the dashboard’s gap tiles open.',
      'CASPA had SIX near-identical files for that dashboard (CSR / KaaS / TaaS / B2G / B2I / combined); two copies of the same one have already drifted 500 lines apart, and the per-vertical clones differ by thousands. Ours is ONE page: which slice you want is the business-unit × service-line switch. That is only possible because the CRM keeps one client record with each unit’s facts beside it instead of a table per vertical.',
      'The old dashboard (Today, boards, pipeline, activity) moved to /workspace — it is personal work, which is a different job from the company’s coverage. Tours, guides and the assistant were moved with it.',
      'Report view (the printed-look pages on a client or a SPOC) opens as a GRID: sheets side by side, each only as tall as what is on it, and the type a size bigger than it was — the report was set at print sizes (10.5–13.5px) and read on a screen. More fits on screen because the sheets sit next to each other and have stopped being held open to a full page of paper, not because anything shrank. A bar across the top jumps straight to any section, and One column / Pages are there when you want them. Printing is unchanged.',
      'Forms you sit and fill in (the meeting form first) now use a centred column with a cap on how wide it gets, and bigger controls inside it — 44px fields and 15px text instead of 32px and 14px. A row of fields stretched across a wide screen makes the eye travel back for every one of them; on a narrow screen the cap does nothing and the form takes the width it has. Dense tables and toolbars are untouched — the sizing is scoped to the form.',
      'The pickers tell a screen reader what they open (aria-haspopup / aria-controls, set only while the list exists).',
      'Adding a SPOC no longer asks for what the client already answers: business unit comes from the client, service line when the client is served by only one, and the office when there is a primary or only one. Each says where it came from, and only a blank field is ever filled in while adding — nothing you chose is overwritten.',
      'Meetings on the web: a lead approves or sends back a completed meeting from the form. Until now a meeting marked Completed on the phone went into a queue that only the phone could clear.',
      'New page — Meetings (/meetings): every meeting you may see, as a list grouped by day or as a month calendar, filtered by Mine / My team / Everyone, business unit and search, with tabs for Upcoming, Past and Needs approval, and a band showing upcoming, this week, held, waiting for approval and the revenue booked.',
      'New page — Key accounts (/key-accounts): the clients and people someone has put their name against, with who holds each one, its SPOCs, meetings held and coming up, revenue booked and proposals still out — and which key accounts have nothing booked at all. The star itself was already there; there was nowhere to read it back.',
      'SPOC page — "Meetings & revenue": every meeting with that person, with revenue booked, proposals still out, meetings held and what is coming up. All of it is added up from their meetings, so there is nothing extra to type and nothing to keep in step.',
      "Meeting reminders on the web: a reminder 30 minutes before a meeting, wherever you are in the CRM — a toast, and a desktop notification once you allow it from the Meetings page. In-app only and the page says so: automatic email is still off by the owner's choice over cloud cost, so a reminder needing a server job would be one that never arrives.",
      'Meeting revenue is a number. It was free text carried over from CASPA, so "5 lakhs", "5L" and "TBD" all lived in the same field and none of them could be added up — which is the only thing a revenue field is for. Existing text was parsed across; the phone app keeps reading the old field until it is moved over.',
      'What a meeting is about is a pick list an admin owns (Admin → Lookups → MEETING_CATEGORY), not 23 strings compiled into the server. One of those strings was "B2G_Skilling -", with nothing after the dash. Existing meetings were mapped onto the new list.',
    ],
  },
  {
    date: '2026-11-25',
    items: [
      'SPOC contact list: every email, phone and LinkedIn of a person is kept as its own row — status (good / risky / wrong), where it came from, the client it was found at. No more phone 1/2/3 limit or numbers hidden in notes; an overwritten value stays in the list (kept by the database, whatever screen, engine or import saves it). The SPOC’s main email / phone are unchanged for every screen and the phone app.',
      'Mark a number or email wrong: it stays in the list as wrong, the next working one becomes main, the SPOC stays active.',
      'Merge two SPOCs (super admin): the same person twice at one client → one SPOC; notes, tasks, timeline, handler history, outreach, runs and contacts move over; the other row is kept inactive.',
      'One SPOC matching rule for engines and imports: same email → same mobile (with the same name) → same name only when no different email. Designation is never proof. Engines now add a different email / phone / LinkedIn to the contact list instead of only reporting it.',
      'Clients list per line of business: each view (All / CSR / B2B / B2G / B2I) shows only its own columns — on the table and in the column bar (B2I has no CSR or company-money columns; its attachments are NIRF, IQAC, annual, placement and disclosure reports). The first column, its band, the page title and the search box name the record the view’s way: Institution, Company, Government body; “All clients” tags each name (University, College, Company, Ministry …).',
      'B2I columns: institution type, NAAC grade, UGC status, recognised by (AICTE / UGC / AISHE), affiliating university, founded, AISHE code, AICTE id, programmes, levels, cluster, urban / rural, women’s, minority — type and NAAC filter from the heading, NAAC and founded sort.',
      'Two column defaults per view: Standard (ours) and My default (yours — “Save as my default” in the column bar; it follows you to any computer). Switching view opens your default for it, else ours. Everyone’s columns reset once to the new Standard.',
      'Columns / Hide columns button in the toolbar (the one on the table’s right edge stays). The table is the boss: opening the column bar or stats no longer squeezes it — it keeps a full screen’s height, and scrolling inside it first brings it up under the top bar, rows then scroll under the sticky headings.',
      'Filters per line of business too: each view offers only its own filters (B2I: institution type, NAAC — no CSR / company / government filters). Other views’ filters and columns are not gone — folded under “From other views” in the filter sheet, the filter panel and the column bar, for the odd time one is needed (a company that also does CSR …); an active one still shows as a chip.',
      'Filter sheet on one screen: every filter is a small cell with its name and what is picked (“Any” when nothing); click it for its search / multi-select / dates in a dropdown. No more long scrolling through open lists.',
      'Filter sheet: each group has its own strong colour and icon (solid header, tinted box, coloured cells — picked ones darker), the side panel the same colours; a “Find a filter” box at the top narrows the sheet to the matching filters (name, group or hint), also those from other views.',
      'Dashboard is a workspace with tabs — Today (my overdue / today / next-7-days tasks, calls and meetings across all clients, ✓ to close, recently done) · Overview (figures, growth, data quality) · Pipeline (sales status, handlers, company size) · Activity. Each tab is one screen (lists scroll inside), the tab is in the link and remembered; Today shows a red count of what is due. Phone: the tab bar sticks and swipes, Today’s lanes are a switch.',
      'Sidebar regrouped: Dashboard on its own; every group folds (Accounts · Sales flow · Insights · People & access · Setup · Data & health · Help), remembered per computer, the group of the open page opens itself; each group has its own coloured badge and its pages hang from a line in that colour.',
      'Disha — the in-app guide: an animated character bottom-left on every page. This page (what it is for, do / don’t, 🔊 Tell me, ✨ Show me = the page tour with Disha reading each step aloud), Onboard me (a path through the main pages, ticked as tours finish), My work (spoken summary of overdue / today / this week), Ask (how-to and KT questions answered by the AI from the help center and a CRM knowledge sheet, with steps, don’ts and page links). Voice is the browser’s own (free); sound on / off remembered.',
      'AI limits for Disha: its own usage mode GUIDE — 15 questions a day, 60 a week, 200 a month per person by default, editable per role (Admin › AI assistant › Quotas now has Disha / day · week · month) and per person; the monthly AI budget applies; at a limit or with AI off Disha answers from the help center for free.',
      'Workspace (Dashboard’s first tab): boards of resizable panes — Clients, SPOCs, Activity, Client details, SPOC details (every number / email), Compare SPOCs (up to 4 side by side), My tasks, Notes (scratch pad + note on the picked client), AI helper. Panes share one selection (pick a client → details, SPOCs and activity follow); a click never leaves the board — right-click → Open page. Edit layout: drag a pane onto another to swap, change what it shows, split, remove, add / remove columns; several boards as tabs (rename by double-click). Saved per person on the server; phone shows one pane at a time.',
      'Workspace “Page” panes: any screen of the app inside a pane with all its features — Clients and SPOCs as the full tables (views, filters, columns, templates, header filters, bulk actions), Approvals, Outreach, Pipeline runs, Reports, AI Canvas, Map, Org chart, and the picked client’s / SPOC’s full page. New starter board “Full pages” (Clients | SPOCs). Inside a pane the app shows just the page (no sidebar / top bar / Disha). The Clients page itself is unchanged.',
      'Disha can be dragged anywhere (remembered), opens beside where she stands, and can be tucked into a slim tab at the left edge (Hide, or right-click her).',
      'Handovers: deactivating someone who still holds work tells their team lead, manager and the admins (bell + email) and offers “Reassign now”. Admin › People & access › Handovers lists who left with work (and, apart, CASPA accounts without a login) — hand all or the ticked clients / SPOCs / open tasks to one person, repeat to split. History stays: the old person’s notes and calls keep their name, the timeline shows an amber “Handed over from A to B” line, the receiver is told (bell + email). Dashboard banner for leads / admins while work waits.',
      'Handover window v2: full-screen table, one row per client (kind, BU, their part, others on it, their SPOCs / all, open tasks, last activity, goes to); expand a client for its SPOCs (designation, email, phone, sales status, last worked), open tasks and recent activity. Tick → “Give selected to” a person → the plan shows per row in that person’s colour; repeat to split; “Hand over” moves each part to its person. A slim amber strip on every page while people who left still hold work (until it is empty).',
      'Handover window v3, self-guided: a guide line (① tick what to move → ② give it to a person → ③ hand over) says what to do next; three parts — ① clients, ② the clicked client’s SPOCs (table), ③ its open tasks + recent activity — side by side on big screens, clients | tabs on laptops, sliding one after another on phones (Back / Next). The first client opens by itself; nothing to expand. Practice data: “DEMO Practice Leaver” with 4 DEMO clients, 11 SPOCs, 8 tasks (src/scripts/demoHandover.ts; --remove deletes it).',
      'Handover window v4 (28 Nov), four guided steps: ① who receives — their card (role, team lead, clients / SPOCs / pending works they hold, clients they already share, can receive or why not); ② the person’s clients as a table with a status each — To transfer · Already with them (only the SPOCs and works move) · Transferred → X on date with Reverse · SPOCs only; ③ only the person’s own SPOCs (table, one handler each); ④ review: what moves, the pending works that follow on their own (open / in progress / overdue / meetings — never picked by hand), what stays as history, and which records change. Every transfer is recorded; Reverse puts a client back with its SPOCs and unfinished works. One set of work states everywhere (Open · In progress · Overdue · Done). Phone: steps as numbers, a one-line summary, tables scroll sideways.',
      'Phones: the top bar no longer widens pages (phone pages were 554px wide and shown zoomed out) — every page fits the phone again.',
      'Assignment emails: assigning clients or SPOCs now also emails the person (at the moment of the action — no timers). Role “Operations Executive” (every permission, company-wide) for Varsh.',
      'Recovered the 18 B2B SPOCs the 21 Nov CASPA import had skipped (CASPA kept them on duplicate company ids): 16 added to DMart (Avenue Supermarts), L&T Technology Services and NLC India; 2 were already there and were completed, not duplicated.',
      'B2I imported from CASPA (25 Nov): institution add-on (type, affiliating university, AISHE, AICTE, UGC, accreditations, NAAC grade …), 2,325 institutes, 14,229 SPOCs from all 16,611 rows (repeats merged, nothing dropped), 6,446 reports (NIRF, IQAC, annual, placement, disclosures). Harishita’s account (CASPA 4287) created.',
    ],
    inProgress: [
      'Web / phone screens for the contact list and the merge button (API ready: GET/POST /api/spocs/:id/contacts, PATCH /api/spocs/contacts/:contactId, POST /api/spocs/:id/merge).',
    ],
  },
  {
    date: '2026-11-24',
    items: [
      'Client holds only what every client has. Industry, category, employees, size band, LinkedIn employees and company group moved to Company details (with CIN, ownership, listing, market cap); the latest CSR year / spent moved to the CSR profile. Client page, report and the new-client page show Company details only for companies (and PSUs with a CIN) — a ministry has no empty company rows.',
      'Flags hasCompany / isCsr / isGovt on every client (kept by the database): sorting by a company or CSR field lists those clients first and stays fast at crores of rows. Service lines are a stored link again, kept by the database from the client’s active SPOCs.',
      'Client restructure finished: the old CIN / listing / market cap / sub-category / CSR eligible / foundation columns on Client and the unused client–service-line table are removed — the add-ons are the only home (nothing lost: checked first, backup in crm-core-service/data-import/backups/2026-11-24-before-drop-legacy-columns/). Screens and API unchanged.',
    ],
  },
  {
    date: '2026-11-23',
    items: [
      'New client and New SPOC are full pages (/clients/new, /spocs/new) instead of pop-ups — section cards with a sticky Create / Cancel bar. The client page has Contact & group, Registration (companies), CSR profile and Government body (government) sections. Every New client / Add SPOC button, quick-add, ⌘K and the N key lead there; “Add SPOC” on a client preselects it.',
      'Data map: links to Client drawn bold in each area’s colour; bookkeeping links (tenant, user, engine run, pick-list) faint until a table is picked.',
      'Admin › Data map (super admins): the whole database as a picture — 9 colour-coded areas (Client core, add-ons, people & SPOCs, CSR, daily work, engines & outreach, organisation & access, AI, system), every table with its key fields and links (arrows start at the table holding the key), ⓘ on every area / table / key field explaining what it is and why it exists; click a table to light up its links and see all fields, links in / out and its change history; search, area toggles, minimap. History tab: all 69 schema changes since 12 Mar 2026 (tables added / removed, fields added / removed / changed, by commit) — saved as docs/schema/history.json in crm-core-service, rebuilt by npm run docs:schema (part of docs:api), no running cost.',
      'Client restructure: Client holds only what every client has (name, type, status, website, industry, category, employees, business unit, company group, office email / phone). Topics are add-ons any client can have: Registration (CIN, ownership read from the CIN, incorporation year, listing, market cap), CSR profile (role: donor / implementing agency / foundation, CSR eligible, foundation), Government (tier, body type, parent body, ministry, department, state skill body, sector, scheme type, budget, tender portal / authority, priority). Existing values moved; nothing lost (backup in crm-core-service/data-import/backups/).',
      'Service lines are automatic: a client’s KaaS / TaaS / CSR = the lines of its active SPOCs (filters, counts and the list follow). The manual service-line pickers are gone.',
      'People: a person is stored once and can be a SPOC at several clients — 2,831 SPOC rows → 2,693 people; 96 people work with several clients (e.g. Infosys + Infosys Foundation); the 131 emails the CASPA import had left out are back. A SPOC page shows “Also works with”; a contact change follows the person to their other clients. Merging needs the same personal email AND the same name (office mailboxes like dg.icar@nic.in never join different officers), or the same name + mobile.',
      'B2G imported from CASPA (CPSU + SPSU sheets): 98 government bodies (20 ministries, 28 central departments, 36 state PSUs, transport / water boards …) with tier, type, ministry, state skill body, tender portal, priority, office contact, 197 offices, 665 technology rows, 38 named officers as SPOCs, 52 assignments. KPCL and KPTCL already existed as companies — completed, not duplicated.',
      'Clients list: the CSR / B2B / B2G / B2I switch works — each sets its filter and its own columns; new columns Company group, Ownership, CSR role, Office email / phone and a Government group (tier, body type, ministry, department, state skill body, sector, scheme type, tender portal, priority), with header filters and counts.',
      'Client page: report and edit form show Registration, CSR profile and Government sections; phone app client details show them too, and its SPOC screen lists “Also works with”.',
      'Financial years stored in one form (2025-2026); 11 clients that had the same year twice were merged.',
    ],
  },
  {
    date: '2026-11-21',
    items: [
      'Clients list — every column heading has a funnel: sort (A → Z / Z → A, Low → High / High → Low) and filter right there. Fixed values (status, type, industry, category, CSR year, business unit, service lines, employee size, country / state / city, added by) tick from a list with how many clients have each — counts follow the other filters; name, short name, CIN, website, district search “contains”; CSR spent from / to (₹ crore); added on / last run from / to. Filters show as chips and save with views. Other tables can switch it on (DataTable headerFilters).',
      'Clients list — every value list has a search box that asks the server (finds values beyond the first 500); every money column (CSR obligation, CSR fund, CSR unspent, revenue, net profit, net worth, paid-up and authorised capital — latest FY) sorts and filters by a from / to range in ₹ crore; employees from / to; address, PIN code, assigned to and projects filter from their headings.',
      '“CSR budget” renamed “CSR fund” everywhere (table, client page, CSR tab, edit form, exports, AI).',
      'Client and SPOC pages open as a styled multi-page report on screen (A4 sheets with running header, section number, page x of y): client — 1 Company profile, 2 CSR & financials, 3 CSR programmes, 4 Offices & technology, 5 People & documents; SPOC — 1 Profile & contact, 2 Role & company, 3 Ownership & record. Activity, meetings, outreach stay under the report. Download PDF prints one sheet per page. Edit turns the whole page into forms — Save / Cancel at the top, unsaved-change warning; ?edit=1 opens it in edit mode.',
      'Edit rule (API-enforced, web + phone): only a super admin changes or removes filled data. Others fill empty fields (filled ones show a lock) and add new offices, CSR years, programmes, documents, technologies — editing / deleting existing rows, deleting a client, deactivating a SPOC and replacing a filed website are super-admin only. Daily work stays open: client status, CSR eligible, projects, service lines (add), SPOC sales status, call connected, primary, notes, tasks, meetings, assignments, approvals.',
      'CASPA sheets imported: 693 new clients + 2,354 new SPOCs (38 clients and 24 SPOCs had empty fields filled), with offices, CSR years, company financials, programmes, assignments, notes and tasks. Undo files in crm-core-service/data-import/reports/.',
    ],
  },
  {
    date: '2026-11-19',
    items: [
      'Phone app — hold any client or person for quick actions (Call, WhatsApp / SMS, Email, Add follow-up, Schedule meeting, Star, Pin, Open client). Email asks Outlook / other mail app / copy; WhatsApp asks WhatsApp / SMS / copy.',
      'Phone app — lists: cards, 2-per-row grid, or table with a Columns chooser (every column, remembered); Filters (clients: status, category, industry, key account, CSR eligible, branches, pipeline; people: sales status, key account, email check, data quality, inactive).',
      'Phone app — side menu (☰) with My team (everyone below you with clients / open / overdue; tap for their clients and SPOCs), Reports (by person, BU, service line, sales status; clients by status / category / industry; period chips), This week (pops up once a week).',
      'Phone app — client page adds Details (every field), CSR by year + programmes, Docs (open reports), Outreach, In charge (assignments + key accounts); SPOC page adds Details (every field) and Edit; Work panel has All · Follow-ups · Calls · Meetings · Overdue chips.',
      'Phone app — fingerprint / face app lock (Me › Settings) and, for super admins, Sign in as a user with an “Acting as …” banner; every change made meanwhile is audited under the admin (API: X-Client: mobile on /admin/users/:id/impersonate and /admin/impersonation/stop, X-Impersonation-Log header).',
      'Phone app — next APK builds for 64-bit ARM phones only (~35–40 MB instead of 99 MB).',
      'Phone app — Email / WhatsApp / SMS open Android’s own app chooser (every mail app, WhatsApp + WhatsApp Business); permissions are asked with Android’s own pop-up only when a feature first needs them (no custom permission screen).',
      'Phone app — fingerprint sign-in: offered once after a password sign-in; when the session runs out the phone’s fingerprint / face prompt signs you back in (login kept in the phone’s secure hardware). App lock on open stays.',
      'Meetings — full CASPA meeting form (backend + phone): mode, link, attendees both sides, minutes 1–4 (with mic), meeting / proposal status, proposal date / amount, tentative date, current sales SPOC, category, MOU (shared, credit signed date, programme dates, semesters, credits, students, courses), files (MOM, RFP, proposal, MOU, credit letter, sales pitch), client visit check-in (photo + GPS → address / pincode). Completed → task closed and sent to the lead, who approves in the app. New tables MeetingDetail + MeetingFile (migration 20261119100000_meeting_details).',
      'Phone app — SPOC page matches CASPA spoc_edit.php: Details and Edit cover role category, decision authority, org type, revenue band, three mobiles, address / district / pincode, distance, call status, ERP; plus Client (firmographics, technographics), Programmes & CSR, Attachments; Work has a Log button (email / WhatsApp / call sent outside the app).',
    ],
  },
  {
    date: '2026-11-18',
    items: [
      'Tables (Clients, SPOCs and every list): the toolbar keeps to one line — title · search · Filters · Templates · rows · page action · More (⋯). Filter panel, Columns, Full screen, Export and the page’s Stats moved into the More menu. Filters / Templates show as icons until the screen is wide (a template’s name still shows when one is on).',
      'Phones first: every table shows its rows as cards (first column = card title, the next six fields as label / value, "N more fields" for the rest, ⋯ actions and selection on each card); "Fields on the cards" in More picks which columns appear. Search gets its own full-width row; the SPOCs quick switch scrolls on its own row.',
      'Phones: a bottom tab bar (Dashboard, Clients, SPOCs, Office map / Reports — whichever you may open — and Menu for the rest). Report a problem / Suggest a feature / Help center moved into the account menu on phones. Floating trays, the AI orb and the bulk bar sit above the tab bar; the app draws under the notch (safe areas).',
      'Phone app started (crm-mobile/, React Native + Expo, Android first, private — no store). Slice 1: sign-in (session in the phone’s secure storage), Today (your client counts, pins, recently updated), People (clients: Mine / My team / All, search, endless scroll, long-press to pin), client page (Call, WhatsApp, Mail, Visit, Web; SPOCs; offices & branches; timeline), SPOC page, Me / sign out. Runs on Android through Expo Go for now.',
      'API for the phone app: clients list takes assignedTo=team (you + everyone reporting to you); login / refresh return the token pair in the body when the app sends X-Client: mobile (web unchanged).',
      'Org chart: the super admin is the top of the tree; everyone with no manager (or a manager who is no longer active) sits under them. The duplicate “Siva Sarathy” from the CASPA import was merged into the real login (6 reports, 13 clients, 25 SPOCs moved; old copy deactivated; backup in crm-core-service/data-fixes/).',
      'Phone app slice 2: tabs Today · Clients · Ask AI · People (SPOCs) · Me. People = SPOCs with Mine / My team / All (API: /spocs?handledBy=me|team) and + Add SPOC (also from a client page). Cards or table view for both lists. Ask AI chat (same assistant as the web; answers as text, choices, number / bar / table cards). Me: theme System / Light / Dark, list style, permissions. A one-time welcome asks for location (km to each client office) and microphone, each with why.',
      'Phone app — client & SPOC pages now do the work: Work (follow-ups, calls to make, meetings: add, mark done with minutes, move), Notes (a SPOC’s notes are tagged to them), key-account star, SPOC sales status (tap to change). Client page sections: Work · SPOCs · Notes · Offices · Timeline.',
      'Phone app — every Call button is tracked: back in the app, one sheet asks Connected / No answer / Busy / Wrong number + note + “remind me to call back”; Save logs it on the client timeline as a connected / not-connected call. Nothing is saved without a tap.',
      'Phone app — Today shows what is due today (overdue included) and meetings this week; a Meetings screen lists upcoming meetings by day and schedules new ones (pick client → when). Phone reminders 30 min before meetings and at the due time of follow-ups (local notifications, kept in step with the server, cleared on sign-out). API: GET /me/work (my open / done work across clients).',
      'Phone app — voice: a mic next to Ask AI, notes, call notes and meeting minutes turns speech into text with the phone’s own (free) engine; language in Me › Settings (English, हिंदी, ಕನ್ನಡ, தமிழ், తెలుగు, मराठी). Installed app only (Expo Go keeps the keyboard mic).',
      'Phone app — Android call log (opt-in): after a call made from the app, the result sheet is filled in from the phone’s own record of that one call (connected + duration, or not connected). Personal calls are never read; nothing is saved without a tap.',
      'Phone app — installable APK built in Expo’s cloud (project @sfjbs/sfjbs-sales), talking to the deployed core service.',
      'AI (web and phone) was failing because the Anthropic API key in core-service was rejected (401 invalid x-api-key) — needs a new key in .env and on Cloud Run.',
    ],
  },
  {
    date: '2026-11-17',
    items: [
      'Clients list: "CSR year" and "CSR spent" are separate columns, both show the latest year and both sort from the header (newest year / biggest spend first). Clicking either opens every year’s CSR figures in a dialog.',
      'Top bar: a red "Report bug" button on every page (screen captured for you, Ctrl⇧B still works). After sending, "Copy link" shares the ticket.',
      'Run results page (/pipeline-runs/<run>): every row a run touched, marked New / Changed (old → new, struck through) / Already there / Kept CRM value / Locked, with All · New · Changed · Unchanged filters. Offices also list the ones already on file that the run did not find. "Run all steps" shows each step in turn.',
      'When a run you started finishes, a "Results are in" pop-up offers "See results"; a run that found nothing shows a short note. The finished-run notification and the runs tray open the results page too.',
      'Each run now records what it did to every row (viewData.changes), including the old value it replaced — before this, replaced CSR figures, programmes and report files kept no old value.',
      'AI understanding layer: (1) financial years — "2025 26", "2025-26", "FY 24-25", "25-26" all work, and year filters now actually match the stored years (every year-filtered report used to come back empty); for CSR, "this year" = latest full year, "last year" = the one before, "this FY" = the running year. (2) a client named in the request filters every block to that client; partial names ("tata consultancy") find the one client they belong to. (3) "open <client>" goes to its page; "<client> details / report" builds a one-client report — both without an AI call. (4) cities and states (Bangalore / Bengaluru, Karnataka) are recognised and always applied. (5) "CSR" next to money words means CSR money, not the CSR service line.',
      'New AI reports: CSR money by industry / category / business unit / state; "clients that spent more than 10 crore" (amount range). The client page "generate a report" now shows CSR by year + SPOCs.',
      'AI honesty: an answer whose blocks are all empty is logged as "empty" (not success) and never remembered; the extra list under a chart is no longer added when it would show the wrong clients.',
      'AI answers questions: "what is CSR obligation", "how much did they spend", "how many SPOCs does this client have", "which client spent the most in 2024-25" are answered in words from live numbers (amounts in crore / lakh) — the canvas on screen is not changed. "What is …" questions about CRM words (obligation, budget, spent, unspent, Schedule VII, implementing agency, FY, SPOC, not set, data quality) are answered instantly without an AI call, with the matching figure from the canvas.',
      'A CSR figure no client has is shown as "not recorded", never ₹0 (KPI boxes), and left out of the CSR-by-year chart. Note: CSR obligation is not recorded for any client yet (0 of 156 years) — the pipeline does not read it.',
      'AI: ask or show is decided by the words, not guessed — a question ("which team is working on this client?", "how many offices does it have?") is answered in words and the canvas stays; "show / add / list …" adds a block to the canvas and keeps the others. "This client", "it", "its" mean the client the canvas is about.',
      'New AI reports about a client: its offices (head office / branches / factories), who works on it (assigned people, SPOC handlers, who acted lately, with role, manager, team lead, business unit), its CSR programmes, and recent activity.',
      'Report a problem: the AI assistant (voice mic, clap wake-up, panels) is switched off while the form is open or steps are recorded, and back on after. The recording is the page only (rrweb: clicks, scrolling, what is on screen) — no sound, no camera, no video.',
      'AI limits: the super admin is never limited — no daily command / canvas / export quota, no per-minute limit, and the "monthly budget used up" basic mode does not apply to them (usage is still counted on the usage page). Everyone else keeps their limits.',
      'Security: removed a startup log line that printed the backend secrets (JWT secret, SMTP password) to the console.',
    ],
  },
  {
    date: '2026-11-16',
    items: [
      'Right-click menu on every table row (actions, copy, open in new tab, select, hide column) with a one-time tip; the ⋯ button stays.',
      'Speed: related data now loads in one database query — clients list 3 s → 0.55 s, SPOCs 0.8 s → 0.2 s, sign-in check 0.6 s → 0.13 s.',
      'AI canvas code loads only when the canvas is opened.',
      'Slow-request meter on the backend (Server-Timing header, [slow] log lines).',
      'Org chart page (/org) and "Reporting tree" tab in Admin → Org structure.',
      'This "What\'s built" page.',
      'Report a problem / Suggest a feature: screenshot, ~2-minute screen replay, errors, failed calls and clicks attached; "Record the steps"; automatic diagnosis matched to server errors; optional AI diagnosis; separate bug and idea pipelines; /support pages.',
      'Every API response carries X-Request-Id; the server keeps its last 300 errors for bug tickets.',
      'Client page vs old CASPA page re-checked section by section; added: sub category, LinkedIn employees, Listed, foundation name / website, market cap, CSR spent band, total beneficiaries, head-office GPS.',
      'Reports & attachments “By year” grid (BRSR for listed only, CSR report, impact, annual report, action plan + CSR budget / spent / unspent), + in a cell uploads for that year.',
      'SDG mapping on CSR programmes (picker, column, export).',
      'Import from Excel / CSV for branch offices and CSR programmes (template, preview, skipped rows with reasons).',
      'Comments / observations under every client-page section; Meetings section on the client page.',
      'Client page re-ordered: Client information first, then sales Activity & tasks, then the rest. Technographics taken off the page.',
      'New "CSR skilling programmes" section like CASPA: attachments by year, add / replace for a year (amounts + files, one Save), saved programmes (summary or all details), add programmes in rows, Excel import.',
      'Sales assets and Marketing assets sections (pitch deck, sales brief, generic / personalised email, LinkedIn, WhatsApp) — work-in-progress cards; the personalised email shows the real draft.',
      'Engine activity (pipeline runs, machine-made log entries) hidden by default — "Show engine activity" buttons on the client page and in Activity.',
      'Exports (tables, reports, AI canvas, client export details, AI usage) are for the super admin only — hidden in the app and refused by the server.',
      'Copying is off for everyone but the super admin: no text selection, copy / cut blocked (input boxes still work), copy items removed from menus.',
      'Colour themes: Blue, Indigo, Violet, Teal, Rose, Orange, Graphite — pick from the account menu or Settings → Preferences; works in light and dark, remembered per device. Graphite is now the default.',
      'Screenshot protection for everyone but the super admin: printing / Save as PDF prints a blank page, and the page blurs while the window is out of focus. (The faint name/email watermark was removed on 11 Dec 2026 — no longer wanted.)',
    ],
  },
  {
    date: '2026-11-14',
    items: [
      'AI actions with confirm + Undo (assign clients, reassign SPOCs, set sales status).',
      'Recycle bin for every change with restore and undo.',
      'Free-hand read-only AI questions for the super admin.',
      'Page-aware assistant: explain, show stats, filters, go back; voice made more responsive.',
      'Client assignments filled from SPOC handlers (158 rows).',
    ],
  },
  {
    date: '2026-11-13',
    items: [
      'SPOC page rebuilt Zoho-style with inline editing and all CASPA SPOC fields.',
      'Activity & tasks panel (comments, calls, emails, WhatsApp, meetings, tasks) on SPOC and client pages.',
      'Client information edits in place.',
      'AI threads, memory and "Do you mean…".',
    ],
  },
  {
    date: '2026-11-12',
    items: [
      'Sales marks from CASPA: key account star, projects, CSR eligible, SPOC data flag, ERP, bulk update.',
    ],
  },
  {
    date: '2026-11-11',
    items: [
      'Slate + blue theme, new column bar, column access by role, client page redesign, CSR view switch.',
    ],
  },
  {
    date: '2026-11-06',
    items: ['AI assistant layer: command mode, canvas, voice assistant, usage & quotas.'],
  },
  {
    date: '2026-11-05',
    items: ['Table UX: column chips, templates, full ₹ amounts, auto-hiding bars, scroll loading.'],
  },
  {
    date: '2026-11-03',
    items: ['Office map and landing globe; branch finder connected as a second engine.'],
  },
  {
    date: '2026-10-27',
    items: [
      'Pipeline engine connected end to end; outreach board; run slots and rerun rules; system alerts.',
    ],
  },
];
