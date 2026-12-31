// File: pagesHome.ts
// Path: src/content/manual/pagesHome.ts
//
// User manual — the app shell (every page) and the "Home" group of the sidebar: Dashboard,
// Presentation, Category Report, Call priority, Leads, SPOC sales review, SPOC activity,
// Replies, My WhatsApp. Written from the page code; keep in step with it.

import type { ManualPage } from './types';

export const HOME_PAGES: ManualPage[] = [
  // ───────────────────────────── the shell: on every page ─────────────────────────────
  {
    route: '*',
    title: 'Everywhere (top bar & sidebar)',
    group: 'Basics',
    what: 'The frame around every page: the sidebar menu on the left, the top bar with search and your account, and Disha the guide in the bottom-left corner.',
    when: 'Everyone, all day. Read this first if you are new — it explains how to move around and where help is.',
    tourId: 'welcome',
    howTo: [
      {
        task: 'Find the menu and the top bar on a computer',
        steps: [
          'On a big screen the sidebar and top bar hide themselves to give the page more room.',
          'Rest the mouse on the far LEFT edge of the window — the sidebar slides in.',
          'Rest the mouse on the TOP edge — the top bar slides in.',
          'Click the pin button on a bar to keep it always visible. Click it again to let it hide.',
        ],
      },
      {
        task: 'Open any page fast',
        steps: [
          'Type in “Search the menu…” at the top of the sidebar, e.g. “call” or “mql”.',
          'Press Enter to open the first match, or click any match.',
          'Or press Ctrl K (⌘K on a Mac) and type the page name.',
        ],
      },
      {
        task: 'Find a client, SPOC or colleague by name',
        steps: [
          'Click the search box in the top bar, or press Ctrl K.',
          'Type at least two letters of the name.',
          'Pick the result under Clients, SPOCs or People to open it.',
        ],
      },
      {
        task: 'Get help when you are stuck',
        steps: [
          'Click Disha (bottom-left) and open the “This page” tab for what the page is for.',
          'Click “Show me” to play the guided tour of the page, if it has one.',
          'Use the “Ask” tab to type a how-to question in plain words.',
          'Or open the ? Help menu in the top bar → Help center & FAQs.',
        ],
      },
      {
        task: 'Report something that is broken',
        steps: [
          'Click “Report bug” in the top bar (or press Ctrl Shift B).',
          'The screen is captured for you — describe what went wrong.',
          'Send it. Track it later under ? Help → My tickets.',
        ],
      },
    ],
    controls: [
      {
        label: 'Search the menu… (sidebar)',
        does: 'Filters the sidebar to the pages whose name, group or keywords match what you type; Enter opens the first match, Esc clears it.',
      },
      {
        label: 'Pin / Unpin on a sidebar page',
        does: 'Moves that page into the “Pinned” list at the top of the sidebar (remembered on this computer); Clients, SPOCs, Leads and Call priority are pinned for you at first.',
      },
      {
        label: 'Sidebar group headings (Accounts, Sales flow, Insights …)',
        does: 'Fold or unfold that group of pages; a folded group shows how many pages it holds, and the group you are in opens by itself.',
      },
      {
        label: 'Collapse (bottom of sidebar)',
        does: 'Shrinks the sidebar to a thin strip of icons; click again to expand it. Hover an icon to see its name.',
      },
      {
        label: 'Pin sidebar / Pin top bar',
        does: 'On a computer, keeps that bar on screen instead of hiding until you move the mouse to the window edge.',
      },
      {
        label: 'Notifications and Help center (sidebar footer)',
        does: 'Open the full notifications list (the number is how many are unread) and the help center.',
      },
      {
        label: 'Search box in the top bar (Ctrl K / ⌘K)',
        does: 'Opens one search box that finds clients, SPOCs and people, lists pages to jump to, and offers quick actions; with AI on, a longer question is handed to the assistant.',
      },
      {
        label: 'Quick actions inside the search box',
        does: 'New client, New SPOC (if your role allows), Tour this page, switch light/dark theme, show keyboard shortcuts, and Sign out.',
      },
      {
        label: 'Company badge (next to search)',
        does: 'Shows which company workspace you are signed in to; it is information only.',
      },
      {
        label: 'Ask AI',
        does: 'Opens the search box ready for a question to the AI assistant; only shown when AI is switched on for you.',
      },
      {
        label: 'Canvas',
        does: 'Opens the AI side panel that builds read-only reports and keeps your conversation as you move between pages; only shown when Canvas is on for you.',
      },
      {
        label: 'AI assistant mode (▾ / “AI off”)',
        does: 'Lets you turn the AI assistant Off, to Command, or to Canvas (within what your role allows) and shows how many AI questions you have left; hidden when AI is not allowed for you.',
      },
      {
        label: '+ New',
        does: 'Menu to create a Client or a SPOC; each opens the full create page.',
        anyPerm: ['clients.create', 'spocs.create'],
      },
      {
        label: 'Report bug',
        does: 'Opens the problem-report form with a screenshot of the page already attached (shortcut Ctrl Shift B).',
      },
      {
        label: '? Help menu',
        does: 'Tour this page (when the page has a tour), Help center & FAQs, Keyboard shortcuts, Report a problem, Suggest a feature, My tickets, and Replay all tours.',
      },
      {
        label: 'Red “N CSR campaigns send within X h — approve now”',
        does: 'Appears only when CSR e-mail campaigns waiting for YOUR approval go out soon; click to open Campaign approvals.',
      },
      {
        label: '🔔 N waiting (amber button)',
        does: 'Lists what is waiting for you — campaigns to approve (e-mail and WhatsApp), replies to answer, SPOCs to call from yesterday’s campaigns, overdue tasks — and each line opens its page; hidden when nothing waits.',
        perm: 'spocs.read',
      },
      {
        label: 'Bell (Notifications)',
        does: 'Shows your latest notifications, also reminders: a meeting 30 minutes before it starts and a follow-up or task when it is due (at 9 in the morning when no time was given). Clicking one marks it read and opens what it is about. “Mark all read” clears the count, “View all notifications” opens the full list.',
      },
      {
        label: 'Your name / photo (Account menu)',
        does: 'Shows your role, and opens Profile & password, Preferences, Theme (Light / Dark / System), accent Colour, and Sign out.',
      },
      {
        label: 'Back bar (under the top bar)',
        does: 'Appears when you came from the Dashboard or another list and takes you back to that exact view — same filters, page and ticked rows.',
      },
      {
        label: 'Handover strip (top of page)',
        does: 'For team leads and managers: shows while people who left the company still hold clients or SPOCs, until all their work has a new owner.',
        perm: 'clients.assign',
      },
      {
        label: 'Disha (character, bottom-left)',
        does: 'Opens your guide; drag her to move her, right-click to tuck her away into a small tab on the left edge.',
      },
      {
        label: 'Disha → This page',
        does: 'Explains what the current page is for with Do / Don’t tips; “Tell me” reads it aloud and “Show me” plays the page tour.',
      },
      {
        label: 'Disha → Onboard me',
        does: 'A path through the main pages for new joiners; each step opens the page and plays its tour, and is ticked when finished.',
      },
      {
        label: 'Disha → My work',
        does: 'Counts your Overdue, Today and This-week work and can read a short summary aloud.',
      },
      {
        label: 'Disha → Ask',
        does: 'Answers how-to questions with AI (daily / monthly limits apply); when the limit is used up it searches the help center instead.',
      },
      {
        label: 'Disha → Hide / sound / ✕',
        does: 'Hide tucks Disha to the left edge, the speaker turns her voice on or off (remembered), ✕ closes the panel.',
      },
      {
        label: 'Running jobs window (bottom-right)',
        does: 'Shows jobs you started that are still running, with progress and time left; click one to see its details or results. Hidden when nothing runs.',
      },
      {
        label: 'Phone: bottom tab bar and ☰ Menu',
        does: 'On a phone the most-used pages sit at the bottom of the screen and “Menu” opens the full sidebar.',
      },
      {
        label: 'Keyboard: Ctrl K',
        does: 'Opens the search / command box from anywhere.',
      },
      {
        label: 'Keyboard: Ctrl J',
        does: 'Opens the AI assistant for typing (when AI is on for you).',
      },
      {
        label: 'Keyboard: G then D / C / S / R / H',
        does: 'Jumps to Dashboard, Clients, SPOCs, Reports or Help (press G, then the letter within a second).',
      },
      {
        label: 'Keyboard: ? and Esc',
        does: '? shows the list of shortcuts; Esc closes dialogs and menus.',
      },
    ],
    tips: [
      'You only see the pages and buttons your role allows. If a page someone mentions is missing for you, ask your admin.',
      'Pin the pages you use daily — the pinned list sits above everything else in the sidebar.',
      'Most lists keep their filters in the web address, so you can copy the link and send a colleague the exact same view.',
      'If the screen looks empty on a computer, move the mouse to the left or top edge — the menu and top bar are hiding, not gone.',
    ],
  },

  // ───────────────────────────── /dashboard ─────────────────────────────
  {
    route: '/dashboard',
    title: 'Dashboard',
    group: 'Home',
    what: 'The main working screen: every SPOC (or client) you can see, with live counts, quick filters, charts and the full SPOC table with every row action — all on one page.',
    when: 'Sales people, Associates and CSR callers start the day here to work their own list; team leads and managers use My team / Everyone to review coverage and plan campaigns.',
    tourId: 'welcome',
    howTo: [
      {
        task: 'Show only my own SPOCs',
        steps: [
          'At the top left, keep the table on “SPOCs”.',
          'Click “Mine” in the Mine / My team / Everyone switch.',
          'Every number, chip and the table now count only SPOCs you own.',
          'Switch to “My team” to include the people who report to you.',
        ],
      },
      {
        task: 'See every SPOC and client in one country',
        steps: [
          'Click “Everyone” (or Mine / My team) to choose whose records to look at.',
          'Click “Filters”, type “country” in the “Find a filter” box.',
          'Under “Client filters”, open Country and tick the country.',
          'Click Show results. The table shows the SPOCs; switch the top-left toggle to “Clients” to see one row per client.',
        ],
      },
      {
        task: 'Find SPOCs who are missing an email or mobile',
        steps: [
          'In the “Missing” chip row click “No email” (or “No mobile”, “No LinkedIn”).',
          'Pick two chips to get SPOCs missing both. “Any gap” shows SPOCs missing at least one.',
          'Fill a blank cell straight in the table (click the empty cell, type, press Enter).',
          'Click “Clear chips” when done.',
        ],
        perm: 'spocs.update',
      },
      {
        task: 'Change, add or reorder the table columns',
        steps: [
          'Click “Columns” above the table.',
          'Tick a column to add it (it appears at the right end); untick to remove it.',
          'Drag a column header onto another header to move it.',
          'Click “Reset” in the Columns list to go back to the standard set.',
        ],
      },
      {
        task: 'Start a campaign for a list of SPOCs',
        steps: [
          'Narrow the table with the switches, chips and Filters until it shows the right people.',
          'Tick the rows you want (the top checkbox ticks the whole page; ticks survive paging).',
          'In the bar that appears, click “New campaign for these”.',
          'Create Campaign opens with them selected (at most 50 in one campaign). Pick the date and the mails, then create it.',
        ],
        perm: 'outreach.manage',
      },
      {
        task: 'Save a view you use often',
        steps: [
          'Set the switches, filters and columns the way you like.',
          'Click “Views” → “Save current view…” and give it a name.',
          'Next time, click Views and pick the name to get it back.',
        ],
      },
    ],
    controls: [
      {
        label: 'Help (?) next to the greeting',
        does: 'Opens quick answers about the Dashboard in a side panel.',
      },
      {
        label: 'Add client',
        does: 'Opens the full page to create a new client.',
        perm: 'clients.create',
      },
      {
        label: 'Add SPOC',
        does: 'Opens the full page to create a new SPOC.',
        perm: 'spocs.create',
      },
      {
        label: 'SPOCs / Clients switch',
        does: 'Flips the table between one row per SPOC and one row per client (the client summary of the same SPOCs); every filter carries over.',
      },
      {
        label: 'Mine / My team / Everyone',
        does: 'Chooses whose records the whole screen counts: yours, your team’s, or everyone you are allowed to see. It starts on Everyone for super admins and for people who own nothing yet.',
      },
      {
        label: 'All business units',
        does: 'Limits the screen to one business unit (B2B Enterprise, B2I or B2G); the ✕ clears it.',
      },
      {
        label: 'All service lines',
        does: 'Limits the screen to one service line (KaaS, TaaS, CSR or OEM); the ✕ clears it.',
      },
      {
        label: 'Search name, client… / Search client…',
        does: 'Searches the table by person, e-mail or client name (in Clients view, by client name); the counts follow the search.',
      },
      {
        label: 'Filters (with a number when some are on)',
        does: 'Opens the full-screen filter sheet: Client filters, Technographics filters and SPOC filters. Each list shows only values still left, with SPOC counts, and applies as you pick.',
      },
      {
        label: 'Filters → Find a filter',
        does: 'Type a word such as “country”, “designation” or “call status” to show only the matching filters.',
      },
      {
        label: 'Filters → ★ Priority designations',
        does: 'In the Designation filter, picks the priority designations (marked ★) for the chosen service line in one tick. Developers (Associates) on CSR or no business unit start with it ticked — untick or clear it to see everyone.',
      },
      {
        label:
          'Modified: All, Today, Yesterday, This week, This month, Last 30 days, Duration (row above the table)',
        does: 'Shows SPOCs changed in that period; Duration takes your own dates, All removes it. Filters → Modified Date is the same filter.',
      },
      {
        label: 'Filters → Client ID / SPOC ID (upload)',
        does: 'Upload an .xlsx or .csv with a “clientid” and/or “spocid” column to narrow the whole screen to exactly those clients and SPOCs (kept for a day). Only super admins and developers see it.',
      },
      {
        label: 'Filters → Clear filters / Show results',
        does: 'Clear filters removes every filter in the sheet; Show results closes it.',
      },
      {
        label: 'Views',
        does: 'Save the current screen under a name, re-open a saved one, or delete it with the ✕; saved on this computer only.',
      },
      {
        label: 'Focus table / Show stats',
        does: 'Hides the pills, chips, cards and charts so the table moves to the top (remembered); click again to bring them back.',
      },
      {
        label: '“N filters on” row (filter chips)',
        does: 'Shows each filter that is on; click a chip to open Filters at that filter, click its ✕ to remove only that one, or “Clear filters” to remove them all.',
      },
      {
        label: 'Segment tabs: All / IT / Non-IT / Implementor / Donor',
        does: 'Narrow to one kind of client, each with its count; a greyed tab has nothing behind it.',
      },
      {
        label: 'SPSU / CPSU / Skilling tabs',
        does: 'B2G clients by Department Category. A click switches the business unit to B2G; an industry tab switches it back to B2B. You see the tabs you have B2G contacts in.',
      },
      {
        label: 'IT-Expenses tab',
        does: 'Shows only clients with IT expenses on record.',
        superAdmin: true,
      },
      {
        label: 'TOTAL / FILTERED',
        does: 'Total is everything you could see; Filtered is what the table shows now (it turns blue when a filter is cutting the list).',
      },
      {
        label: 'Campaigns ▾',
        does: 'All campaign panes, Create campaign, Campaign list, history, mail status, sender report, saved templates and campaign approvals.',
      },
      {
        label: 'WhatsApp',
        does: 'Opens the WhatsApp screens: status, create, templates, approvals and reports.',
      },
      {
        label: 'Approvals',
        does: 'Opens campaign approvals: waiting for you, created by you, all.',
      },
      {
        label: 'SPOC Activity',
        does: 'Opens the calls, meetings and follow-ups logged on SPOCs.',
      },
      {
        label: 'Call Priority / Pre MQL / MQL / SQL (“My …” when on Mine)',
        does: 'The number is what the button opens: today’s call list, or the leads at that stage. It follows the owner and every filter on the dashboard.',
      },
      {
        label: 'Category Report / Reports ▾',
        does: 'Clients and SPOCs per category, and the other reports you may open.',
      },
      {
        label: 'Quick filters ▾',
        does: 'The chips below: missing or existing details, WhatsApp, worked or not, programmes, duplicates.',
      },
      {
        label: 'Missing chips: No email / No mobile / No LinkedIn / Any gap',
        does: 'Filter to SPOCs missing that detail (several chips = missing all of them; Any gap = missing at least one), each with its count.',
      },
      {
        label: 'Has chips: Email / Mobile / LinkedIn / Email & mobile',
        does: 'Filter to SPOCs that have that detail; picking “Has” clears the matching “Missing” chip and the other way round.',
      },
      {
        label: 'WhatsApp sent / WhatsApp not sent',
        does: 'Filter to SPOCs who have, or have not, been sent a WhatsApp.',
      },
      {
        label: '💬 WhatsApp filter (above the table)',
        does: 'Shows a row to filter by WhatsApp status, message and sent dates, plus a clickable summary bar of sent / delivered / read / replied / failed.',
      },
      {
        label:
          'Worked chips: Worked clients / Not worked clients / Worked SPOCs / Not worked SPOCs',
        does: 'Filter by whether sales has worked the SPOC (a call status, comment, task or call logged) — the client chips show all SPOCs of those clients.',
      },
      {
        label: 'Programs (clients) chips: Has / No Skilling, Placement, Tech Stack, Job Stack',
        does: 'Filter to clients with or without that programme data or report on file.',
      },
      {
        label: '🎯 Programs',
        does: 'Opens the clients of this view with and without Skilling Programs or Placement Execution (also in Reports).',
      },
      {
        label: '📊 SPOC Summary',
        does: 'Opens SPOC counts per designation or role with their email / mobile / LinkedIn gaps, with download.',
      },
      {
        label: 'Duplicate email / Repeated mobile',
        does: 'Filter to SPOCs whose e-mail or mobile number is shared with another SPOC — useful for cleaning data.',
      },
      {
        label: 'Clear chips',
        does: 'Turns off every chip in the chip rows at once.',
      },
      {
        label:
          'Headline cards (Total clients, Clients, Clients without SPOC, SPOCs, Unique emails, Unique mobiles, Assigned clients, Call status set, Categories)',
        does: 'Each shows a count for the current view; click the number to open those records. Total clients, No SPOC and Assigned open a full-screen client list under the same filters, with search and Download. The small line under a card opens the repeated or unassigned ones.',
      },
      {
        label: 'Call outcomes row',
        does: 'One link per call status with its SPOC count; click to filter the table to that outcome.',
      },
      {
        label: 'Breakdown panels (two, with a “Choose breakdown” list)',
        does: 'Show SPOCs by Client category, State, CSR category, Designation or Sales status — pick the field in each panel, and click any number to open those records.',
      },
      {
        label: 'Charts row',
        does: 'Messages sent (last 45 days), Meetings by month, SPOCs added by month, and clients per CSR-spend band — for the whole company, not filtered.',
      },
      {
        label: 'Columns',
        does: 'Opens “Choose columns”: tick the columns to show, Show all, or Reset to default. “Arrange columns” opens the bar where you drag them into order or save a template.',
      },
      {
        label: 'Columns → Access',
        does: 'Choose which roles may not see which table columns; hidden columns are also left out of exports.',
        perm: 'roles.assign_permissions',
      },
      {
        label: 'Export (SPOCs view)',
        does: 'Downloads every row of the current view as a CSV file for Excel (up to 50,000 rows).',
        perm: 'spocs.export',
      },
      {
        label: 'Export summary (Clients view)',
        does: 'Downloads every client of the current view, in the shown order, as CSV.',
        perm: 'spocs.export',
      },
      {
        label: '📧 Mail Status',
        does: 'Shows who got the first mail and each follow-up and which clients are done; clicking a stage filters the table to it (shows as a “Mail status” chip).',
      },
      {
        label: '📣 Campaigns (hub)',
        does: 'Opens every campaign pane in one window — e-mail, WhatsApp, both, LinkedIn — following the filters on screen.',
      },
      {
        label: '➕ Create Campaign',
        does: 'Tick SPOCs (or Auto 25 / 50), choose the date and mails, assign them to your sender mailboxes and send for approval.',
      },
      {
        label: '📜 Campaign History',
        does: 'Lists every e-mail campaign with its clients, SPOCs, mails sent and pending.',
      },
      {
        label: '📤 Sender Report',
        does: 'Shows mails by sender domain or address: delivered, opened, clicked, bounced, dropped.',
      },
      {
        label: '✅ Campaign Approvals',
        does: 'Opens the e-mail campaigns waiting for your approval.',
      },
      {
        label: '📈 Sales Report',
        does: 'Opens the SPOC sales review page; this button shows for super admins and sales-report users only.',
      },
      {
        label: '📋 SPOC Activity',
        does: 'Opens SPOC Activity (calls, comments, tasks, mails, meetings). With one service line picked on the dashboard it opens on that line only.',
      },
      {
        label: '🗂 Saved Templates',
        does: 'Shows the personalised mails already written per SPOC — view, delete your own, or use them to create a campaign. In a KaaS set, 🔄 Regenerate this mail writes only the mail on screen again. Only super admins can back up all templates or delete other people’s.',
      },
      {
        label: '🧭 Assigned Report',
        does: 'Shows Sales person × Client category × Developer for the current filters.',
        perm: 'clients.assign',
      },
      {
        label: '💰 CSR Spent',
        does: 'Lists the clients behind the current filters with their CSR spent (the CSR FY filter, else the latest year), the total, a search and Export CSV. Click a client to see only that client on the dashboard; “Show all clients” above the figures brings the rest back.',
        perm: 'client_financials.read',
      },
      {
        label: 'Full screen (⤢)',
        does: 'Spreads the table over the whole window; press Esc or click again to leave.',
      },
      {
        label: 'Sort by clicking a column header',
        does: 'Sorts all matching rows (not just this page); click again to reverse the order.',
      },
      {
        label: 'Drag a column header',
        does: 'Moves that column to where you drop it.',
      },
      {
        label: 'Row checkbox / top checkbox',
        does: 'Tick one row, or the whole page; ticks are kept when you change page.',
      },
      {
        label: 'Click an empty cell (pencil)',
        does: 'Type into the table like a spreadsheet: Enter saves, Esc cancels. Anyone with edit rights can fill an EMPTY field; only a super admin can change a field that already has a value.',
        perm: 'spocs.update',
      },
      {
        label: 'Double-click a row',
        does: 'Opens that SPOC (or, in Clients view, that client).',
      },
      {
        label: 'SPOC name',
        does: 'Opens the Client & SPOC history: the client’s journey and next step, what has happened as numbers (click one to see those), and the Timeline, SPOCs, Meetings, Campaigns and WhatsApp behind them. Switch between this dashboard’s SPOCs and all SPOCs of the client. Hold Ctrl while clicking to open the SPOC’s own page.',
      },
      {
        label: 'Email History, SPOC Campaigns',
        does: 'Opens every mail and WhatsApp message to that SPOC, one per row, under the client’s details. “View mail” shows exactly what was sent and any reply.',
      },
      {
        label: 'Client Campaigns',
        does: 'Opens the campaigns sent to the client’s SPOCs that you may see, stage by stage, and those SPOCs below. Click a SPOC’s number to see only its campaigns.',
      },
      {
        label: 'Comments, Tasks, Sales Status',
        does: 'Opens the SPOC’s activity full screen, with a tab for each and its count.',
      },
      {
        label: 'Right-click a row, or its ⋯ button',
        does: 'Opens the row’s actions: Open SPOC, Open client, Lead journey, Client & SPOC history, Campaign messages, and the actions below that your role allows.',
      },
      {
        label: '⋯ → Send WhatsApp',
        does: 'Sends an approved WhatsApp message to this one SPOC (only when the SPOC has a mobile).',
        perm: 'spocs.update',
      },
      {
        label: '⋯ → Mark Pre-MQL / MQL / SQL, Clear lead stage',
        does: 'Sets or clears the SPOC’s lead stage by hand.',
        perm: 'spocs.update',
      },
      {
        label: '⋯ → Flag to call today / Clear call-today',
        does: 'Puts the SPOC on (or takes it off) the call-today list counted by the Call priority pill.',
        perm: 'spocs.update',
      },
      {
        label: '⋯ → Star / Unstar key account',
        does: 'Marks the SPOC’s client as your key account (or removes the mark).',
        perm: 'spocs.update',
      },
      {
        label: '⋯ → New campaign for client / New campaign',
        does: 'Opens Create Campaign with that client’s SPOCs.',
        perm: 'outreach.manage',
      },
      {
        label: '⋯ → Add another SPOC here / Add SPOC',
        does: 'Opens the new-SPOC page with this client already chosen.',
        perm: 'spocs.create',
      },
      {
        label: '⋯ → Edit (Clients view)',
        does: 'Opens the client page ready to edit.',
        perm: 'clients.update',
      },
      {
        label: 'Clients view: SPOC Count / With Email / With Mobile / Email & Mobile',
        does: 'Opens that client’s SPOCs full screen, on the matching tab: All SPOCs, With email, With mobile, Email & mobile. They follow the filters of the dashboard, so the list holds exactly the number you clicked. Search inside it; Comments, Tasks and Email History open their own lists.',
      },
      {
        label: 'Clients view: Campaigns number',
        does: 'Opens every e-mail campaign on that client: SPOCs, mails, main mail and follow-ups 1 to 5, status, sender, first and last sent (planned mails show as Pending). Below it the client’s SPOCs; a SPOC’s number shows only that person’s campaigns.',
      },
      {
        label: 'Clients view: WhatsApp number',
        does: 'Opens every WhatsApp message sent to that client’s SPOCs, with template, campaign, sent, delivered and read.',
      },
      {
        label: 'Clients view: Skilling / Placement numbers',
        does: 'Open the programme records of that client.',
      },
      {
        label: 'Ticked-rows bar → Mark lead',
        does: 'Marks all ticked SPOCs Pre-MQL, MQL, SQL or none, or flags / clears “call today” for all of them.',
        perm: 'spocs.update',
      },
      {
        label: 'Ticked-rows bar → Reassign',
        does: 'Gives all ticked SPOCs a new owner.',
        perm: 'spocs.assign',
      },
      {
        label: 'Ticked-rows bar → Export selected',
        does: 'Downloads only the ticked SPOCs as CSV.',
        perm: 'spocs.export',
      },
      {
        label: 'Ticked-rows bar → WhatsApp selected',
        does: 'Sends an approved WhatsApp message to everyone ticked.',
        perm: 'spocs.update',
      },
      {
        label: 'Ticked-rows bar → New campaign for these / Clear',
        does: 'Starts a campaign with the ticked SPOCs (needs campaign rights), or un-ticks everything.',
      },
      {
        label: 'Rows per page / ‹ › (bottom)',
        does: 'Show 25, 50 or 100 rows a page and move between pages.',
      },
    ],
    tips: [
      'Every filter moves every number: the cards, chips and pills always count the same people the table shows.',
      'Too much on screen? Click “Focus table” — the table jumps to the top and the counts fold away.',
      'Copy the page link to send a colleague your exact view, filters and columns included.',
      'A table that suddenly looks empty usually has a filter or chip on — look for the “N filters on” row and “Clear chips”.',
    ],
  },

  // ───────────────────────────── /presentation ─────────────────────────────
  {
    route: '/presentation',
    title: 'Presentation',
    group: 'Home',
    perm: 'clients.read',
    what: 'A slide deck about the CRM itself — what is built, live figures, how it compares to CASPA, and what is next — with links to open each feature live.',
    when: 'Managers and leads, when showing progress to the CEO or a visitor in a meeting.',
    howTo: [
      {
        task: 'Present the deck in a meeting',
        steps: [
          'Open Presentation from the sidebar.',
          'Press F (or the ⤢ button) for full screen.',
          'Use → or Space for the next slide, ← for the previous one.',
          'Click an “Open …” button on a slide to show that feature live, then come back.',
          'Press Esc to leave full screen.',
        ],
      },
    ],
    controls: [
      {
        label: '‹ Previous slide / Next slide ›',
        does: 'Move one slide back or forward (also ← and → or Space on the keyboard).',
      },
      {
        label: 'Slide dots',
        does: 'Jump straight to that slide.',
      },
      {
        label: 'Full screen (⤢)',
        does: 'Shows the deck over the whole screen (also the F key); Esc leaves.',
      },
      {
        label: '“By the numbers” slide',
        does: 'Live figures from the CRM: clients, SPOCs, CSR spend tracked, meetings, key accounts, campaigns, e-mail reach, unique e-mails.',
      },
      {
        label: 'See the full comparison',
        does: 'Opens the docs page with the full CASPA comparison.',
      },
      {
        label: 'Open … buttons on area slides',
        does: 'Open the page that slide talks about.',
      },
    ],
    tips: [
      'The numbers are live — they change as the data changes, so check them just before the meeting.',
    ],
  },

  // ───────────────────────────── /programs ─────────────────────────────
  {
    route: '/programs',
    title: 'Programs',
    group: 'Home',
    perm: 'clients.read',
    what: 'Every client with or without Skilling Programs or Placement Execution on record, with each program and its year, budget and beneficiaries.',
    when: 'Before a pitch, to see what a client already runs, or to find clients whose programs are not recorded yet.',
    howTo: [
      {
        task: 'See a client’s programs',
        steps: [
          'Pick Skilling Programs or Placement Execution, and “Having data”.',
          'Search the client by name or ID.',
          'Click the number to open all of its programs.',
        ],
      },
      {
        task: 'Find clients with no programs recorded',
        steps: ['Click “Not having data”.', 'Search or scroll; “Load more” shows the next 100.'],
      },
    ],
    controls: [
      {
        label: 'Having data / Not having data',
        does: 'Splits the clients; the two numbers add up to Total Clients on the Dashboard.',
      },
      {
        label: 'Dashboard filters on · Clear',
        does: 'Opened from the Dashboard, the list keeps its filters; Clear drops them.',
      },
      {
        label: '📥 Download',
        does: 'The whole list as CSV, one row per program (super admins and people with assign rights).',
      },
    ],
    tips: [],
  },

  // ───────────────────────────── /category-report ─────────────────────────────
  {
    route: '/category-report',
    title: 'Category Report',
    group: 'Home',
    perm: 'clients.read',
    what: 'A table of clients and SPOCs per client category (or per business unit, service line or state), with how many have e-mail, mobile and LinkedIn.',
    when: 'Managers and data teams, weekly, to see which categories lack SPOCs or contact details.',
    howTo: [
      {
        task: 'See which categories have clients with no SPOC',
        steps: [
          'Choose Mine / My team / Everyone.',
          'Keep “Client Category” on at the top left.',
          'Read the red “No SPOC” column.',
          'Click a number to open exactly those clients.',
        ],
      },
      {
        task: 'Compare business units or states',
        steps: [
          'Click Business Unit, Service Line or State at the top left.',
          'The rows change to that grouping; the last row “All” is the total, and “N/A” is clients without a value.',
        ],
      },
      {
        task: 'Download the report for Excel',
        steps: [
          'Set the switches and grouping you want.',
          'Click Export CSV — a file with the total row downloads.',
        ],
      },
    ],
    controls: [
      {
        label: 'Mine / My team / Everyone',
        does: 'Counts only your clients, your team’s, or everyone you may see (starts on Everyone).',
      },
      {
        label: 'All business units',
        does: 'Limits the report to one business unit (B2B Enterprise, B2I or B2G).',
      },
      {
        label: 'All service lines',
        does: 'Limits the report to one service line (KaaS, TaaS, CSR or OEM).',
      },
      {
        label: 'Search client…',
        does: 'Counts only clients whose name matches.',
      },
      {
        label: 'Client Category / Business Unit / Service Line / State',
        does: 'Chooses what each row stands for.',
      },
      {
        label: 'Export CSV',
        does: 'Downloads the table, with the “All” total row, as CSV.',
      },
      {
        label: 'Any number in the table',
        does: 'Opens exactly those clients or SPOCs in a pop-up, 100 at a time. “Open in main table” shows them on the Dashboard instead.',
      },
    ],
    tips: [
      'By Service Line, a client in two service lines is counted in both, so the All row can be more than the real number of clients.',
      'By State, rows use the client’s main office; the SPOC numbers open SPOCs located in that state.',
    ],
  },

  // ───────────────────────────── /assigned-report ─────────────────────────────
  {
    route: '/assigned-report',
    title: 'Assigned Report',
    group: 'Home',
    perm: 'clients.assign',
    what: 'Who works which clients: one row per sales person, client category and developer, with how many clients and SPOCs they have and how many SPOCs have an e-mail and a mobile.',
    when: 'Managers, weekly, to see how the clients are shared out and which have nobody.',
    howTo: [
      {
        task: 'See one person’s clients',
        steps: [
          'Pick the name under Sales Person or Developer.',
          'Click the number under Clients to open the list.',
          'Click a client’s number to open its SPOCs; “← Back” returns to the clients.',
        ],
      },
      {
        task: 'Find clients with nobody on them',
        steps: ['Pick “(No Sales Person)” under Sales Person.', 'Click the number under Clients.'],
      },
      {
        task: 'Download it for Excel',
        steps: ['Pick what you want to see.', 'Click Export CSV.'],
      },
    ],
    controls: [
      {
        label: 'Sales Person / Client Category / Developer',
        does: 'Show only the rows you pick. Clear shows all again.',
      },
      {
        label: 'Dashboard filters on',
        does: 'Opened from the Dashboard, the report counts what the Dashboard shows. Clear counts everything.',
      },
      { label: 'Any number', does: 'Opens exactly those clients or SPOCs, 100 at a time.' },
      {
        label: 'Total',
        does: 'Counts each client and SPOC once, even if several people share it.',
      },
      { label: 'Export CSV', does: 'Downloads the rows and the Total.' },
    ],
    tips: [
      'A client with two sales people is listed under both, so the rows can add up to more than the Total.',
    ],
  },

  // ───────────────────────────── /call-priority ─────────────────────────────
  {
    route: '/call-priority',
    title: 'Call priority',
    group: 'Home',
    perm: 'spocs.read',
    what: 'Your call list for today: SPOCs a campaign mailed on the previous working day, whose client has an Assigned Sales and who have a 10-digit mobile. Enterprise SPOCs are on the list of the Assigned Sales of their service line: CSR (clients tagged CSR-NEW), KaaS or TaaS. Every other SPOC, and one whose salesperson has left, is on the list of the person who added it. Each row has the update to save after the call.',
    when: 'CSR / sales callers every morning — call each SPOC, then update the row. On Monday it shows Friday’s campaigns.',
    howTo: [
      {
        task: 'Work today’s call list',
        steps: [
          'Open Call priority — it opens on the previous working day.',
          'Click “Not called” to see who is left.',
          'Click the mobile number to call, or 💬 to open WhatsApp.',
          'In the same row, under “After the call: update”, pick the call status, change the SPOC status if needed and type a comment.',
          'Click 💾 Save. Any one of the fields is enough.',
        ],
      },
      {
        task: 'Set a follow-up call',
        steps: [
          'Choose a status such as “Connected - Ask to Call Later”.',
          'Fill in the next follow-up date (required for “call again” statuses). Without a time it is set to 10:00.',
          'Save — a call task is created for that time.',
        ],
      },
      {
        task: 'Look at an older campaign day',
        steps: [
          'Pick a day under “Campaign day” (last 10 working days, with how many were mailed).',
          'Or pick any date under “Or any day”.',
          'Click Reset to go back to the previous working day.',
        ],
      },
    ],
    controls: [
      {
        label: 'Campaign day / Or any day',
        does: 'Shows the SPOCs mailed on that day.',
      },
      {
        label: 'Call list of',
        does: 'Shows another person’s call list, or “My whole team”; clear it to go back.',
        perm: 'clients.assign',
      },
      {
        label: 'Search',
        does: 'Narrows the rows by name, client, e-mail, mobile, designation or campaign.',
      },
      {
        label: 'All / Not called / Called / Connected / Meeting fixed',
        does: 'Show only those rows. Called = a call logged on or after the campaign day.',
      },
      { label: 'Reset', does: 'Goes back to the previous working day and clears every filter.' },
      { label: 'Export', does: 'Downloads the rows on screen as CSV.' },
      {
        label: 'Status now',
        does: 'The last call status and the SPOC status; “calls logged” opens the call history.',
      },
      {
        label: 'After the call: update',
        does: 'Call status, SPOC status, comment and next follow-up, saved with 💾 Save.',
        perm: 'spocs.update',
      },
      {
        label: 'Client / SPOC / Campaign names',
        does: 'Open the client history, everything that happened with the SPOC, or the campaign.',
      },
    ],
    tips: [
      'Save right after each call — the numbers here and the 🔔 waiting number update from it.',
      'If a SPOC you expected is missing, check that the client has an Assigned Sales and the SPOC has a 10-digit mobile. For an Enterprise SPOC, you must be the Assigned Sales of its service line.',
      'A SPOC name you cannot click is on your list as Assigned Sales only: call and save the update here; the full record opens for the person who added it.',
      'On the dashboard, the number on the Call priority button is the number of rows it opens.',
    ],
  },

  // ───────────────────────────── /leads ─────────────────────────────
  {
    route: '/leads',
    title: 'Leads',
    group: 'Home',
    perm: 'spocs.read',
    what: 'Every SPOC who came back: replied by e-mail or WhatsApp, was added by hand, or has a stage set by hand. The journey is Pre MQL → MQL (meeting booked) → SQL (deal closed).',
    when: 'Sales people and managers daily, to follow up replies, log calls and see which leads have a meeting or a deal.',
    howTo: [
      {
        task: 'Follow up a lead who replied',
        steps: [
          'Click the “🎯 Pre MQL” card.',
          'Read the “Last reply” column, or click “📞 Call” to read the whole reply.',
          'Call them, then fill in the call form that opened and Save.',
          'Click “Journey ›” to see everything that happened with them.',
        ],
      },
      {
        task: 'Record a lead who came back by phone, WhatsApp or LinkedIn',
        steps: [
          'Click “+ Add Pre MQL”.',
          'Type the SPOC’s e-mail and look them up (only an existing SPOC can be added).',
          'Choose how they came back and when, add remarks, optionally who handles it.',
          'Save — the lead shows under “📞 Added”.',
        ],
        perm: 'clients.assign',
      },
      {
        task: 'Record an MQL with its PDF',
        steps: [
          'Click “+ Add MQL”.',
          'Look up the SPOC by e-mail and pick them.',
          'Set the date the lead was received, who works it, and attach the PDF (up to 10 MB).',
          'Save — the SPOC moves to MQL and the record shows under “🎯 B2G PreMQL”.',
        ],
      },
      {
        task: 'Give a lead an Assigned Sales person',
        steps: [
          'Click “No Assigned Sales”.',
          'In a row, click “Assign sales” under the Assigned Sales column.',
          'Pick the person and save.',
        ],
        perm: 'clients.assign',
      },
    ],
    controls: [
      {
        label:
          'Cards (All leads, Pre MQL, Email replies, Pre Call Received, WhatsApp replies, LinkedIn, MQL, SQL)',
        does: 'Click a card to list only those leads. The numbers follow the search, dates, business unit and service line.',
      },
      {
        label: 'Leads / No Assigned Sales / 📞 Added / 🎯 B2G PreMQL',
        does: 'All leads, leads whose client has no Assigned Sales, leads added by hand, and MQL records with their PDF.',
      },
      {
        label: '+ Add Pre MQL',
        does: 'Records a SPOC who came back by call, WhatsApp or LinkedIn without replying to a campaign.',
        perm: 'clients.assign',
      },
      {
        label: '+ Add MQL',
        does: 'Records an MQL with its PDF, the date it came in and who works it; the SPOC moves to MQL.',
      },
      {
        label: 'Search client, SPOC, email, sales…',
        does: 'Narrows the list by client, SPOC, e-mail, mobile, people, campaign or comment.',
      },
      {
        label: 'Every stage',
        does: 'The same choices as the cards, plus Proposal given, Not called yet and Stage set by hand.',
      },
      { label: '📅 from – to', does: 'Only leads last contacted between the two dates.' },
      {
        label: 'Every business unit / Every service line',
        does: 'Shown when your leads are in more than one.',
      },
      {
        label: 'SPOC By',
        does: 'Shows another person’s leads, or “My whole team”; clear it to go back.',
        perm: 'clients.assign',
      },
      { label: 'Reset', does: 'Clears every filter and goes back to all leads.' },
      {
        label: 'Export',
        does: 'Downloads the leads shown as CSV (not on the Added and B2G PreMQL tabs).',
      },
      {
        label: 'Client / SPOC names, Journey ›',
        does: 'Open the client history, or everything that happened with the SPOC.',
      },
      {
        label: '📞 Call',
        does: 'Shows their last reply and any “added by hand” notes, the call form and the call history.',
      },
      {
        label: 'Assign sales / Change (Assigned Sales column)',
        does: 'Adds or changes the Assigned Sales people of that client.',
        perm: 'clients.assign',
      },
      {
        label: '📞 Added tab: Edit / Remove',
        does: 'Edit or remove a Pre MQL entry that was added by hand.',
        perm: 'clients.assign',
      },
    ],
    tips: [
      'Stages are worked out for you: a reply makes Pre MQL, a booked meeting makes MQL, a closed deal or signed MOU makes SQL.',
      'Check “Not called yet” and “No Assigned Sales” every day — those leads are going cold.',
    ],
  },

  // ───────────────────────────── /sales-review ─────────────────────────────
  {
    route: '/sales-review',
    title: 'SPOC sales review',
    group: 'Home',
    perm: 'spocs.read',
    what: 'A report of each sales person × SPOC sales status, with the meetings and proposals they created, plus TaaS cards for updated and not-updated SPOCs.',
    when: 'Sales managers and team leads in weekly or monthly reviews of their people.',
    howTo: [
      {
        task: 'Review one month for my team',
        steps: [
          'Click “Show Filters”.',
          'Set Filter Type to Month Wise and pick the month and year.',
          'Optionally pick Sales Person, Sales Status or BU.',
          'Click “Apply Filters”.',
          'Click any number in the table to see the SPOCs or meetings behind it.',
        ],
      },
      {
        task: 'See which TaaS SPOCs were not updated',
        steps: [
          'Set the period in Show Filters and apply.',
          'Click the red “Un-Updated SPOCs” card.',
          'In the list, click a client’s history icon to see what happened.',
        ],
      },
    ],
    controls: [
      {
        label: 'Show Filters / Hide Filters',
        does: 'Opens or closes the filter form.',
      },
      {
        label: 'Show Graph / Hide Graph',
        does: 'Shows a bar chart of SPOCs by sales status; click a bar to list those SPOCs.',
      },
      {
        label: 'Employee Status (Active / Inactive)',
        does: 'Counts active or former staff, applied at once; shown only to people who can see everyone.',
      },
      {
        label: 'Filter Type (All / Date / Month / Duration)',
        does: 'Limits counts to SPOCs last worked on a date, in a month, or between two dates.',
      },
      {
        label: 'Manager',
        does: 'Shows only the people under the chosen managers; shown only to people who can see everyone.',
      },
      {
        label: 'Sales person',
        does: 'Shows only the chosen sales people.',
      },
      {
        label: 'Service line',
        does: 'Shows only SPOCs of the chosen service lines.',
      },
      {
        label: 'Sales Status',
        does: 'Shows only SPOCs with those sales statuses.',
      },
      {
        label: 'BU (B2I / B2G / B2B)',
        does: 'Shows only SPOCs of that business unit; then its client category, or the accreditation for B2I, can be picked too.',
      },
      {
        label: 'Clear All Filters / Apply Filters',
        does: 'Clear All Filters removes every filter; Apply Filters runs the report with the chosen ones.',
      },
      {
        label: 'Cards: Total Clients, Total TaaS SPOCs, Updated SPOCs, Un-Updated SPOCs',
        does: 'Click a card to list the clients or SPOCs it counts.',
      },
      {
        label: 'Show entries, Search, headings, Copy / Excel / Column visibility',
        does: 'Choose how many people are listed, find a person, sort by any column. Copy, Excel and Column visibility are for people who can see everyone.',
      },
      {
        label: 'Numbers in the Sales Person table',
        does: 'Open the SPOCs (or meetings and proposals) behind that number, with a Client & SPOC history button per row.',
      },
    ],
    tips: [
      'A SPOC counts for every sales person assigned to its client (or for whoever added it, if nobody is assigned), so the person totals can add up to more than the SPOC total.',
      'Dates follow when each SPOC was last worked, not when it was created.',
    ],
  },

  // ───────────────────────────── /spoc-activity ─────────────────────────────
  {
    route: '/spoc-activity',
    title: 'SPOC activity',
    group: 'Home',
    perm: 'spocs.read',
    what: 'Everything logged against the SPOCs you can see — calls, comments, tasks, e-mails and meetings — by service line, person and call status, with the SPOC table below.',
    when: 'Callers to find who to call back; team leads and managers to check who is working their SPOCs and how calls are going.',
    howTo: [
      {
        task: 'Call back people who did not pick up',
        steps: [
          'Click the “🔔 Call back” button (top right) — it shows only when someone is waiting.',
          'The list shows No Answer / Busy / Switched Off SPOCs, longest waiting first.',
          'Call them, then click “✎ Update” on the row and save the new call status.',
        ],
      },
      {
        task: 'Find SPOCs with a positive call outcome',
        steps: [
          'Click the “Positive outcome” card (or a bar in “SPOCs by Call Status”).',
          'The SPOC table below shows only those SPOCs.',
          'Click a client name to open the client, or the history icon for the client & SPOC history.',
        ],
      },
      {
        task: 'Look at one service line only',
        steps: [
          'Click the service-line button at the top (e.g. CSR, TaaS).',
          'All cards, charts and the table now count only that service line.',
          'Click “All service lines” to go back.',
        ],
      },
    ],
    controls: [
      {
        label: 'Total clients · with SPOCs · without',
        does: 'Lists those clients with category, industry, SPOCs and who added them: 100 at a time, searched over all of them. A SPOC number shows that client’s SPOCs in the table. The Client category filter moves this card too.',
      },
      {
        label: '↻ Refresh now',
        does: 'Recounts the figures straight away (they are otherwise refreshed every 15 minutes).',
      },
      {
        label: '🔔 Call back (with a count)',
        does: 'Lists your No Answer, Busy and Switched Off SPOCs waiting longest first, each with ✎ Update; shown only when some are waiting.',
      },
      {
        label: 'Clear filters',
        does: 'Removes every filter except the service line.',
      },
      {
        label: 'Export CSV',
        does: 'Downloads the SPOC table for the current filters.',
        superAdmin: true,
      },
      {
        label: 'Service-line buttons (All service lines, KaaS, TaaS, CSR, …)',
        does: 'Limit the whole page to one service line; hidden when the page was opened locked to one line from the Dashboard.',
      },
      {
        label:
          'Activity cards (Total clients, Total SPOCs in scope, SPOCs with activity, Comments, Open tasks, In progress, Closed tasks, Emails logged, No activity yet, Call status set, Meetings logged)',
        does: 'Each shows a count; click to filter the SPOC table to it (Total clients opens a list of clients with / without SPOCs).',
      },
      {
        label:
          'Call outcome cards (Positive outcome, Follow-up / call later, Not reached, Not interested / not relevant)',
        does: 'Filter the table to SPOCs whose call status falls in that group.',
      },
      {
        label:
          'Section headers (Charts, Activity by Person, SPOCs by Call Status, Call Status Change History, Emails Sent, Emp-wise SPOC Call Status)',
        does: 'Fold or unfold each section; bars and numbers inside can be clicked to list those SPOCs.',
      },
      {
        label:
          'Filter form (Service line, Added by, SPOC status, Activity, Client category, SPOC state, SPOC role, Call status, Designation, Last activity from / to, Search)',
        does: 'Set any of them and click “Apply filters” to narrow the cards and the table; Reset clears the form.',
      },
      {
        label:
          'Sortable headings (SPOC, Client, Client category, Industry, Service line, SPOC status, Call status, Comments, Tasks, Emails, Meetings, Last activity)',
        does: 'Click to sort the table by that column; click again to reverse.',
      },
      {
        label: 'Row: client history icon',
        does: 'Opens the Client & SPOC history.',
      },
      {
        label: 'Row: “N changes” under call status',
        does: 'Shows every call-status change for that SPOC.',
      },
      {
        label: 'Row: ✎ Update',
        does: 'Opens the call form to set a new call status, remarks and follow-up.',
      },
      {
        label: 'Row: Comments / Tasks / Emails / Meetings numbers',
        does: 'Open that SPOC’s entries of that kind.',
      },
      {
        label: '‹ › (bottom)',
        does: 'Move between pages of the SPOC table.',
      },
    ],
    tips: [
      'Numbers can be up to 15 minutes old — click “↻ Refresh now” right after you log a lot of calls.',
      'Use the Call back list first thing in the afternoon for people who did not pick up in the morning.',
    ],
  },

  // ───────────────────────────── /replies ─────────────────────────────
  {
    route: '/replies',
    title: 'Replies',
    group: 'Home',
    perm: 'spocs.read',
    what: 'One inbox for every e-mail and WhatsApp reply to our campaigns, on SPOCs you own or campaigns you created, where you write and send the answer.',
    when: 'Sales people and campaign owners several times a day — reply fast, especially on WhatsApp, which allows a free-text answer only within 24 hours.',
    howTo: [
      {
        task: 'Answer a reply',
        steps: [
          'Click the number under “Answer now”.',
          'Click a row to open it: what we sent and what they said.',
          'Type your answer, or click “AI draft” and then check and edit it.',
          'Click Send — it is queued and goes out with the next send run.',
        ],
      },
      {
        task: 'Close a reply you handled somewhere else',
        steps: [
          'Open the row.',
          'Click “Answered elsewhere” (you replied by phone or mail) or “Nothing to answer”.',
          'It moves to Done. Use Reopen if you clicked it by mistake.',
        ],
      },
    ],
    controls: [
      {
        label: 'Person picker (Mine / Everyone)',
        does: 'Shows another person’s replies, or “My whole team”; clear it to see your own.',
        perm: 'clients.assign',
      },
      {
        label: 'All / ✉ Email / 💬 WhatsApp',
        does: 'Shows replies from one channel or both.',
      },
      {
        label: 'Period (Last 24 h … Last 365 days)',
        does: 'How far back to look (90 days at first).',
      },
      {
        label: 'Answer now / Open / Queued / Done / All',
        does: 'Click a number to show those replies: Answer now = open and still answerable, Queued = sent from here and waiting to go out, Done = sent, answered elsewhere or nothing to answer.',
      },
      {
        label: 'Search SPOC, client, text, campaign…',
        does: 'Narrows the list by SPOC, client, reply text, campaign, phone or e-mail.',
      },
      {
        label: 'Click a row',
        does: 'Opens the conversation and the answer box; SPOC and client names open their pages.',
      },
      {
        label: '24 h window column',
        does: 'For WhatsApp, how long is left to send a free-text answer; “closed” means wait until they message again (or call them).',
      },
      {
        label: 'AI draft',
        does: 'Writes a suggested answer into the box — always read it before sending.',
      },
      {
        label: 'Save draft',
        does: 'Keeps your text without sending it.',
      },
      {
        label: 'Send',
        does: 'Queues the answer; the status moves to Sent, or “Not sent” with the reason if it fails. Disabled when the WhatsApp window is closed.',
      },
      {
        label: 'Answered elsewhere / Nothing to answer / Reopen',
        does: 'Mark the reply as handled outside the CRM, or as needing no answer; Reopen puts it back to open.',
      },
    ],
    tips: [
      'The list refreshes itself every 2 minutes, and the 🔔 waiting button in the top bar counts replies to answer.',
      'Answer WhatsApp replies first — after 24 hours you cannot send a free-text answer.',
    ],
  },

  // ───────────────────────────── /whatsapp ─────────────────────────────
  {
    route: '/whatsapp',
    title: 'My WhatsApp',
    group: 'Home',
    perm: 'spocs.read',
    what: 'Every WhatsApp you queued from the SPOC lists, and where each contact stands: queued, sent, delivered, read, replied or failed.',
    when: 'Anyone who sends WhatsApp messages, to check they went out and who replied.',
    howTo: [
      {
        task: 'Check whether my WhatsApp messages were delivered',
        steps: [
          'Pick Today, Last 7 days or Last 30 days.',
          'Read the totals: queued, sent, delivered, replied, failed.',
          'Click a send to open it and see each contact’s status.',
        ],
      },
      {
        task: 'Send a new WhatsApp',
        steps: [
          'Go to the Dashboard.',
          'Right-click a SPOC → Send WhatsApp, or tick several rows → WhatsApp selected.',
          'Come back here to follow it.',
        ],
        perm: 'spocs.update',
      },
    ],
    controls: [
      {
        label: 'Person picker (Everyone)',
        does: 'Shows one person’s WhatsApp sends instead of everyone’s.',
        superAdmin: true,
      },
      {
        label: 'Today / Last 7 days / Last 30 days',
        does: 'How far back to list sends.',
      },
      {
        label: 'Totals (queued, sent, delivered, replied, failed)',
        does: 'Add up every contact of every send in the period.',
      },
      {
        label: 'Click a send row',
        does: 'Opens the list of contacts in that send with each one’s status and times.',
      },
    ],
    tips: [
      '“Queued” usually turns into “Sent” within minutes; the page refreshes itself every minute.',
      'Replies to your WhatsApp messages are answered on the Replies page.',
    ],
  },
];
