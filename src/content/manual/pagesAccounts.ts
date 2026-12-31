// File: pagesAccounts.ts
// Path: src/content/manual/pagesAccounts.ts
//
// User manual — the "Accounts" group: Clients (list, profile, new), SPOCs (list, profile, new),
// Assignments, Key accounts and the Office map. Written from the page code; keep in step with it.

import type { ManualPage } from './types';

export const ACCOUNTS_PAGES: ManualPage[] = [
  // ───────────────────────────────────────────────────────────── /clients
  {
    route: '/clients',
    title: 'Clients',
    group: 'Accounts',
    what: 'One big table of every organisation you work with — companies (B2B), government bodies (B2G) and institutions (B2I) — with their profile, CSR figures, offices, reports and who works them.',
    when: 'Sales, CSR and data staff open it every day to find a client, narrow the list down and open a profile. Managers use it to assign people, activate new clients and keep saved layouts for the team.',
    perm: 'clients.read',
    tourId: 'clients',
    howTo: [
      {
        task: 'Find one client quickly',
        steps: [
          'Press / (or click the search box at the top).',
          'Type part of the name, short name or CIN.',
          'Click the row to open the client. Ctrl/⌘-click opens it in a new tab.',
        ],
      },
      {
        task: 'See only one business unit or service line (e.g. colleges we do CSR work with)',
        steps: [
          'Click the blue switch next to the page title (it reads “All business units” at first).',
          'Under Business unit pick B2B, B2G or B2I.',
          'Under Service line pick KaaS, TaaS or CSR (or leave “All service lines”).',
          'The title, search hint and columns change to suit that choice, and two chips show the filter.',
          'To land here every time, open the switch again and click “Make this my default view”.',
        ],
      },
      {
        task: 'Filter the list and keep it as a template',
        steps: [
          'Click Filters. Type in “Find a filter” (e.g. state, NAAC, added by) if you cannot see the one you want.',
          'Click a filter cell, tick the values you want and repeat for other filters.',
          'Click “Apply filters”. Each filter now shows as a chip above the table.',
          'Open Templates (bookmark button) → “Save current as template”, give it a name and Save.',
        ],
      },
      {
        task: 'Choose which columns you see and keep them',
        steps: [
          'Click Columns (or the blue “+ Columns” tab on the right edge of the table).',
          'Under “Add columns” click a column to add it at the end, or “Add all” for a whole group.',
          'Under “On screen” drag a column to move it, or click × to hide it.',
          'Click “Save as my default” so these columns come back for this business unit view.',
          'Click Standard any time to go back to the normal columns.',
        ],
      },
      {
        task: 'Assign people to many clients at once',
        perm: 'clients.assign',
        steps: [
          'Tick the box at the start of each client row (or the top box for the whole page).',
          'In the bar that appears at the bottom, click Assign.',
          'Choose Add, Remove or Replace, pick the people and add a note if you like.',
          'Click Save. The people you add are notified.',
        ],
      },
      {
        task: 'Activate (approve) new clients',
        perm: 'clients.approve',
        steps: [
          'Click Filters → Status → tick “Pending approval” → Apply filters.',
          'Tick the clients you have checked.',
          'Click Activate in the bottom bar. Deactivate does the opposite.',
        ],
      },
    ],
    controls: [
      {
        label: 'Business unit / service line switch (next to the title)',
        does: 'Shows only one business unit (B2B, B2G, B2I or all) and/or one service line (KaaS, TaaS, CSR…), and swaps in the columns that suit it.',
      },
      {
        label: 'Make this my default view (in the switch menu)',
        does: 'Saves the business unit, service line, filters and columns you are on now as the list you land on when you open Clients.',
      },
      {
        label: 'Clear my default view (in the switch menu)',
        does: 'Removes your landing view so the page opens with the standard list again.',
      },
      {
        label: 'Search box',
        does: 'Finds clients by name, short name or CIN as you type; press / to jump into it and × to clear it.',
      },
      {
        label: 'Filters',
        does: 'Opens the filter window with every filter grouped by topic; the number on the button is how many filters are on.',
      },
      {
        label: 'Filters window — Find a filter',
        does: 'Searches the filters themselves by name, group or hint so you do not have to scroll.',
      },
      {
        label: 'Filters window — a filter cell',
        does: 'Opens that filter’s picker (tick values, type text, pick dates or a range); several values in one filter mean “any of them”.',
      },
      {
        label: 'Filters window — From other views',
        does: 'Unfolds filters that belong to other business units, for the rare time you need one.',
      },
      {
        label: 'Filters window — Reset all / Cancel / Apply filters',
        does: 'Reset all empties your choices, Cancel closes without changing anything, Apply filters updates the table.',
      },
      {
        label: 'Filter chips (above the table)',
        does: 'Show each active filter; click a chip to change it, × to remove it, or Reset to remove them all.',
      },
      {
        label: 'Templates (bookmark button)',
        does: 'Lists your saved templates and shared ones; click one to apply its search, filters, sort, columns and row height.',
      },
      {
        label: 'Templates — ☆ star',
        does: 'Makes that template open automatically whenever you open this page (unless your link already has filters).',
      },
      {
        label: 'Templates — bin icon',
        does: 'Deletes one of your own templates after you confirm.',
      },
      {
        label: 'Templates — Update “name”',
        does: 'Overwrites the template you have open with what is on screen now (your own templates only).',
      },
      {
        label: 'Templates — Save current as template',
        does: 'Saves the current search, filters, sort, columns and row height under a name, optionally to open by default.',
      },
      {
        label: 'Save template — Share with everyone',
        does: 'Lets everyone apply your template; they still only see clients inside their own access.',
        perm: 'views.share',
      },
      {
        label: 'Templates — Clear template',
        does: 'Stops using the template and clears the filters.',
      },
      {
        label: 'Columns',
        does: 'Opens or closes the column bar where you add, hide and reorder columns.',
      },
      {
        label: 'Column bar — Find a column',
        does: 'Filters the column chips by name.',
      },
      {
        label: 'Column bar — On screen chips',
        does: 'Drag a chip to move that column; × hides it.',
      },
      {
        label: 'Column bar — Add columns / Add all',
        does: 'Click a hidden column to add it at the end of the table, or Add all for a whole coloured group.',
      },
      {
        label: 'Column bar — Compact / Comfortable rows',
        does: 'Saves your preferred row height with your layout and templates.',
      },
      {
        label: 'Column bar — Standard',
        does: 'Puts back the normal columns for the business unit view you are in.',
      },
      {
        label: 'Column bar — My default',
        does: 'Puts back the columns you saved as your own default for this view (greyed out until you save one).',
      },
      {
        label: 'Column bar — Save as my default',
        does: 'Remembers the columns on screen as your default for this business unit / service line view, on any computer.',
      },
      {
        label: 'Column bar — Save as template',
        does: 'Opens the same “Save as template” window as the Templates menu.',
      },
      {
        label: 'Column bar — Column access',
        does: 'Lets an admin choose which roles may see which columns.',
        perm: 'roles.assign_permissions',
      },
      {
        label: '+ Columns tab (right edge of the table)',
        does: 'Opens the column bar from anywhere without scrolling; Hide under it closes the bar.',
      },
      {
        label: 'Row count and paging (top right)',
        does: 'Shows how many clients match; switch between Scroll (more rows load as you scroll) and Pages, and choose 10, 25, 50 or 100 rows at a time.',
      },
      {
        label: 'Focus the table (panel icon)',
        does: 'Hides the search, filters and panels above the grid so the rows get the whole screen; “Show controls” brings them back.',
      },
      {
        label: 'Help (?)',
        does: 'Opens quick answers about the clients page in a side panel.',
      },
      {
        label: '+ New client (shortcut N)',
        does: 'Opens the New client page.',
        perm: 'clients.create',
      },
      {
        label: 'More (⋯) — Stats',
        does: 'Shows count cards and breakdowns (status, industry, state, business unit…) for the clients that match; click a bar to filter by it.',
      },
      {
        label: 'More (⋯) — Filter panel',
        does: 'On wide screens, shows every filter as a tick-list on the left of the table with its own Apply filter and Clear buttons and your saved views on top.',
      },
      {
        label: 'More (⋯) — Columns',
        does: 'Opens or closes the column bar.',
      },
      {
        label: 'More (⋯) — Full screen',
        does: 'Lifts the table over the whole window; Esc or “Exit full screen” returns.',
      },
      {
        label: 'More (⋯) — Export',
        does: 'Downloads the shown columns as CSV or Excel, either this page or every matching client, with extra sheets for nested data.',
        superAdmin: true,
      },
      {
        label: 'Column heading name',
        does: 'Click to sort by that column; click again to reverse, a third time to switch sorting off.',
      },
      {
        label: 'Funnel icon in a column heading',
        does: 'Sorts that column (A→Z / Z→A or Low→High / High→Low) and filters it by its values with counts, text, numbers or dates; “Clear filter” removes it.',
      },
      {
        label: 'Drag a column heading',
        does: 'Moves that column left or right (the first column and the select box stay fixed).',
      },
      {
        label: '▶ button beside the select-all box',
        does: 'Shows or hides the run columns (Run all, Reports, Find offices) right after the client name.',
      },
      {
        label: 'Select boxes (each row / select-all)',
        does: 'Tick clients to act on them together; the ticks stay while you scroll or page.',
        anyPerm: ['clients.assign', 'clients.approve'],
      },
      {
        label: 'Click a row',
        does: 'Opens that client’s profile; Ctrl/⌘-click opens it in a new tab.',
      },
      {
        label: 'Right-click a row (or its ⋯ button)',
        does: 'Opens the row menu: Open, the actions below, Open in new tab, Select row and Hide this column.',
      },
      {
        label: 'Row menu — Edit',
        does: 'Opens the client profile straight in Edit mode.',
        perm: 'clients.update',
      },
      {
        label: 'Row menu — Add SPOC',
        does: 'Opens the New SPOC page with this client already filled in.',
        perm: 'spocs.create',
      },
      {
        label: 'Row menu — Assign people',
        does: 'Opens “Who works this client?” to set the people on the client.',
        perm: 'clients.assign',
      },
      {
        label: 'Row menu — Delete',
        does: 'Removes the client from lists and reports after you confirm; its history is kept for audit.',
        perm: 'clients.delete',
      },
      {
        label: 'Row menu — Copy cell / Copy row',
        does: 'Copies the clicked cell or the whole row to the clipboard.',
        superAdmin: true,
      },
      {
        label: '★ Key account cell',
        does: 'Adds or removes you as a key-account holder of that client; the number shows how many others hold it.',
      },
      {
        label: 'CSR eligible / Projects cells',
        does: 'Change the client’s CSR-eligible mark or project tags right in the table.',
        perm: 'clients.update',
      },
      {
        label: 'CSR year / CSR spent cells',
        does: 'Open every year of the client’s CSR figures in a pop-up.',
      },
      {
        label: 'Branch offices count',
        does: 'Opens the client’s offices as a small table.',
      },
      {
        label: 'Reports, Approved SPOCs, CSR years, Programmes, Email packs counts',
        does: 'Open a side sheet with that client’s Reports, SPOCs, CSR figures and Emails without leaving the list.',
      },
      {
        label: 'Run buttons in the step columns',
        does: 'Start that pipeline step (find reports, find offices, run all…) for the client; email steps also need outreach rights.',
        perm: 'step_runs.run',
      },
      {
        label: 'Bottom bar — Assign',
        does: 'Adds, removes or replaces the people on every ticked client.',
        perm: 'clients.assign',
      },
      {
        label: 'Bottom bar — Activate / Deactivate',
        does: 'Changes the status of every ticked client and tells you how many were updated or skipped.',
        perm: 'clients.approve',
      },
      {
        label: 'Bottom bar — ×',
        does: 'Clears the ticks.',
      },
    ],
    tips: [
      'New clients start as Pending until someone with approval rights activates them — filter by Status to find them.',
      'Your columns, row height and page size are saved for you and follow you to any computer; the search and filters stay in the page link, so you can share a link to a filtered list.',
      'Right-click any row for its actions — no need to scroll to the last column.',
      'Business unit (B2B / B2G / B2I) is what a client is; service line (KaaS / TaaS / CSR) is what we sell them. A CSR client can sit under any business unit.',
    ],
  },

  // ───────────────────────────────────────────────────────────── /clients/[id]
  {
    route: '/clients/[id]',
    title: 'Client profile',
    group: 'Accounts',
    what: 'Everything about one client: a printed-style report of its profile, CSR figures, programmes, offices and people, followed by the day-to-day work — activity, tasks, meetings, campaigns and outreach.',
    when: 'Anyone working a client opens it to log calls, emails and meetings, plan tasks and read the client’s history. Data staff use Edit to fill missing details, offices, CSR figures and reports; approvers change the status.',
    perm: 'clients.read',
    tourId: 'client-detail',
    howTo: [
      {
        task: 'Log a call you just made',
        perm: 'client_notes.create',
        steps: [
          'Open the “Activity & tasks” section (it is open by default).',
          'Click Call in the composer row.',
          'Pick the SPOC in “About” (or leave “The whole client”).',
          'Click Connected or Not connected, type what they said, and set “Call again on” if a follow-up is needed.',
          'Click “Save call”. A follow-up date becomes a call task in the open work list.',
        ],
      },
      {
        task: 'Add a task or a reminder',
        perm: 'client_notes.create',
        steps: [
          'In “Activity & tasks” click Task.',
          'Type what needs doing, pick a due date and who it is assigned to.',
          'Click “Add task”. It shows under open work with Start and Done buttons.',
          'When it is finished click Done, add a short note and “Save & close”.',
        ],
      },
      {
        task: 'Book a meeting and record its minutes',
        perm: 'client_notes.create',
        steps: [
          'Open the Meetings section and click “+ New meeting”.',
          'Fill in the SPOC, date and agenda and save it.',
          'After the meeting, open it from the list (or “Open meeting” in open work) and add the minutes, proposal and revenue.',
        ],
      },
      {
        task: 'Fill in missing details, offices or reports',
        perm: 'clients.update',
        steps: [
          'Click Edit at the top right. The page turns into forms, all data sections open.',
          'Click an empty value under Client information and type it in.',
          'Use “Add office”, “Add year”, “Add programme” or Upload in the matching section.',
          'Click Save in the top bar (or Cancel to throw the changes away).',
        ],
      },
      {
        task: 'Change the client’s status (approve it)',
        perm: 'clients.approve',
        steps: [
          'Click Edit at the top right.',
          'Click More in the editing bar.',
          'Under Status pick Active, Inactive or Pending.',
        ],
      },
      {
        task: 'Add a SPOC to this client',
        perm: 'spocs.create',
        steps: [
          'Click Edit, then More → Add SPOC (or use “Add SPOC” in the SPOC details section).',
          'The New SPOC page opens with this client filled in.',
          'Fill in the person’s details and click “Add SPOC”.',
        ],
      },
    ],
    controls: [
      {
        label: 'Download PDF',
        does: 'Prints the client report to a PDF, one sheet per page.',
        superAdmin: true,
      },
      {
        label: 'Edit',
        does: 'Turns the page into forms for the data sections (information, offices, CSR, reports, SPOCs).',
        perm: 'clients.update',
      },
      {
        label: 'Client report (pages 1–5)',
        does: 'Read-only summary: company or body profile, CSR & financials, CSR programmes, offices & technology, people & documents.',
      },
      {
        label: 'Section bar (click anywhere on it)',
        does: 'Opens or closes that section; the page remembers which ones you keep open.',
      },
      {
        label: 'Activity & tasks — Comment / Call / Email / WhatsApp / Meeting / Task',
        does: 'Picks what you are logging or planning; the form below changes to match.',
        perm: 'client_notes.create',
      },
      {
        label: 'Activity & tasks — About',
        does: 'Tags the entry to one SPOC of this client, or to the whole client.',
        perm: 'client_notes.create',
      },
      {
        label: 'Activity & tasks — Connected / Not connected (Call)',
        does: 'Records whether the call went through; with a “Call again on” date it also creates a follow-up call task.',
        perm: 'client_notes.create',
      },
      {
        label:
          'Activity & tasks — Post comment / Save call / Log email sent / Log WhatsApp sent / Add meeting / Add task',
        does: 'Saves the entry to the client’s timeline (comments also notify the people on the client).',
        perm: 'client_notes.create',
      },
      {
        label: 'Open work — Start',
        does: 'Marks an open task as in progress.',
        perm: 'client_notes.create',
      },
      {
        label: 'Open work — Done / Call done / Meeting done',
        does: 'Opens a short note box; “Save & close” closes the item with that note.',
        perm: 'client_notes.create',
      },
      {
        label: 'Open work — Reopen',
        does: 'Puts a closed item back on the open list.',
        perm: 'client_notes.create',
      },
      {
        label: 'Open work — bin icon',
        does: 'Removes an open item; only its creator, its assignee or a super admin sees it.',
        perm: 'client_notes.create',
      },
      {
        label: 'Open work — Open meeting',
        does: 'Unfolds the meeting form under its row for minutes, proposal and revenue.',
      },
      {
        label: 'Show N done',
        does: 'Shows the closed tasks, calls and meetings as well.',
      },
      {
        label:
          'Timeline chips (All, Comments, Calls, Emails, WhatsApp, Meetings, Tasks, Status, Changes, Other)',
        does: 'Filter the timeline to one kind of entry.',
      },
      {
        label: 'Show engine activity (in the timeline)',
        does: 'Adds pipeline runs and other machine-written entries to the timeline.',
      },
      {
        label: 'Edit / delete comment (pencil / bin on a comment)',
        does: 'Edits or deletes your own comment.',
      },
      {
        label: 'Delete someone else’s comment',
        does: 'Lets a manager remove comments written by others.',
        perm: 'client_notes.delete_any',
      },
      {
        label: 'Meetings — + New meeting',
        does: 'Opens a meeting form at the top of the list; it saves straight away.',
        perm: 'client_notes.create',
      },
      {
        label: 'Meetings — Export to Excel',
        does: 'Downloads every meeting of this client.',
        superAdmin: true,
      },
      {
        label: 'Meetings — a meeting row',
        does: 'Unfolds the meeting with its minutes, proposal, revenue, MOU, files and sign-off.',
      },
      {
        label: 'Sales assets / Marketing assets',
        does: 'Will hold the pitch deck, sales brief and per-SPOC email, LinkedIn and WhatsApp templates; most buttons show “Coming soon” for now.',
      },
      {
        label: 'Campaigns & WhatsApp',
        does: 'Lists every email and WhatsApp campaign that reached this client’s SPOCs, per campaign and per SPOC; click a SPOC row for its full history.',
      },
      {
        label: 'Client & SPOC history',
        does: 'One timeline of mails, replies, WhatsApp, calls, meetings, proposals and deals across every SPOC.',
      },
      {
        label: 'Outreach',
        does: 'Shows the outreach email packs (first mail + follow-ups) with their review, sent and outcome tracking.',
        perm: 'outreach.read',
      },
      {
        label: '▶ step pills on a section bar',
        does: 'Run the pipeline step that fills that section; each pill shows how its last run went.',
        perm: 'step_runs.run',
      },
      {
        label: 'Comments / observations — Add (foot of a section)',
        does: 'Adds a note about that section; it also appears in Activity & tasks.',
        perm: 'client_notes.create',
      },
      {
        label: 'Show / Hide engine activity (bottom of the page)',
        does: 'Shows or hides the Engine activity section with this client’s pipeline runs.',
        perm: 'step_runs.read',
      },
      {
        label: 'Engine activity — Run / Run all steps',
        does: 'Starts one pipeline step or all of them for this client.',
        perm: 'step_runs.run',
      },
      {
        label: 'Engine activity — Stop',
        does: 'Stops a run that is queued or running.',
        perm: 'step_runs.cancel',
      },
      {
        label: 'Edit mode — Cancel / Save',
        does: 'Cancel throws away your unsaved changes; Save stores them all (the bar shows how many are unsaved).',
        perm: 'clients.update',
      },
      {
        label: 'Edit mode — More → Run all steps',
        does: 'Opens the run dialog for every pipeline step on this client.',
      },
      {
        label: 'Edit mode — More → Add SPOC',
        does: 'Opens the New SPOC page for this client.',
        perm: 'spocs.create',
      },
      {
        label: 'Edit mode — More → Status',
        does: 'Changes the client to Pending, Active or Inactive.',
        perm: 'clients.approve',
      },
      {
        label: 'Edit mode — More → Delete client',
        does: 'Deletes the client after you confirm and returns you to the list; history is kept.',
        perm: 'clients.delete',
        superAdmin: true,
      },
      {
        label: 'Client information — click a value',
        does: 'Edits that field in place; filled values are locked (🔒) unless you are a super admin.',
        perm: 'clients.update',
      },
      {
        label: 'Client information — Assign / Change (Assigned Sales)',
        does: 'Opens “Who works this client?” to set the sales people on it. A B2B client also has its own KaaS and TaaS sales people: pick the list under “For”.',
        perm: 'clients.assign',
      },
      {
        label: 'Branch offices — Show map',
        does: 'Shows the client’s offices on a map.',
      },
      {
        label: 'Branch offices — Add office / Import from Excel',
        does: 'Adds one office by hand or many from a sheet.',
        perm: 'client_locations.create',
      },
      {
        label: 'Branch offices — Edit',
        does: 'Changes an existing office (super admins only, in edit mode).',
        perm: 'client_locations.update',
      },
      {
        label: 'Branch offices — Remove',
        does: 'Removes an office; SPOCs linked to it keep the link in history.',
        perm: 'client_locations.delete',
      },
      {
        label: 'CSR skilling programmes — Add / replace for a year',
        does: 'Saves one financial year’s budget, spent and unspent amounts plus one file per report type.',
        anyPerm: ['client_documents.upload', 'client_financials.update'],
      },
      {
        label: 'CSR skilling programmes — Add programme(s) / Full form / Import',
        does: 'Adds CSR programmes in rows, through the full form, or from a sheet.',
        perm: 'client_programs.create',
      },
      {
        label: 'Saved programmes — edit / unlock / delete',
        does: 'Changes, hands back to the pipeline, or deletes a saved programme.',
        anyPerm: ['client_programs.update', 'client_programs.delete'],
      },
      {
        label: 'CSR figures & financials — Add year',
        does: 'Adds a financial year of CSR spend or company financials.',
        perm: 'client_financials.update',
      },
      {
        label: 'Reports & attachments — Upload',
        does: 'Uploads a report for a type and financial year; uploading again replaces it.',
        perm: 'client_documents.upload',
      },
      {
        label: 'Reports & attachments — Download',
        does: 'Downloads a saved report or attachment.',
        perm: 'client_documents.read',
      },
      {
        label: 'Reports & attachments — Delete',
        does: 'Deletes a saved report or attachment.',
        perm: 'client_documents.delete',
      },
      {
        label: 'SPOC details — table',
        does: 'This client’s SPOCs with search, filters and columns; click a row to open the SPOC.',
        perm: 'spocs.read',
      },
      {
        label: 'SPOC details — + Add SPOC',
        does: 'Opens the New SPOC page with this client filled in.',
        perm: 'spocs.create',
      },
    ],
    tips: [
      'The edit rule: everyone with edit rights can fill empty fields and add new rows; changing a value that is already filled is for a super admin.',
      'Link to a section with ?tab= in the address, e.g. ?tab=branches — it opens and scrolls there.',
      'Notes and comments notify the people working the client, so keep them short and useful.',
    ],
  },

  // ───────────────────────────────────────────────────────────── /clients/new
  {
    route: '/clients/new',
    title: 'New client',
    group: 'Accounts',
    what: 'A form to add a new client — a company, a government body or an institution.',
    when: 'Anyone allowed to add clients uses it when a new organisation comes up; every “New client” button, quick-add and the N key lead here.',
    perm: 'clients.create',
    howTo: [
      {
        task: 'Add a client',
        steps: [
          'Pick the Type: Company, Government or Institution.',
          'Type the client name (required) and, if known, the short name.',
          'Pick the Business unit and fill what you know — website, LinkedIn, head office city and state.',
          'Click “Create client”. You land on the new client’s page.',
          'The client stays Pending until someone with approval rights activates it.',
        ],
      },
    ],
    controls: [
      {
        label: 'Type (Company / Government / Institution)',
        does: 'Sets what the client is and shows the sections that fit it.',
      },
      {
        label: 'Client name / Short name',
        does: 'The full name (required) and a short name such as an acronym.',
      },
      {
        label: 'CIN, Industry, Category, Employees, Employee size',
        does: 'Company details, shown for companies only.',
      },
      { label: 'Business unit', does: 'Puts the client under B2B, B2G or B2I.' },
      {
        label: 'Contact & group',
        does: 'Office email, office phone and the company group it belongs to.',
      },
      {
        label: 'Registration (companies)',
        does: 'Ownership, listed or not, company class and year of incorporation.',
      },
      {
        label: 'CSR profile (companies)',
        does: 'CSR role, CSR eligible yes / no, and the foundation and its website.',
      },
      {
        label: 'Government body (government)',
        does: 'Tier, body type, ministry, department, state skill body, sector, scheme type, tender portal, tender authority and priority.',
      },
      { label: 'Online', does: 'Website and LinkedIn page.' },
      {
        label: 'Head office (optional)',
        does: 'The address you enter becomes the client’s first (primary) office.',
      },
      {
        label: 'Create client',
        does: 'Saves the client as Pending and opens its page.',
      },
      { label: 'Cancel', does: 'Leaves without saving.' },
    ],
    tips: [
      'Search the Clients list first so you do not add the same client twice.',
      'You only need the name to start — SPOCs, offices and CSR figures can follow on the client page.',
    ],
  },

  // ───────────────────────────────────────────────────────────── /spocs
  {
    route: '/spocs',
    title: 'SPOCs',
    group: 'Accounts',
    what: 'A table of every SPOC (contact person) at your clients — who owns them, how reachable they are and where they stand in sales.',
    when: 'Sales and CSR staff use it to find people to call or email, mark leads and keep data clean; managers use it to reassign SPOCs and update many at once.',
    perm: 'spocs.read',
    tourId: 'spocs',
    howTo: [
      {
        task: 'See only my SPOCs, or the ones ready to contact',
        steps: [
          'Use the quick switch at the top: All SPOCs, My SPOCs, Ready to contact or Inactive.',
          'Add more with Filters if you need (e.g. state, sales status).',
          'Click a row to open the SPOC.',
        ],
      },
      {
        task: 'Mark leads as MQL / SQL or flag them to call today',
        perm: 'spocs.update',
        steps: [
          'For one SPOC, click the Lead (MQL / SQL) cell in its row and pick a stage or “Call today”.',
          'For many, tick their rows, click “Mark lead” in the bottom bar and pick the stage or call flag.',
        ],
      },
      {
        task: 'Change one field on many SPOCs',
        perm: 'spocs.update',
        steps: [
          'Tick the SPOCs.',
          'Click “Update field” in the bottom bar.',
          'Pick the field (Sales status, Data flag, Projects or ERP) and the value.',
          'Apply. The ticks clear when it is done.',
        ],
      },
      {
        task: 'Give SPOCs to another person',
        perm: 'spocs.assign',
        steps: [
          'Tick the SPOCs (or use Reassign in a row’s menu for one).',
          'Click Reassign in the bottom bar.',
          'Pick the new owner and add a reason.',
          'Save. Anything you were not allowed to move is reported as skipped.',
        ],
      },
    ],
    controls: [
      {
        label: 'Business unit / service line switch (next to the title)',
        does: 'Filters the SPOCs to one business unit and/or service line (it does not change columns here).',
      },
      {
        label: 'Quick switch — All SPOCs / My SPOCs / Ready to contact / Inactive',
        does: 'Shows everyone, only SPOCs you handle, only those whose data quality is Ready, or deactivated SPOCs.',
      },
      {
        label: 'Search box',
        does: 'Finds SPOCs by name, email or designation; press / to jump into it.',
      },
      {
        label: 'Filters',
        does: 'Opens the filter window (client, lead stage, call priority, handler, sales status, email status, quality, approval, location…).',
      },
      {
        label: 'Filter chips',
        does: 'Show each active filter; click to change, × to remove, Reset to clear all.',
      },
      {
        label: 'Templates (bookmark button)',
        does: 'Apply, save, update, star as default or delete saved templates of filters and columns.',
      },
      {
        label: 'Templates — Share with everyone',
        does: 'Makes a template you save usable by everyone.',
        perm: 'views.share',
      },
      {
        label: 'Columns',
        does: 'Opens the column bar to add, hide and reorder columns, set row height and save your default.',
      },
      {
        label: 'Row count and paging',
        does: 'Shows how many SPOCs match; switch Scroll / Pages and pick 10, 25, 50 or 100 rows.',
      },
      {
        label: 'Focus the table (panel icon)',
        does: 'Hides everything above the grid; “Show controls” brings it back.',
      },
      { label: 'Help (?)', does: 'Opens quick answers about the SPOCs page.' },
      {
        label: '+ New SPOC (shortcut N)',
        does: 'Opens the New SPOC page.',
        perm: 'spocs.create',
      },
      {
        label: 'More (⋯) — Stats',
        does: 'Shows count cards and breakdowns for the SPOCs that match; click a bar to filter by it.',
      },
      {
        label: 'More (⋯) — Columns / Full screen',
        does: 'Opens the column bar, or lifts the table over the whole window (Esc to leave).',
      },
      {
        label: 'More (⋯) — Export',
        does: 'Downloads the shown columns as CSV or Excel, this page or every matching SPOC.',
        superAdmin: true,
      },
      {
        label: 'Column heading (SPOC, Added, Updated)',
        does: 'Click to sort; click again to reverse or switch sorting off.',
      },
      {
        label: 'Drag a column heading',
        does: 'Moves that column.',
      },
      {
        label: 'Click a row',
        does: 'Opens the SPOC’s page; Ctrl/⌘-click opens it in a new tab.',
      },
      {
        label: 'Right-click a row (or its ⋯ button) — Open',
        does: 'Opens the SPOC; the menu also has Open in new tab, Select row and Hide column.',
      },
      {
        label: 'Row menu — Edit',
        does: 'Opens the SPOC page straight in Edit mode.',
        perm: 'spocs.update',
      },
      {
        label: 'Row menu — Reassign',
        does: 'Moves an active SPOC to another owner.',
        perm: 'spocs.assign',
      },
      {
        label: 'Row menu — Deactivate',
        does: 'Takes an active SPOC off active lists after you confirm; history and assignments are kept.',
        perm: 'spocs.delete',
      },
      {
        label: 'Row menu — Copy cell / Copy row',
        does: 'Copies the clicked cell or the row to the clipboard.',
        superAdmin: true,
      },
      {
        label: '★ Key account cell',
        does: 'Stars the SPOC as your key contact; someone else’s star shows locked.',
        perm: 'spocs.update',
      },
      {
        label: 'Lead (MQL / SQL) cell',
        does: 'Sets the lead stage (Pre-MQL, MQL, SQL or clear) and the “Call today” flag.',
        perm: 'spocs.update',
      },
      {
        label: 'Select boxes',
        does: 'Tick SPOCs to act on them together.',
        anyPerm: ['spocs.update', 'spocs.assign'],
      },
      {
        label: 'Bottom bar — Update field',
        does: 'Sets Sales status, Data flag, Projects or ERP on every ticked SPOC.',
        perm: 'spocs.update',
      },
      {
        label: 'Bottom bar — Mark lead',
        does: 'Marks every ticked SPOC Pre-MQL, MQL or SQL, clears the stage, or sets / clears “call today”.',
        perm: 'spocs.update',
      },
      {
        label: 'Bottom bar — Reassign',
        does: 'Gives every ticked SPOC to one new owner.',
        perm: 'spocs.assign',
      },
    ],
    tips: [
      'A SPOC is a contact person at a client company; the handler is the person in our team who owns that relationship.',
      '“Ready to contact” means the data-quality check passed — start your calls and emails there.',
      'If you cannot see email or phone, your role does not include seeing contact details — ask your admin.',
    ],
  },

  // ───────────────────────────────────────────────────────────── /spocs/[id]
  {
    route: '/spocs/[id]',
    title: 'SPOC profile',
    group: 'Accounts',
    what: 'Everything about one SPOC: activity and tasks, lead journey, calls, meetings and revenue, a printed-style report, every field, email drafts, data quality, ownership and pipeline runs.',
    when: 'The SPOC’s handler and the sales team use it before and after every call or meeting; approvers approve SPOCs for outreach; managers reassign them.',
    perm: 'spocs.read',
    howTo: [
      {
        task: 'Log a call with its outcome',
        perm: 'spocs.update',
        steps: [
          'Go to the Calls section.',
          'Pick the call status, change the sales status if it moved, and type your remarks.',
          'For a “call again” status, pick the follow-up date and time — it becomes a call task.',
          'Save. The call shows in the call history below.',
        ],
      },
      {
        task: 'Add a comment, task or meeting for this SPOC',
        perm: 'client_notes.create',
        steps: [
          'Go to “Activity & tasks”.',
          'Pick Comment, Call, Email, WhatsApp, Meeting or Task.',
          'Fill it in and click the save button under it.',
        ],
      },
      {
        task: 'Approve the SPOC for outreach',
        perm: 'spocs.approve',
        steps: [
          'Click Edit at the top right.',
          'Click More in the editing bar.',
          'Click Approve (or Reject while it is still pending).',
        ],
      },
      {
        task: 'Ask to take over (or give up) a SPOC',
        steps: [
          'Click Edit, then More.',
          'Click “Request takeover” (or “Request release” if you own the SPOC).',
          'Give a reason and send. An approver decides.',
        ],
      },
    ],
    controls: [
      {
        label: 'Download PDF',
        does: 'Prints the SPOC report to a PDF.',
        superAdmin: true,
      },
      {
        label: 'Edit',
        does: 'Turns the field blocks into forms and shows the editing bar.',
        perm: 'spocs.update',
      },
      {
        label: 'Activity & tasks',
        does: 'The same composer, open work and timeline as on the client page, filtered to this SPOC.',
        perm: 'clients.read',
      },
      {
        label: 'Activity & tasks — composer',
        does: 'Logs a comment, call, email, WhatsApp, meeting or task against this SPOC.',
        perm: 'client_notes.create',
      },
      {
        label: 'Lead journey',
        does: 'Shows every step this SPOC has been through, newest first.',
      },
      {
        label: 'Calls — log call form',
        does: 'Saves a call with its status, remarks, sales status and follow-up date.',
        perm: 'spocs.update',
      },
      {
        label: 'Calls — call history',
        does: 'Lists every call logged for this SPOC.',
      },
      {
        label: 'Meetings & revenue',
        does: 'This SPOC’s meetings with minutes, proposals and revenue; book a new one here.',
      },
      {
        label: 'SPOC report',
        does: 'A read-only summary of the SPOC, shown when you are not editing.',
      },
      {
        label:
          'Field blocks (SPOC information, Contact, Location, Business, Additional details, Sales marks, Description, Record info)',
        does: 'Every field of the SPOC; in Edit mode you fill empty ones, a super admin can change filled ones.',
      },
      {
        label: 'Contact — email and phone',
        does: 'Shown only to roles allowed to see contact details.',
        perm: 'spocs.view_contact',
      },
      {
        label: 'Copy buttons beside values',
        does: 'Copy a value to the clipboard.',
        superAdmin: true,
      },
      {
        label: 'Email drafts',
        does: 'The outreach email packs written for this SPOC.',
        perm: 'outreach.read',
      },
      {
        label: 'Data quality',
        does: 'The SPOC’s quality score and what is missing or doubtful.',
      },
      {
        label: 'Ownership — Reassign',
        does: 'Moves the SPOC to another owner; the list shows every past owner, who gave it and when.',
        perm: 'spocs.assign',
      },
      {
        label: 'Pipeline runs',
        does: 'Pipeline runs that touched this SPOC.',
        perm: 'step_runs.read',
      },
      {
        label: 'Edit mode — Cancel / Save',
        does: 'Throws away or saves your unsaved changes.',
        perm: 'spocs.update',
      },
      {
        label: 'Edit mode — More → Approve / Reject',
        does: 'Approves the SPOC for outreach, or rejects one that is pending.',
        perm: 'spocs.approve',
      },
      {
        label: 'Edit mode — More → Reassign',
        does: 'Moves the SPOC to another owner.',
        perm: 'spocs.assign',
      },
      {
        label: 'Edit mode — More → Request release / Request takeover',
        does: 'Asks to give up a SPOC you own, or to take over one someone else owns.',
      },
      {
        label: 'Edit mode — More → Deactivate',
        does: 'Takes the SPOC off active lists after you confirm and returns to the SPOC list.',
        perm: 'spocs.delete',
        superAdmin: true,
      },
    ],
    tips: [
      'Sales status, call connected and notes can always be changed; other filled values are locked for everyone but a super admin.',
      'Log every call here — the follow-up date you set becomes a task so you do not forget it.',
      'The client name under the SPOC links to the client page.',
    ],
  },

  // ───────────────────────────────────────────────────────────── /spocs/new
  {
    route: '/spocs/new',
    title: 'New SPOC',
    group: 'Accounts',
    what: 'A form to add a contact person at a client.',
    when: 'Anyone allowed to add SPOCs uses it after meeting or finding a new contact; “Add SPOC” on a client opens it with the client filled in.',
    perm: 'spocs.create',
    howTo: [
      {
        task: 'Add a SPOC',
        steps: [
          'Pick the Client (already filled in if you came from a client).',
          'Pick the Handler — who in our team owns this relationship.',
          'Type the first name (required) and any details you have: designation, email, phone, LinkedIn.',
          'Fill the Business part (business unit, service line, sales status, office) if you know it.',
          'Click “Add SPOC”. You land on the new SPOC’s page.',
        ],
      },
    ],
    controls: [
      {
        label: 'Ownership — Client / Handler',
        does: 'The client the person works at and who owns the relationship; later changes go through Reassign.',
      },
      {
        label: 'Person',
        does: 'First name (required), last name, designation, department, seniority, total and current-org experience.',
      },
      { label: 'Contact', does: 'Email, phone and LinkedIn.' },
      {
        label: 'Business',
        does: 'Business unit, service line, sales status, the office they work at, source, email source, primary SPOC and notes.',
      },
      { label: 'Add SPOC', does: 'Saves the SPOC and opens their page.' },
      { label: 'Cancel', does: 'Leaves without saving.' },
    ],
    tips: [
      'Search SPOCs first by email to avoid adding the same person twice.',
      'New SPOCs usually need approval before outreach can use them.',
    ],
  },

  // ───────────────────────────────────────────────────────────── /assignments
  {
    route: '/assignments',
    title: 'Assignments',
    group: 'Accounts',
    what: 'Who works which client and who owns which SPOC today, the ones with nobody on them, and the history of every change.',
    when: 'Managers use it to assign sales people, transfer clients with their SPOCs and fix unowned SPOCs; anyone can check who is on a client. When a person leaves, use Admin → Handovers instead.',
    perm: 'clients.read',
    howTo: [
      {
        task: 'Assign people to clients',
        perm: 'clients.assign',
        steps: [
          'Open “Unassigned Clients” (or “Assigned Clients”).',
          'Tick the clients.',
          'Click “Assign Client”, pick the people and add a note if you like.',
          'Click “Assign Client” in the window to confirm.',
        ],
      },
      {
        task: 'Move clients and their SPOCs to one person',
        perm: 'clients.assign',
        steps: [
          'Tick the clients on “Assigned Clients”.',
          'Click “Transfer Client + SPOCs”.',
          'Pick who gets them; leave “Move the SPOCs at these clients too” on.',
          'Add a reason and confirm.',
        ],
      },
      {
        task: 'Give unowned SPOCs a new owner',
        perm: 'clients.assign',
        steps: [
          'Open “Unassigned SPOCs” — SPOCs whose owner is no longer an active user.',
          'Tick them and click “Reassign SPOC Owner”.',
          'Pick the new owner and confirm.',
        ],
      },
    ],
    controls: [
      {
        label:
          'Tabs — Assigned Clients / Assigned SPOCs / Unassigned Clients / Unassigned SPOCs / History',
        does: 'Switch what the table lists; History shows every assignment change with who did it and the note.',
      },
      {
        label: 'Mine / My team / Everyone',
        does: 'Narrows the list to your own, your team’s or everyone’s assignments.',
      },
      { label: 'Search', does: 'Finds a client (or a SPOC or client on the SPOC tabs).' },
      {
        label: 'All business units / All service lines',
        does: 'Narrows the list to one business unit and/or one service line.',
      },
      {
        label: 'Handovers link',
        does: 'Opens the Handovers screen for moving everything one person held when they leave.',
      },
      {
        label: 'Row ticks and select-all',
        does: 'Pick the rows the buttons act on.',
        perm: 'clients.assign',
      },
      {
        label: 'Assign Client',
        does: 'Adds the picked people to every ticked client.',
        perm: 'clients.assign',
      },
      {
        label: 'Transfer Client + SPOCs',
        does: 'Moves every ticked client — and, unless you switch it off, its SPOCs — to one person.',
        perm: 'clients.assign',
      },
      {
        label: 'Remove Assignment',
        does: 'Takes the picked people off every ticked client.',
        perm: 'clients.assign',
      },
      {
        label: 'Reassign SPOC Owner (SPOC tabs)',
        does: 'Gives every ticked SPOC to one new owner.',
        perm: 'clients.assign',
      },
      {
        label: 'Client / SPOC names',
        does: 'Open that client or SPOC.',
      },
      {
        label: 'KaaS / TaaS / CSR pills',
        does: 'Show how many SPOCs at the client sit in each service line, so you see which lines have someone on them.',
      },
    ],
    tips: [
      'Every change asks for an optional note — it is kept on the record and shown on the History tab.',
      'Assignments change who is on a client today; Handovers move everything a leaver held and can be reversed.',
    ],
  },

  // ───────────────────────────────────────────────────────────── /key-accounts
  {
    route: '/key-accounts',
    title: 'Key accounts',
    group: 'Accounts',
    what: 'The clients and people someone has starred as a key account, and what they are worth — meetings, proposals and revenue.',
    when: 'Sales people and managers use it to review their most important accounts and spot key clients with nothing booked.',
    perm: 'clients.read',
    howTo: [
      {
        task: 'Review my key accounts this quarter',
        steps: [
          'Pick “This quarter” and “Mine” in the bar at the top.',
          'Read the cards and the funnel (Clients → SPOCs → Meetings → Proposals → Closed).',
          'Check “Nothing booked” — key clients with no meeting ahead.',
          'Scroll to the table and click a client to open it.',
        ],
      },
      {
        task: 'Make a client or SPOC a key account',
        steps: [
          'Find the client in the Clients list (or the person in the SPOCs list).',
          'Click the ☆ star in its Key account column.',
          'It now appears here under Mine.',
        ],
      },
    ],
    controls: [
      {
        label: 'All time / This month / This quarter / Last 30 days',
        does: 'Sets the period for meetings, proposals and revenue.',
      },
      {
        label: 'Mine / My team / Everyone',
        does: 'Whose key accounts to count.',
      },
      { label: 'All business units', does: 'Narrows everything to one business unit.' },
      {
        label:
          'Cards (Key clients, Total SPOCs, Key SPOCs, Meetings held, Proposals shared, Revenue booked, Proposals out, Nothing booked)',
        does: 'The headline numbers for the filters above.',
      },
      {
        label: 'Funnel',
        does: 'How many key clients have SPOCs, meetings, proposals and closed deals.',
      },
      {
        label: 'Tabs — Clients / SPOCs / Meetings / Proposals / Key account SPOCs',
        does: 'Each shows two charts on that topic.',
      },
      {
        label: 'Clients / People switch',
        does: 'Shows key clients or key people in the table below.',
      },
      { label: 'Search', does: 'Finds a client (or a person or client) in the table.' },
      {
        label: 'Focus table / Show dashboard',
        does: 'Hides the cards, funnel and charts so the table gets the whole view, or brings them back.',
      },
      { label: 'Table rows', does: 'Click a name to open that client or SPOC.' },
    ],
    tips: [
      'Revenue and proposals are added up from each account’s meetings, so record them on the meeting.',
      'Stars are set on the client or SPOC, not on this page.',
    ],
  },

  // ───────────────────────────────────────────────────────────── /map
  {
    route: '/map',
    title: 'Office map',
    group: 'Accounts',
    what: 'A map of every client office (or every SPOC) in your access, coloured and sized by what you choose.',
    when: 'Sales people use it to plan visits and see coverage by city or state; managers use it to see where key clients and SPOCs are.',
    perm: 'clients.read',
    howTo: [
      {
        task: 'Find clients near a city',
        steps: [
          'Type the city or state in the search box at the top right.',
          'Zoom in by scrolling; drag to move the map.',
          'Click a pin to open that client.',
        ],
      },
      {
        task: 'See where we have no SPOCs yet',
        steps: [
          'Set “Colour by” to SPOC coverage.',
          'Click “Has SPOCs” in the legend to hide those offices.',
          'What is left are offices with no SPOC yet.',
        ],
      },
    ],
    controls: [
      {
        label: 'Search box',
        does: 'Keeps only offices or SPOCs that match a client, SPOC, city, state or industry.',
      },
      { label: 'Offices / SPOCs', does: 'Shows client offices or SPOCs as the points.' },
      {
        label: 'Flat map / 3D pins',
        does: 'Flat groups nearby offices together; 3D shows each office as a pin you can tilt and turn.',
      },
      {
        label: 'Colour by',
        does: 'Colours offices by office type, industry or SPOC coverage.',
      },
      {
        label: 'Height by',
        does: 'Makes pins taller by CSR spend, SPOCs, CSR reports or company size, or all the same height.',
      },
      {
        label: 'Legend items',
        does: 'Click a group to hide or show it on the map.',
      },
      {
        label: 'Drag / right-drag',
        does: 'Drag moves the map; right-drag tilts and turns it.',
      },
      {
        label: 'Click a pin or SPOC',
        does: 'Opens that client or SPOC.',
      },
    ],
    tips: [
      'Offices only show if they have a location — add missing offices on the client page.',
      'Use the search box to focus on one state before switching to 3D.',
    ],
  },
];
