// File: pagesSales.ts
// Path: src/content/manual/pagesSales.ts
//
// User manual — the "Sales flow" and "Insights" screens. Written from the page code; keep each
// entry in step with the page when it changes (labels, permissions, what a button does).

import type { ManualControl, ManualPage } from './types';

const SALES = 'Sales flow';
const INSIGHTS = 'Insights';

/** the toolbar every big table in the app shares (Approvals, Pipeline runs …) */
const TABLE_CONTROLS: ManualControl[] = [
  {
    label: 'Filters',
    does: 'Opens the list of filters; pick a field and a value to narrow the table, and remove a filter chip with its ×.',
  },
  {
    label: 'Templates',
    does: 'Saves the current columns, order, filters and sort under a name, or opens one you (or a colleague) saved before.',
  },
  {
    label: 'Focus the table (icon)',
    does: 'Hides the search, filters and cards above the table so the rows get the whole screen; “Show” brings them back.',
  },
  {
    label: '⋯ More table options → Columns',
    does: 'Opens the column bar where you add, hide or drag columns into a new order.',
  },
  {
    label: '⋯ More table options → Full screen',
    does: 'Shows only the table; press Esc or “Exit full screen” to go back.',
  },
  {
    label: '⋯ More table options → Export',
    does: 'Downloads this page of rows, or every matching row, as CSV or Excel.',
    superAdmin: true,
  },
  {
    label: 'Column header',
    does: 'Click a column heading to sort by it or filter on it.',
  },
  {
    label: 'Rows shown / Scroll · Pages',
    does: 'At the bottom of the table: choose how many rows per page, and whether more rows load as you scroll or one page at a time.',
  },
];

export const SALES_PAGES: ManualPage[] = [
  // ───────────────────────────────────────────────────────────────────────────
  // MEETINGS
  // ───────────────────────────────────────────────────────────────────────────
  {
    route: '/meetings',
    title: 'Meetings',
    group: SALES,
    what: 'Every client meeting you are allowed to see, in one place — book one, fill in what happened, and get it approved.',
    when: 'Sales and CSR staff use it daily to book meetings and record minutes; team leads use it to see what is on this week and to approve completed meetings.',
    perm: 'clients.read',
    howTo: [
      {
        task: 'Book a new meeting',
        perm: 'client_notes.create',
        steps: [
          'Click “+ New meeting” at the top right (or press N).',
          'Under “Who are you meeting?”, pick the SPOC — the client fills itself in.',
          'Check the title, then set Date & time, Mode (Virtual or In person) and Category.',
          'If it is virtual, paste the meeting link.',
          'Click “Save meeting”. It now shows under Upcoming.',
        ],
      },
      {
        task: 'Record what happened after the meeting',
        steps: [
          'Click the meeting’s row — it opens right under the row.',
          'Open the “Minutes” tab and write what was said and agreed.',
          'Fill “Proposal” and “Programme” if money or an MOU was discussed.',
          'On the “Meeting” tab set Status to “Completed”.',
          'Click “Save & send” — it goes to your lead for approval.',
        ],
      },
      {
        task: 'Check in at an in-person visit',
        steps: [
          'Open the meeting from the list.',
          'Go to the “Visit & notes” tab.',
          'Click “Take selfie & location” and allow the camera and location when the browser asks.',
          'Check that “Location stamped” appears, then click “Save”.',
        ],
      },
      {
        task: 'Approve a meeting your team member completed',
        steps: [
          'Click “Needs approval” in the row of buttons above the list.',
          'Click a meeting to open it.',
          'Read the minutes and proposal tabs.',
          'Click “Approve”, or “Send back” if something is missing.',
        ],
      },
      {
        task: 'See what is on this month',
        steps: [
          'Click “Calendar” at the top right.',
          'Use the arrows to change month, or “Today” to come back.',
          'Click a day to list only that day’s meetings below the calendar.',
          'Click a meeting chip to open that meeting.',
        ],
      },
    ],
    controls: [
      {
        label: 'Allow desktop notifications',
        does: 'Asks your browser for permission to pop up a reminder shortly before each meeting (only while the CRM is open in a tab).',
      },
      {
        label: '+ New meeting (N)',
        does: 'Opens the new-meeting form at the top of the page; one save books the whole meeting.',
        perm: 'client_notes.create',
      },
      {
        label: 'List / Calendar',
        does: 'Switches between the day-by-day list and a month calendar.',
      },
      {
        label: 'Upcoming · This week · Held · Needs approval · Revenue booked',
        does: 'Summary cards for the people and business unit you have chosen; Revenue booked also shows the amount proposed.',
      },
      {
        label: 'Mine / My team / Everyone',
        does: 'Shows only your meetings, your team’s, or every meeting you may see.',
      },
      {
        label: 'Upcoming / Past / Needs approval',
        does: 'In List view, chooses which meetings are listed: still to happen, already held, or completed and waiting for a lead.',
      },
      { label: 'Search meeting, client or SPOC…', does: 'Filters the list as you type.' },
      {
        label: 'All business units',
        does: 'Limits the list and the cards to one business unit (B2B, B2I or B2G); clear it to see all.',
      },
      {
        label: 'Meeting row',
        does: 'Opens the meeting form right under the row; click again or “Close” to fold it.',
      },
      {
        label: 'Calendar: ‹ › arrows, Today, Clear day, +N more',
        does: 'Moves between months, jumps to this month, clears the chosen day, or lists every meeting on a busy day.',
      },
      {
        label: 'Show the whole month',
        does: 'After you clicked a day in the calendar, removes the day filter from the list.',
      },
      {
        label: 'Tabs: Meeting · Minutes · Proposal · Programme · Files · Visit & notes',
        does: 'The parts of one meeting form; a dot on a tab means it has something filled in.',
      },
      {
        label: 'Save meeting / Save / Save & send',
        does: 'Saves the meeting; when you first mark it Completed the button reads “Save & send” and sends it to your lead for approval.',
      },
      {
        label: 'Close',
        does: 'Folds the meeting form without saving (Escape works too).',
      },
      {
        label: 'Approve / Send back',
        does: 'Shown to the lead who must sign off a completed meeting; approves it or returns it to the person who held it.',
      },
      {
        label:
          'Files tab: Minutes (MOM), RFP / EOI / tender, Proposal, Signed MOU, Credit letter, Sales pitch, Visit photo',
        does: 'Each button uploads a file of that kind to the meeting; click a file name to open it and the bin icon to remove it.',
      },
      {
        label: 'Take selfie & location',
        does: 'Opens the camera (or a file picker on a laptop), uploads the photo and stamps your current location on the meeting.',
      },
      {
        label: 'Use my location (pin icon)',
        does: 'Fills the latitude and longitude boxes from your browser’s location.',
      },
    ],
    tips: [
      'A reminder comes to your bell 30 minutes before a meeting, for the person who owns it and our people attending; it also pops up while the CRM is open in a browser tab. No email or SMS is sent.',
      'A meeting saved without a time is reminded at 9 in the morning of its day.',
      'Pick the SPOC first: the client and a sensible title fill in by themselves.',
      'The first Minutes box becomes the closing note on the task, so write the main outcome there.',
      'If you book no meetings yourself (lead or admin), the page starts on “Everyone” so you are not looking at zeros.',
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // APPROVALS (SPOCs for outreach)
  // ───────────────────────────────────────────────────────────────────────────
  {
    route: '/approvals',
    title: 'Approvals',
    group: SALES,
    what: 'The queue of SPOCs found or scored by the pipeline, waiting for a person to approve them for outreach.',
    when: 'Leads and approvers use it to decide who is worth contacting — only approved SPOCs get outreach emails and campaigns.',
    perm: 'spocs.read',
    howTo: [
      {
        task: 'Approve SPOCs for outreach',
        perm: 'spocs.approve',
        steps: [
          'Stay on “To approve” (the default).',
          'Sort or filter the list — it starts with the highest validation score first.',
          'Tick the box at the start of each SPOC you want, or the top box for the whole page.',
          'Click “Approve” in the bar that appears.',
        ],
      },
      {
        task: 'Undo a decision',
        perm: 'spocs.approve',
        steps: [
          'Click “Approved” or “Rejected” at the top.',
          'Tick the SPOCs you decided by mistake.',
          'Click “Back to pending” — or the opposite decision directly.',
        ],
      },
      {
        task: 'Look at one SPOC before deciding',
        steps: [
          'Click the SPOC’s row.',
          'The SPOC page opens with their details and history.',
          'Use the browser’s Back button to return to the queue.',
        ],
      },
    ],
    controls: [
      {
        label: 'To approve / Approved / Rejected',
        does: 'Switches the list between SPOCs waiting for a decision, those already approved, and those rejected.',
      },
      {
        label: 'Search name, email or designation…',
        does: 'Finds SPOCs in the current list as you type.',
      },
      ...TABLE_CONTROLS,
      { label: 'Row', does: 'Opens that SPOC’s page.' },
      { label: 'Tick boxes', does: 'Select SPOCs so you can decide on many at once.' },
      {
        label: 'Approve',
        does: 'Marks the ticked SPOCs approved for outreach (not shown on the Approved list).',
        perm: 'spocs.approve',
      },
      {
        label: 'Reject',
        does: 'Marks the ticked SPOCs rejected so they get no outreach (not shown on the Rejected list).',
        perm: 'spocs.approve',
      },
      {
        label: 'Back to pending',
        does: 'Returns the ticked SPOCs to the “To approve” queue.',
        perm: 'spocs.approve',
      },
    ],
    tips: [
      'If you see no tick-box actions, your role can look but not decide — ask your admin for “Approve for outreach”.',
      'This page is about SPOCs. Approving a campaign’s recipients happens on Campaign approvals.',
      'Phone, sales status and business unit columns are hidden here by default; add them back from Columns.',
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // SPOC RELEASES
  // ───────────────────────────────────────────────────────────────────────────
  {
    route: '/spoc-releases',
    title: 'SPOC release requests',
    group: SALES,
    what: 'Requests to give up a SPOC you own (release) or to claim one someone else owns (takeover), and their outcome.',
    when: 'Anyone can follow their own requests here; a lead with the right to reassign SPOCs approves or rejects them.',
    perm: 'spocs.read',
    howTo: [
      {
        task: 'Raise a release or takeover request',
        steps: [
          'Open the SPOC’s page (from SPOCs or search).',
          'Click “Request release” if you own the SPOC, or “Request takeover” if you do not.',
          'Write the reason and send.',
          'Follow it here under “Raised by me”.',
        ],
      },
      {
        task: 'Decide a request',
        perm: 'spocs.assign',
        steps: [
          'Open the “To decide” tab.',
          'Read the SPOC, the person asking and the reason.',
          'Type a comment if you want (optional).',
          'Click “Approve” or “Reject”.',
        ],
      },
      {
        task: 'Withdraw your own request',
        steps: [
          'Open “Raised by me”.',
          'Find the request that is still pending.',
          'Click “Withdraw”.',
        ],
      },
    ],
    controls: [
      {
        label: 'Assignments → History (link)',
        does: 'Opens the assignment history, where every approved request shows as an owner change.',
      },
      {
        label: 'To decide',
        does: 'Lists pending requests from your team that are waiting for your decision.',
        perm: 'spocs.assign',
      },
      { label: 'Raised by me', does: 'Lists the requests you raised, whatever their state.' },
      { label: 'All', does: 'Lists every request you are allowed to see.' },
      { label: 'Search SPOC, client, reason…', does: 'Filters the list as you type.' },
      { label: 'SPOC / Client name', does: 'Opens that SPOC’s or client’s page.' },
      {
        label: 'Comment (optional)',
        does: 'A note saved with your decision and shown to everyone under the outcome.',
        perm: 'spocs.assign',
      },
      {
        label: 'Approve',
        does: 'Accepts the request and changes the SPOC’s owner.',
        perm: 'spocs.assign',
      },
      {
        label: 'Reject',
        does: 'Turns the request down; the owner stays the same.',
        perm: 'spocs.assign',
      },
      { label: 'Withdraw', does: 'Cancels your own request while it is still pending.' },
    ],
    tips: [
      'Kind “Release” = the owner wants to give the SPOC up; “Takeover” = someone else wants it.',
      'Decided requests show who decided, when, and their comment.',
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // OUTREACH
  // ───────────────────────────────────────────────────────────────────────────
  {
    route: '/outreach',
    title: 'Outreach',
    group: SALES,
    what: 'Every email pack the pipeline wrote for approved SPOCs, sorted by where it stands: Draft, Reviewed, Sent, Replied, No reply, Bounced.',
    when: 'Sales staff use it to check each pack, send the mails from their own Outlook, and record that they were sent and what came back.',
    perm: 'outreach.read',
    howTo: [
      {
        task: 'Review a new pack',
        perm: 'outreach.manage',
        steps: [
          'Stay on the “Draft” tab.',
          'Click “Show N emails” on a pack and read every mail.',
          'Fix any mail with “Edit”, then “Save”.',
          'Click “Mark reviewed” — the pack moves to Reviewed.',
        ],
      },
      {
        task: 'Send a mail and record it',
        perm: 'outreach.manage',
        steps: [
          'Open the “Reviewed” tab and click “Show N emails”.',
          'Click “Copy” on the next mail and paste it into a new Outlook mail to the SPOC.',
          'Send it from Outlook.',
          'Back here, click “Mark sent”, check the date and click “Mark as sent”.',
        ],
      },
      {
        task: 'Record the reply',
        perm: 'outreach.manage',
        steps: [
          'Find the pack on the “Sent” tab.',
          'Click “Replied”, “No reply” or “Bounced”.',
          'For a reply, set the date it came in.',
          'Write a short note (what they said, the next step) and click “Save”.',
        ],
      },
    ],
    controls: [
      {
        label: 'All · Draft · Reviewed · Sent · Replied · No reply · Bounced',
        does: 'Tabs that show packs in one state; the small number is how many are in it.',
      },
      { label: 'Search client or SPOC', does: 'Finds packs by client or SPOC name.' },
      {
        label: 'SPOC / client name on a pack',
        does: 'Opens the SPOC’s page, or the client’s Outreach tab.',
      },
      {
        label: 'Mark reviewed',
        does: 'Says a person has read the draft pack; it moves to Reviewed and can now be sent.',
        perm: 'outreach.manage',
      },
      {
        label: 'Back to draft',
        does: 'Moves a reviewed pack back to Draft.',
        perm: 'outreach.manage',
      },
      {
        label: 'Replied / No reply / Bounced',
        does: 'Records the outcome of a sent pack with a note (and the reply date for Replied).',
        perm: 'outreach.manage',
      },
      { label: 'Show N emails / Hide emails', does: 'Opens or folds the mails inside the pack.' },
      { label: 'Copy', does: 'Copies the subject and body so you can paste them into Outlook.' },
      {
        label: 'Edit',
        does: 'Lets you change the subject and body of a mail that is not sent yet; “Save” keeps it, “Cancel” drops your changes.',
        perm: 'outreach.manage',
      },
      {
        label: 'Mark sent',
        does: 'Records the date you sent this mail from Outlook; the text is locked after that.',
        perm: 'outreach.manage',
      },
      {
        label: 'Undo',
        does: 'Marks a sent mail as not sent again.',
        perm: 'outreach.manage',
      },
      { label: 'History', does: 'Shows who changed the pack and when.' },
      { label: 'Previous / Next', does: 'Moves between pages of packs (20 per page).' },
    ],
    tips: [
      'The CRM does not send these mails — you send them from Outlook and record it here.',
      'A pack must be marked reviewed before any of its mails can be marked sent.',
      'Packs appear only after “Write outreach emails” has run for approved SPOCs.',
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // CAMPAIGNS
  // ───────────────────────────────────────────────────────────────────────────
  {
    route: '/campaigns',
    title: 'Campaigns',
    group: SALES,
    what: 'The list of email and WhatsApp campaigns — a Fresh message plus up to five follow-ups (FU 1–FU 5) to many SPOCs.',
    when: 'People who run outreach build and schedule campaigns here; everyone with outreach access can see them and their results.',
    perm: 'outreach.read',
    howTo: [
      {
        task: 'Find a campaign and see how it did',
        steps: [
          'Type part of its name in “Search campaigns…”.',
          'Check Status and Recipients in the row.',
          'Click the campaign name to open its results.',
        ],
      },
      {
        task: 'Start a new campaign',
        perm: 'outreach.manage',
        steps: [
          'Open the “Create Campaign” tab.',
          'Pick the SPOCs, the date and the mails (see the Create Campaign page).',
          'Click “Create & Assign Campaign”; it goes for approval.',
        ],
      },
      {
        task: 'Send a WhatsApp message to a few contacts every day (daily plan)',
        perm: 'spocs.update',
        steps: [
          'Open 💬 WhatsApp › WA Create Campaign and choose the Contact Stage, the first day, the time and the message.',
          'Tick “🔁 Repeat daily” and say how many contacts a day, in each list (business unit + service line).',
          'Leave “All contacts of the filters” ticked, or un-tick it to use only the SPOCs you ticked.',
          'Click “🔁 Save daily plan” and check the numbers in the question. Each day’s batch is made 2 days ahead and waits in WhatsApp Approvals.',
          'Follow it under “🔁 My daily plans”: pause, resume, stop, or change the number per day.',
        ],
      },
      {
        task: 'Approve WhatsApp campaigns',
        steps: [
          'Open 💬 WhatsApp › WhatsApp Approvals › Waiting for me. “WhatsApp only” and “Email → WhatsApp” show one kind.',
          'Click “👁 View message” to see what will be sent, and un-tick contacts who should not get it.',
          'Click Approve or Reject and write a comment. To decide several at once, tick them on the left and use “Approve selected”.',
        ],
      },
    ],
    controls: [
      {
        label: 'Create Campaign',
        does: 'The tab where you pick SPOCs, date and mails, and send the campaign for approval.',
        perm: 'outreach.manage',
      },
      { label: 'Search campaigns…', does: 'Filters the list by campaign name as you type.' },
      { label: 'Campaign name', does: 'Opens that campaign’s results page.' },
    ],
    tips: [
      'Statuses: Draft (not scheduled), Scheduled, Running, Paused, Done, Cancelled.',
      'The CRM only queues the campaign for sending; the sending automation (n8n) picks it up at its time. Results appear once the provider reports them.',
      'In the 🤖 Bot Room, click “Replies to answer” to read and answer the WhatsApp replies that can still be answered.',
      '“Sequence” is how many stages (Fresh + follow-ups) the campaign has.',
    ],
  },
  {
    route: '/campaigns/[id]',
    title: 'Campaign results',
    group: SALES,
    what: 'One campaign: its status, its approval, how many recipients reached each step (sent → replied), the messages and the audience.',
    when: 'The campaign’s creator and leads open it to check a send and its numbers.',
    perm: 'outreach.read',
    howTo: [
      {
        task: 'Send an email campaign for approval',
        perm: 'outreach.manage',
        steps: [
          'Open the campaign from the Campaigns list.',
          'In the approval strip, click “✅ Submit for approval”.',
          'Follow its progress level by level in the same strip.',
          'Click “Open Campaign Approvals →” to see the full detail.',
        ],
      },
      {
        task: 'Read the results',
        steps: [
          'Look at the number cards: Recipients, Sent, Delivered, Opened, Clicked, Replied, Bounced.',
          'Under “The sequence”, see how many were sent at each stage.',
          'Under “Audience”, see the filter the recipients were picked by.',
        ],
      },
    ],
    controls: [
      { label: '‹ Campaigns', does: 'Goes back to the campaign list.' },
      {
        label: '✅ Submit for approval',
        does: 'Shown on an email campaign that is not under approval yet; starts the four-level approval so only SPOCs every level approves are handed to the sender. Its creator or a super admin can also see it.',
        perm: 'outreach.manage',
      },
      {
        label: 'Approval strip (L1–L4)',
        does: 'Shows the approval status and who decided each level.',
      },
      {
        label: 'Open Campaign Approvals →',
        does: 'Opens Campaign approvals showing all campaigns, any status.',
      },
      {
        label: 'Recipients · Sent · Delivered · Opened · Clicked · Replied · Bounced',
        does: 'How many recipients reached each step, as reported back by the sending provider.',
      },
    ],
    tips: [
      'WhatsApp campaigns do not go through this approval strip — only email campaigns do.',
      'The audience is worked out fresh when the campaign runs: only approved SPOCs with an email (or mobile, for WhatsApp).',
      'There is no edit, pause or cancel button on this page.',
    ],
  },
  {
    route: '/campaigns/new',
    title: 'Create Campaign',
    group: SALES,
    what: 'Opens 📣 Campaigns on the Create Campaign tab: pick up to 50 SPOCs, the date and time, and the mails, then send the campaign for approval.',
    when: 'People who run outreach use it for a first mail and its follow-ups. WhatsApp campaigns are made in 💬 WhatsApp › WA Create Campaign.',
    perm: 'outreach.manage',
    howTo: [
      {
        task: 'Create a campaign',
        steps: [
          'Choose the Contact Stage, the Campaign Category, a working day and the time.',
          'Choose Generic and a template (or type the mails there), or Personalised to use the mails written for each SPOC. For CSR and KaaS you can have them written here with your own Claude key; KaaS mails need the client’s Tech Stack report and Training Programs, and a pop-up lists the clients that lack them. If the page says KaaS is not switched on yet, it only checks the clients.',
          'Tick SPOCs in the table, or click Auto 25 / Auto 50 to pick the best ones.',
          'Click “Create & Assign Campaign”. It goes for approval; nothing is sent before that.',
        ],
      },
      {
        task: 'Create a campaign for SPOCs you ticked, or for one client',
        steps: [
          'On the dashboard, tick SPOCs and click “New campaign for these” — or open a row’s ⋯ menu and choose “New campaign for client”.',
          'Create Campaign opens with those SPOCs listed; ticked ones are already selected (the first 50).',
          'Pick the date and the mails and create it as usual.',
        ],
      },
    ],
    controls: [
      { label: 'Contact Stage', does: 'Lists SPOCs never contacted, or at one follow-up stage.' },
      {
        label: 'Auto 25 / Auto 50',
        does: 'Selects the best SPOCs: biggest clients first, highest designation first.',
      },
      {
        label: 'Create & Assign Campaign',
        does: 'Spreads the SPOCs over your sender mailboxes and sends the campaign for approval.',
        perm: 'outreach.manage',
      },
      {
        label: '📜 History',
        does: 'Every e-mail campaign with its clients, SPOCs and mails sent.',
      },
    ],
    tips: [
      'A greyed-out SPOC shows the reason it cannot go in this campaign.',
      'Weekends and public holidays cannot be picked.',
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // CAMPAIGN APPROVALS
  // ───────────────────────────────────────────────────────────────────────────
  {
    route: '/campaign-approvals',
    title: 'Campaign approvals',
    group: SALES,
    what: 'Email campaigns going through four approval levels, SPOC by SPOC: L1 the creator’s approver → L2 the sales person of each client → L3 the service-line approver → L4 the final approver.',
    when: 'Approvers open it when a campaign is waiting for them; creators use “Created by me” to follow their campaigns.',
    perm: 'spocs.read',
    howTo: [
      {
        task: 'Approve a campaign on your turn',
        steps: [
          'Stay on “Waiting for me”. Cards marked “your turn” are open already.',
          'Read the SPOC list; click 📄 to see the mails a SPOC will get.',
          'Untick any SPOC you do not approve — unticked ones are rejected.',
          'Write why the ticked are approved (and why the unticked are rejected).',
          'Click “✓ Approve ticked”. It passes to the next level.',
        ],
      },
      {
        task: 'Reject a whole campaign',
        steps: [
          'Open the campaign card on your turn.',
          'Write the reason in the reject box.',
          'Click “✗ Reject all”.',
        ],
      },
      {
        task: 'Restore SPOCs rejected at an earlier level (L3 / L4)',
        steps: [
          'Open the card on your turn.',
          'Tick the SPOCs in the “Restore” column.',
          'Explain why the designation is valid in the third box.',
          'Click “✓ Approve ticked”.',
        ],
      },
      {
        task: 'Find what is waiting for a given send date',
        steps: [
          'Look at “Waiting for you, by send date”.',
          'Click a date chip — the list shows only that day.',
          'Click “All dates” to clear it.',
        ],
      },
    ],
    controls: [
      {
        label: 'Who approves',
        does: 'Opens the rules: L1 approver per creator, L3 per service line, L4 final, and an optional separate B2G chain with who may create B2G campaigns and a pass-over time. Only approval admins see it.',
      },
      {
        label: 'Waiting for me / Created by me / All',
        does: 'Shows campaigns on your turn, campaigns you created, or every campaign you can see.',
      },
      {
        label: 'All · IT · Non-IT · IT Expenses · Implementors · Donors',
        does: 'Splits the SPOCs inside each card by client industry (on this screen only).',
      },
      {
        label: 'Status (Any / Pending / Approved / Rejected / Restored)',
        does: 'Filters campaigns by approval status; Restored shows only for L3 / L4 approvers.',
      },
      { label: 'Send date from / to', does: 'Shows campaigns sending between these dates.' },
      {
        label: 'All service lines',
        does: 'Filters to CSR, KaaS or TaaS campaigns (shown to final approvers and admins).',
      },
      {
        label: 'All business units / B2G only',
        does: 'Shows only campaigns following the B2G approval chain when set.',
      },
      { label: 'All dates', does: 'Clears the send-date range.' },
      { label: 'Refresh', does: 'Reloads the list.' },
      {
        label: 'Date chips (Waiting for you, by send date)',
        does: 'Shows only your pending campaigns that send on that date.',
      },
      { label: 'Campaign card header', does: 'Opens or folds the card.' },
      { label: 'Client name', does: 'Opens the client in a new tab.' },
      { label: '📄', does: 'Shows the first mail and follow-ups this SPOC will receive.' },
      {
        label: 'Tick boxes',
        does: 'On your turn, ticked SPOCs are approved and unticked ones are rejected.',
      },
      {
        label: 'Restore',
        does: 'For L3 / L4: tick a SPOC rejected at an earlier level to approve it again.',
      },
      {
        label: '✓ Approve ticked',
        does: 'Saves your decision for this level with your comments and passes the campaign on.',
      },
      { label: '✗ Reject all', does: 'Rejects the campaign at your level with your comment.' },
      {
        label: 'Set new time',
        does: 'When approval finished after the send time, sets a new date and time for the mail that has not gone yet.',
      },
      {
        label: '🚨 Emergency approve → Approve all waiting',
        does: 'Approves every waiting SPOC at this level and the levels after it; needs a note saying who did not act and why it cannot wait.',
        superAdmin: true,
      },
    ],
    tips: [
      'Only SPOCs approved at every level are handed to the sender.',
      'At level 2 a sales person sees only the SPOCs of their own clients.',
      'Hover a SPOC’s status chip to see its full history across levels.',
      'Cards marked “decided in CASPA” were approved in the old system and are read-only.',
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // WEEKLY REVIEW
  // ───────────────────────────────────────────────────────────────────────────
  {
    route: '/weekly-review',
    title: 'Weekly Plan & Review',
    group: SALES,
    what: 'Your weekly numbers — this week’s actuals and next week’s plan — one card per business unit, plus a weekly consolidation.',
    when: 'Every salesperson fills it each week; leads switch to “My team” to read everyone’s and see who has not filed.',
    perm: 'clients.read',
    howTo: [
      {
        task: 'Fill this week’s review',
        steps: [
          'Check the month, year and week at the top show this week (click “This week” if not).',
          'In each business unit card, fill “This week” and “Next week (plan)” for each metric.',
          'Add remarks — stuck accounts, help needed.',
          'Click “Save draft” to finish later, or “Submit”.',
        ],
      },
      {
        task: 'Fill the weekly consolidation',
        steps: [
          'Fill at least one business unit card first.',
          'Open “Consolidation — sales discipline & closing” below the cards.',
          'Answer the discipline numbers and the closing questions.',
          'Click “Save consolidation”.',
        ],
      },
      {
        task: 'See your team’s week',
        perm: 'clients.assign',
        steps: [
          'Click “My team” at the top right.',
          'Read the totals: meetings, data grabbing, proposals submitted and closed.',
          'Check “Not filed yet” for who still has to fill.',
          'Scan the table for each person’s numbers and status.',
        ],
      },
    ],
    controls: [
      {
        label: 'Mine / My team',
        does: 'Switches between your own cards and the team roll-up.',
        perm: 'clients.assign',
      },
      { label: 'Month / Year', does: 'Chooses the period to show.' },
      { label: '‹ W1–W6 ›', does: 'Steps back or forward by week of the month.' },
      { label: 'This week', does: 'Jumps back to the current week.' },
      {
        label: 'Business unit card (e.g. B2B · CSR, B2I, B2G)',
        does: 'One card per business unit; B2B has one card per service line.',
      },
      {
        label: 'Split this week by service line',
        does: 'Opens an optional breakdown of this week’s numbers by service line (for reference, not added up).',
      },
      { label: 'Remarks', does: 'Free text for anything worth saying about the week.' },
      { label: 'Save draft', does: 'Saves the card without submitting.' },
      { label: 'Submit', does: 'Saves the card as submitted so your lead sees it as filed.' },
      {
        label: 'Consolidation — sales discipline & closing',
        does: 'Opens the once-a-week questions (outreach volume, conversion %, pipeline value, top deals, commitments).',
      },
      { label: 'Save consolidation', does: 'Saves the consolidation answers for the week.' },
    ],
    tips: [
      'Weeks are counted inside the month (W1–W6), not across the year.',
      'A past week locks and shows “Closed — read only”.',
      'Business unit (B2B, B2I, B2G) is the type of customer; service line (CSR, KaaS, TaaS) is what we sell — OEM numbers go in the KaaS card.',
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // DELIVERY TRACKING
  // ───────────────────────────────────────────────────────────────────────────
  {
    route: '/delivery-tracking',
    title: 'Delivery tracking',
    group: SALES,
    what: 'Planned vs achieved for the recruitment pipeline — Profile Sourcing, Client Selection, Client Submission, NDA Released, Candidate Reachouts, Closures — per person per week.',
    when: 'Delivery and recruitment staff enter their week; managers read the whole reporting line and export it.',
    perm: 'clients.read',
    howTo: [
      {
        task: 'Enter your week',
        steps: [
          'Click “+ New entry” (or the “Form” tab).',
          'Check Year, Month and Week.',
          'Fill Planned and Achieved for each stage — Variance works itself out.',
          'Tick “CRM updated” if you have, add remarks, and click “Save entry”.',
        ],
      },
      {
        task: 'Correct an entry',
        steps: [
          'Find the row in the report.',
          'Click the pencil icon.',
          'Change the numbers and click “Update entry”.',
        ],
      },
      {
        task: 'Report on a person or a month',
        steps: [
          'Pick the person (managers only), year, month and week.',
          'Read the cards: Planned, Achieved (big number) and the +/- difference.',
          'Click “Export to Excel” to download the rows.',
          'Click “Reset” to clear the filters.',
        ],
      },
    ],
    controls: [
      { label: 'Report / Form', does: 'Switches between the report and the entry form.' },
      { label: '+ New entry', does: 'Opens an empty form for a new week.' },
      {
        label: 'All users',
        does: 'Limits the report to one person.',
        perm: 'clients.assign',
      },
      { label: 'All years / All months / All weeks', does: 'Limits the report to that period.' },
      { label: 'Reset', does: 'Clears all filters.' },
      {
        label: 'Stage cards',
        does: 'For each stage: planned, achieved and the difference (green ahead, red behind).',
      },
      {
        label: 'Hide controls / Show controls',
        does: 'Hides the filters and cards so the table gets more room, and brings them back.',
      },
      {
        label: 'Export to Excel',
        does: 'Downloads the rows on this page as a CSV file that opens in Excel.',
      },
      { label: 'Pencil (Edit)', does: 'Opens that entry in the form to change it.' },
      { label: 'Bin (Delete)', does: 'Removes the entry after you confirm.' },
      { label: '‹ › (pages)', does: 'Moves between pages of 50 rows.' },
      { label: '‹ Back to report', does: 'Leaves the form without saving.' },
      {
        label: 'Person',
        does: 'In the form, chooses whose week you are entering (blank means you).',
        perm: 'clients.assign',
      },
      { label: 'CRM updated', does: 'Tick to say the CRM has been updated for this week.' },
      { label: 'Save entry / Update entry', does: 'Saves the week and returns to the report.' },
    ],
    tips: [
      'Managers see everyone in their reporting line; others see only their own rows.',
      'Week cannot be changed when editing an entry — delete it and enter it again if the week was wrong.',
      'Export downloads only the rows on the current page; narrow the filters first if you need a specific set.',
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // PIPELINE RUNS
  // ───────────────────────────────────────────────────────────────────────────
  {
    route: '/pipeline-runs',
    title: 'Pipeline runs',
    group: SALES,
    what: 'A log of every enrichment and validation job run for your clients and SPOCs — status, who started it, how long it took, cost and errors.',
    when: 'Anyone who starts pipeline steps uses it to see whether a run finished, what it found, and what to do when one fails.',
    perm: 'step_runs.read',
    howTo: [
      {
        task: 'Check what a run did',
        steps: [
          'Find the run (filter by Step, Client or Status if needed).',
          'Click the row — a side panel opens.',
          'Read “What this run produced” and “Needs a look”.',
          'Use the links in the panel to open the client, its SPOCs or Approvals.',
        ],
      },
      {
        task: 'Deal with a failed run',
        steps: [
          'Filter Status to the failed state.',
          'Click the run and read the error and “How to continue”.',
          'Follow the advice, then start the step again from the client or SPOC page.',
        ],
      },
      {
        task: 'Stop a run that is still going',
        perm: 'step_runs.cancel',
        steps: [
          'Click the running row.',
          'Click “Stop” in the panel header.',
          'Confirm — whatever it has already found is kept.',
        ],
      },
    ],
    controls: [
      {
        label: 'Configured steps (chips)',
        does: 'The steps that exist; the dot shows the service health (green healthy, red failing, amber paused). Hover for details.',
      },
      ...TABLE_CONTROLS,
      {
        label: 'Row',
        does: 'Opens the run’s side panel with details, results, credits, child runs and timeline.',
      },
      { label: 'Client / SPOC name', does: 'Opens that client or SPOC.' },
      {
        label: 'Stop',
        does: 'Stops a queued or running run after you confirm; what it found so far stays.',
        perm: 'step_runs.cancel',
      },
    ],
    tips: [
      'Runs are started from the step buttons on a client or SPOC page, not from here.',
      'The list refreshes by itself every few seconds while any run is still moving.',
      'Show the hidden “Error” column from Columns to scan failures quickly.',
    ],
  },
  {
    route: '/pipeline-runs/[id]',
    title: 'Run results',
    group: SALES,
    what: 'Everything one finished run touched, marked New, Changed (old → new), Already there, Kept CRM value or Locked.',
    when: 'Opened from a finished run’s pop-up or notification, by whoever started the run or checks the data.',
    perm: 'step_runs.read',
    howTo: [
      {
        task: 'See what changed on a client',
        steps: [
          'Read the counts at the top.',
          'Click “New” or “Changed” to show only those rows.',
          'In each section (Offices, SPOCs, CSR figures…), check the values.',
          'Click “Open on the client” to jump to that tab on the client.',
        ],
      },
    ],
    controls: [
      {
        label: 'Pipeline runs / client (breadcrumbs)',
        does: 'Goes back to the run list or to the client.',
      },
      { label: 'Open <client>', does: 'Opens the client the run was for.' },
      { label: 'All / New / Changed / Unchanged', does: 'Filters the rows in every section.' },
      { label: 'Open on the client', does: 'Opens the matching tab on the client page.' },
    ],
    tips: [
      '“Locked” means a person entered or corrected the value, so the pipeline leaves it alone.',
      '“Kept CRM value” means the pipeline found something different but the CRM value stays — check “Needs a look”.',
      'A “Run all steps” run shows each step’s results one after another.',
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // REPORTS
  // ───────────────────────────────────────────────────────────────────────────
  {
    route: '/reports',
    title: 'Reports',
    group: INSIGHTS,
    what: 'A report builder: count clients or SPOCs grouped by anything, as bars, donut, table or trend, then click a bar to see the records behind it.',
    when: 'Managers and anyone who needs numbers — pipeline by status, coverage by state, data quality by BU — for a review or a meeting.',
    perm: 'reports.read',
    anyPerm: ['clients.read', 'spocs.read'],
    tourId: 'reports',
    howTo: [
      {
        task: 'Start from a ready-made report',
        steps: [
          'Click a template card at the top, e.g. “Pipeline by sales status”.',
          'The chart appears on the right.',
          'Change the look with Bars / Donut / Table / Trend.',
        ],
      },
      {
        task: 'Build your own report',
        steps: [
          'On the left, choose SPOCs or Clients.',
          'Pick “Rows — group by” and, if you want, “Columns — split by”.',
          'Set “Show top” and add filters or a created-date range.',
          'Pick a visual at the top of the result.',
        ],
      },
      {
        task: 'See the records behind a number',
        steps: [
          'Click a bar, slice or table cell.',
          'A side panel lists the matching records.',
          'Click “Open as full list” to open them in the full table.',
        ],
      },
      {
        task: 'Save and share a report',
        steps: [
          'Click “Save report”, give it a name.',
          'Turn on “Share with everyone” if you are allowed to.',
          'Click “Save”. Open it later from “Saved reports”.',
          'Click “Copy link” to send someone a link to it.',
        ],
      },
    ],
    controls: [
      { label: 'Help (?)', does: 'Opens the help notes for Reports.' },
      {
        label: 'Saved reports',
        does: 'Lists your saved reports and shared ones; click one to open it, or the bin to delete your own.',
      },
      {
        label: 'Start a new report',
        does: 'Inside Saved reports: clears everything back to the default report.',
      },
      { label: 'Copy link', does: 'Copies a link that opens this exact report.' },
      {
        label: 'Export',
        does: 'Downloads the result as an Excel file (not for Trend).',
        superAdmin: true,
      },
      {
        label: 'Save report / Save',
        does: 'Saves a new report under a name, or updates the saved report you own and have open.',
      },
      { label: 'Template cards', does: 'Load a ready-made report you can then change.' },
      { label: 'SPOCs / Clients', does: 'Chooses what you are counting.' },
      { label: 'Rows — group by', does: 'The field that makes the rows or bars.' },
      { label: 'Swap (⇄)', does: 'Swaps the rows and columns.' },
      {
        label: 'Columns — split by',
        does: 'Splits each row by a second field; “No split” turns it off.',
      },
      { label: 'Show top', does: 'How many groups to show.' },
      { label: 'Created from / to', does: 'Counts only records created in this date range.' },
      { label: 'Filters', does: 'Narrow the records counted (status, BU, handler and more).' },
      { label: 'Clear filters', does: 'Removes all filters and the date range.' },
      { label: 'Bars / Stacked · Donut · Table · Trend', does: 'Changes how the result is drawn.' },
      { label: 'Day / Week / Month', does: 'For Trend: the size of each time step.' },
      { label: '% switch', does: 'With a split, shows shares instead of counts.' },
      {
        label: 'Share with everyone',
        does: 'In the save dialog: lets everyone open the report; each person sees numbers for their own scope.',
        perm: 'views.share',
      },
    ],
    tips: [
      'Numbers only ever include the clients and SPOCs you are allowed to see.',
      'You can drill into most bars, but not into “Not set”.',
      'Use “Copy link” instead of screenshots so others get live numbers.',
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // AI CANVAS
  // ───────────────────────────────────────────────────────────────────────────
  {
    route: '/ai-canvas',
    title: 'AI Canvas',
    group: INSIGHTS,
    what: 'Ask for a report in plain words and get charts and tables built from live CRM numbers; then keep refining it by chatting.',
    when: 'Anyone with AI Canvas access who wants a report without building it by hand — for a review, a quick answer, or a slide.',
    perm: 'ai_assistant.canvas_use',
    howTo: [
      {
        task: 'Turn it on the first time',
        steps: [
          'Open AI Canvas from the sidebar.',
          'If it says “AI Canvas is off for you”, click “Turn on AI Canvas”.',
          'If it says it is not available, ask your admin to enable it for your role.',
        ],
      },
      {
        task: 'Ask for a report',
        steps: [
          'Type what you want, e.g. “CSR spent by FY and top 10 clients”, or click a “Try” suggestion.',
          'Press Enter or click “Send”.',
          'The canvas appears on the right.',
          'Ask a follow-up: “make it a pie”, “only this year”.',
        ],
      },
      {
        task: 'Tidy the canvas',
        steps: [
          'Hover a block to see its small tools.',
          'Change the chart type, width or order, or remove the block.',
          'Click “Explain” for a plain-words summary.',
          'Click “Save as template” to keep it for later.',
        ],
      },
      {
        task: 'Open an earlier canvas',
        steps: [
          'Find it in the history list on the left (“History” on a phone).',
          'Search it if the list is long.',
          'Click it to open; pin it to keep it at the top.',
        ],
      },
    ],
    controls: [
      { label: 'Turn on AI Canvas', does: 'Switches the canvas on for you.' },
      {
        label: 'Shared templates',
        does: 'Opens saved canvases — yours and ones shared with you — to open again.',
      },
      { label: '+ New canvas', does: 'Starts a fresh conversation and canvas.' },
      { label: 'Search history…', does: 'Finds an earlier canvas by title.' },
      { label: 'History item', does: 'Opens that earlier canvas.' },
      { label: 'Pin', does: 'Keeps that canvas at the top of the history.' },
      { label: 'Bin (history)', does: 'Removes that canvas from your history.' },
      { label: 'Your most asked / Try', does: 'Ready questions; click one to send it.' },
      {
        label: 'Message box',
        does: 'Type your question; Enter sends, Shift+Enter makes a new line.',
      },
      { label: 'Send', does: 'Sends your question to the assistant.' },
      { label: 'Explain', does: 'Asks the assistant to explain the report on screen.' },
      { label: 'Refresh', does: 'Re-runs the canvas with the latest numbers.' },
      {
        label: 'Save as template',
        does: 'Saves the canvas under a name (optionally shared) so it can be re-run without asking the AI again.',
        perm: 'ai_assistant.canvas_save_template',
      },
      {
        label: 'Export (Excel / PowerPoint / PDF)',
        does: 'Downloads the canvas as an Excel or PowerPoint file, or prints it to PDF.',
        superAdmin: true,
      },
      {
        label: 'Block tools: chart type, width, move earlier / later, remove',
        does: 'Change one block of the canvas; changes are saved to this conversation.',
      },
      {
        label: 'Earlier report (one-line card)',
        does: 'Brings back a report from earlier in this session.',
      },
    ],
    tips: [
      'The canvas is read-only: reports never change anything. To change records, give the assistant an instruction on the record’s page; it shows the change and waits for you to confirm.',
      'The AI only sees the list of available reports, never your data; the numbers come straight from the CRM and respect what you may see.',
      'Saved templates re-run without using an AI call, so they work even when AI calls run out.',
      'The same assistant opens as a side panel on other pages, so a conversation continues wherever you are.',
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  // ORG CHART
  // ───────────────────────────────────────────────────────────────────────────
  {
    route: '/org',
    title: 'Org chart',
    group: INSIGHTS,
    what: 'Who reports to whom, drawn as a tree, with what each person carries: clients, SPOCs, open and overdue tasks.',
    when: 'Anyone can open it to find a colleague or their manager; leads use it to check a team’s workload.',
    howTo: [
      {
        task: 'Find a person and their numbers',
        steps: [
          'Type a name, role or department in the search box.',
          'Click the person’s card — a panel opens on the right.',
          'Read People below, Clients assigned, SPOCs handled, Open tasks and Overdue.',
          'Click Clients assigned or SPOCs handled to open those lists.',
        ],
      },
      {
        task: 'Move around a big chart',
        steps: [
          'Drag the chart to move it.',
          'Use Zoom in / Zoom out, or Fit to see everything.',
          'Fold a team with its button to hide the people below.',
        ],
      },
    ],
    controls: [
      {
        label: 'Totals line',
        does: 'People, people with a team, client assignments, SPOCs and overdue tasks in the chart.',
      },
      { label: 'Search name, role, department…', does: 'Highlights the people who match.' },
      {
        label: 'Zoom in / Zoom out / Fit',
        does: 'Changes the chart size, or fits the whole chart on screen.',
      },
      { label: 'Fold / Show N people below', does: 'Hides or shows a manager’s team.' },
      { label: 'Person card', does: 'Opens (or closes) that person’s panel.' },
      { label: 'Reports to', does: 'In the panel: jumps to that person’s manager.' },
      {
        label: 'Clients assigned / SPOCs handled',
        does: 'Opens the client or SPOC list filtered to that person.',
      },
      { label: 'Reports directly', does: 'Click a name to jump to that team member.' },
      {
        label: 'Ask AI about <name>’s team',
        does: 'Opens the AI assistant with a question about that team’s workload.',
      },
      { label: 'Close (×)', does: 'Closes the person panel.' },
    ],
    tips: [
      'You always see yourself and the people below you; people allowed to view users see more.',
      'The colour strip on a card shows the kind of role: leadership, manager, team lead, executive, admin / HR.',
    ],
  },
];
