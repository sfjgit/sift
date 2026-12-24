// File: pageGuides.ts
// Path: src/features/guide/pageGuides.ts
//
// What Disha says about each page — free (no AI): what the page is for, what to do, what not to do,
// and the page's tour (highlights) when there is one. Keep in step with what is built
// (src/content/appStatus.ts); the AI side's knowledge is crm-core-service/src/docs/guideKnowledge.ts.

export interface PageGuide {
  /** path prefix; "[id]" matches one segment */
  route: string;
  title: string;
  purpose: string;
  dos: string[];
  donts: string[];
  /** tour id in features/tour/tours (Show me) */
  tourId?: string;
}

export const PAGE_GUIDES: PageGuide[] = [
  {
    route: '/dashboard',
    title: 'Dashboard',
    purpose:
      'Your one working screen: every SPOC or client you are allowed to see, with live counts. Choose SPOCs or Clients, Mine / My team / Everyone, a business unit and a service line, then filter — every number and the table follow.',
    dos: [
      'Start on Call priority (the first pill) and work down the list.',
      'Use Filters for country, state, designation and more — the chips above the table show what is on; click one to change it.',
      'Click any number card to open exactly those records.',
      'Right-click a row for everything you can do with that SPOC or client.',
    ],
    donts: [
      'Don’t forget a filter is on — check the chips if the numbers look small.',
      'Don’t add a SPOC before searching; they may already exist.',
    ],
    tourId: 'welcome',
  },
  {
    route: '/clients/[id]',
    title: 'Client page',
    purpose:
      'Everything about one organisation: information, activity and tasks, offices, CSR, reports, SPOCs, meetings, outreach and engine runs — one section each.',
    dos: [
      'Log every call and meeting in Activity & tasks, with the next step and a date.',
      'Add the people you speak to under SPOC details — search first, they may exist.',
      'Fill empty fields when you learn something new.',
    ],
    donts: [
      'Don’t overwrite a filled field to correct it — ask a super admin (the edit rule).',
      'Don’t add a second SPOC for the same person; add the new number or email to their contact list.',
    ],
    tourId: 'client-detail',
  },
  {
    route: '/clients',
    title: 'Clients',
    purpose:
      'One table of every organisation. The switch next to the title (All · CSR · B2B · B2G · B2I) arranges the list, its columns and filters for that line of business.',
    dos: [
      'Pick your line of business first, then filter.',
      'Arrange columns, then “Save as my default” so they come back.',
      'Use Find a filter in Filters to reach any filter fast; save filter + columns as a Template.',
    ],
    donts: [
      'Don’t create a client before searching for it — duplicates split the history.',
      'Don’t export to work offline; filters and templates keep everyone on the same data.',
    ],
    tourId: 'clients',
  },
  {
    route: '/spocs',
    title: 'SPOCs',
    purpose:
      'Every contact person across clients. A person is stored once; a SPOC is their role at one client.',
    dos: [
      'Set the sales status after every call.',
      'Mark a wrong number or bounced email as wrong — the next working one becomes main.',
    ],
    donts: [
      'Don’t delete a contact to “fix” it — mark it wrong.',
      'Don’t type the same person twice; open the existing SPOC.',
    ],
    tourId: 'spocs',
  },
  {
    route: '/approvals',
    title: 'Approvals',
    purpose: 'SPOCs the engines found and client requests waiting for a lead to approve or reject.',
    dos: ['Check the email and designation before approving.', 'Reject with a short reason.'],
    donts: ['Don’t approve in bulk without opening a few first.'],
  },
  {
    route: '/outreach',
    title: 'Outreach',
    purpose: 'Emails the engines drafted for your SPOCs — review, then send, and track replies.',
    dos: ['Read each draft and fix the name and context before sending.'],
    donts: ['Don’t send to an email marked wrong or risky.'],
  },
  {
    route: '/pipeline-runs',
    title: 'Pipeline runs',
    purpose:
      'Every run of the AI engines (CSR reports, figures, SPOC finders, offices, website check) — what ran, what it found, what it changed.',
    dos: ['Open a run to see what it added before running it again.'],
    donts: ['Don’t re-run a step that just ran — runs use your run slots.'],
  },
  {
    route: '/reports',
    title: 'Reports',
    purpose: 'Charts across clients and SPOCs; click a bar to open the rows behind it.',
    dos: ['Pick a template, then narrow with filters.'],
    donts: ['Don’t read a chart without checking its date range.'],
    tourId: 'reports',
  },
  {
    route: '/ai-canvas',
    title: 'AI Canvas',
    purpose: 'Ask for a chart or table in plain words; it builds it from the CRM.',
    dos: ['Ask one clear thing at a time: “SPOCs by sales status in Karnataka”.'],
    donts: ['Don’t use it for things a filter does — questions count against your AI limit.'],
  },
  {
    route: '/map',
    title: 'Office map',
    purpose: 'Every client office on a map — find who is near a city.',
    dos: ['Zoom into a region, click a point to open the client.'],
    donts: [],
  },
  {
    route: '/org',
    title: 'Org chart',
    purpose: 'Who reports to whom, and how many clients, SPOCs and tasks each person has.',
    dos: ['Use it to find the right owner before reassigning work.'],
    donts: [],
  },
  {
    route: '/support',
    title: 'Support tickets',
    purpose: 'Report a problem or ask for a feature — a replay of your screen goes with it.',
    dos: ['Say what you expected and what happened.'],
    donts: ['Don’t send passwords or personal data in a ticket.'],
  },
  {
    route: '/help',
    title: 'Help center',
    purpose: 'Answers to common questions and every page tour.',
    dos: ['Search the FAQs before raising a ticket.'],
    donts: [],
  },
  {
    route: '/admin',
    title: 'Admin',
    purpose:
      'Users, roles, pick-lists, integrations and AI settings — changes here affect everyone.',
    dos: ['Change one thing at a time and check it.'],
    donts: ['Don’t remove a role or pick-list value that is in use — deactivate it.'],
  },
];

const toRegex = (route: string) =>
  new RegExp(`^${route.replace(/\[[^\]]+\]/g, '(?!new$)[^/]+')}(/|$)`);

/** the guide for a path: the most specific route that matches */
export function guideFor(pathname: string): PageGuide | null {
  const hits = PAGE_GUIDES.filter(g => toRegex(g.route).test(pathname));
  return hits.sort((a, b) => b.route.length - a.route.length)[0] ?? null;
}

/** the onboarding path: one stop per main page, in order */
export const ONBOARDING: { route: string; label: string; tourId?: string }[] = [
  { route: '/dashboard', label: 'Your Today board', tourId: 'welcome' },
  { route: '/clients', label: 'Clients and the line-of-business views', tourId: 'clients' },
  { route: '/spocs', label: 'SPOCs and contact lists', tourId: 'spocs' },
  { route: '/reports', label: 'Reports', tourId: 'reports' },
  { route: '/help', label: 'Help center and support' },
];
