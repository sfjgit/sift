// File: navigation.ts
// Path: src/config/navigation.ts
//
// Sidebar + command palette share this list (grouped 25 Nov 2026: Dashboard on its own, every
// group folds — the one holding the open page opens itself). `perm` hides an item the user
// can't open; `anyPerm` shows it when any one of the keys is granted.

import {
  Activity,
  CheckCheck,
  Ticket,
  ArchiveRestore,
  ArrowRightLeft,
  BookOpenCheck,
  BookOpen,
  ClipboardCheck,
  Gauge,
  Globe2,
  BadgeCheck,
  Boxes,
  Database,
  BarChart3,
  Cable,
  Bell,
  Building2,
  CalendarClock,
  ContactRound,
  GitBranch,
  Handshake,
  History,
  LayoutDashboard,
  LifeBuoy,
  ListTree,
  Mail,
  Megaphone,
  Network,
  Presentation,
  Settings,
  ShieldAlert,
  Sparkles,
  Star,
  Target,
  WandSparkles,
  ReceiptIndianRupee,
  ShieldCheck,
  Users,
  Workflow,
  Settings2,
  type LucideIcon,
  PhoneCall,
  Crosshair,
  MessagesSquare,
  MessageCircle,
  Compass,
} from 'lucide-react';
import type { PermissionKey } from './permissions';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  perm?: PermissionKey;
  anyPerm?: PermissionKey[];
  superAdmin?: boolean;
  /** data-tour key so tours can point at sidebar entries */
  tour?: string;
  keywords?: string[];
}

export interface NavSection {
  label: string;
  items: NavItem[];
  /** folds in the sidebar (closed at first, remembered; opens itself on its own pages) */
  collapsible?: boolean;
  /** a single link without a group heading (Dashboard) */
  standalone?: boolean;
  /** the group's badge in the sidebar */
  icon?: LucideIcon;
  tone?: 'indigo' | 'blue' | 'amber' | 'violet' | 'emerald' | 'cyan' | 'rose' | 'slate';
}

export const NAV_SECTIONS: NavSection[] = [
  {
    label: 'Home',
    standalone: true,
    tone: 'indigo',
    items: [
      {
        // the deck you open in front of a lead / the CEO — reads the same data as /docs
        label: 'Presentation',
        href: '/presentation',
        icon: Presentation,
        perm: 'clients.read',
        keywords: ['present', 'demo', 'showcase', 'deck', 'slides', 'ceo', 'review', 'progress'],
      },
      {
        // the workspace IS the dashboard (23 Dec 2026): the old SPOC Dashboard page is gone, its
        // figures are on this screen and its Category Report is the next entry
        label: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        tour: 'nav-dashboard',
        keywords: [
          'home',
          'workspace',
          'my workspace',
          'spoc dashboard',
          'missing data',
          'caspa',
          'ceo',
          'today',
          'my work',
          'tasks',
        ],
      },
      {
        label: 'Category Report',
        href: '/category-report',
        icon: Gauge,
        perm: 'clients.read',
        keywords: ['category report', 'coverage report', 'matrix', 'by category', 'caspa'],
      },
      {
        label: 'Programs',
        href: '/programs',
        icon: Target,
        perm: 'clients.read',
        keywords: ['programs', 'programmes', 'skilling', 'placement', 'coverage list', 'caspa'],
      },
      {
        label: 'Assigned Report',
        href: '/assigned-report',
        icon: Compass,
        perm: 'clients.assign',
        keywords: [
          'assigned report',
          'sales person',
          'developer',
          'who works which client',
          'caspa',
        ],
      },
      {
        label: 'Call priority',
        href: '/call-priority',
        icon: PhoneCall,
        perm: 'spocs.read',
        keywords: ['calls', 'call list', 'call today', 'yesterday campaign', 'follow up'],
      },
      {
        label: 'Leads',
        href: '/leads',
        icon: Crosshair,
        perm: 'spocs.read',
        keywords: ['pre mql', 'mql', 'sql', 'replies', 'funnel', 'leads'],
      },
      {
        label: 'SPOC sales review',
        href: '/sales-review',
        icon: BarChart3,
        perm: 'spocs.read',
        keywords: [
          'sales report',
          'sales status',
          'sales person',
          'pivot',
          'meetings',
          'proposals',
          'taas',
        ],
      },
      {
        label: 'SPOC activity',
        href: '/spoc-activity',
        icon: Activity,
        perm: 'spocs.read',
        keywords: [
          'activity',
          'calls',
          'call status',
          'comments',
          'tasks',
          'call back',
          'change history',
        ],
      },
      {
        label: 'Replies',
        href: '/replies',
        icon: MessagesSquare,
        perm: 'spocs.read',
        keywords: ['inbox', 'whatsapp replies', 'email replies', 'answer', 'reply'],
      },
      {
        label: 'My WhatsApp',
        href: '/whatsapp',
        icon: MessageCircle,
        perm: 'spocs.read',
        keywords: ['whatsapp', 'my scheduled', 'queued', 'sent whatsapp', 'wa'],
      },
    ],
  },
  {
    label: 'Accounts',
    collapsible: true,
    icon: Building2,
    tone: 'blue',
    items: [
      {
        label: 'Clients',
        href: '/clients',
        icon: Building2,
        perm: 'clients.read',
        tour: 'nav-clients',
        keywords: ['companies', 'accounts'],
      },
      {
        label: 'SPOCs',
        href: '/spocs',
        icon: ContactRound,
        perm: 'spocs.read',
        tour: 'nav-spocs',
        keywords: ['contacts', 'people', 'leads'],
      },
      {
        // who works which client / owns which SPOC (a state). Handovers (an event, because
        // somebody left) stay under Admin — they are deliberately different screens.
        label: 'Assignments',
        href: '/assignments',
        icon: ArrowRightLeft,
        perm: 'clients.read',
        keywords: ['assign', 'reassign', 'owner', 'assign sales', 'unassigned', 'transfer'],
      },
      {
        label: 'Key accounts',
        href: '/key-accounts',
        icon: Star,
        perm: 'clients.read',
        keywords: ['key', 'accounts', 'starred', 'important', 'revenue', 'owners'],
      },
      {
        label: 'Office map',
        href: '/map',
        icon: Globe2,
        perm: 'clients.read',
        keywords: ['3d', 'map', 'offices', 'branches', 'locations', 'india'],
      },
    ],
  },
  {
    label: 'Sales flow',
    collapsible: true,
    icon: Workflow,
    tone: 'amber',
    items: [
      {
        label: 'Meetings',
        href: '/meetings',
        icon: CalendarClock,
        perm: 'clients.read',
        keywords: ['calendar', 'schedule', 'diary', 'minutes', 'mom', 'visits', 'agenda'],
      },
      {
        label: 'Approvals',
        href: '/approvals',
        icon: BadgeCheck,
        perm: 'spocs.read',
        keywords: ['approve', 'review', 'pending', 'outreach'],
      },
      {
        label: 'SPOC releases',
        href: '/spoc-releases',
        icon: Handshake,
        perm: 'spocs.read',
        keywords: ['release', 'takeover', 'give up', 'request', 'reassign', 'ownership'],
      },
      {
        label: 'Outreach',
        href: '/outreach',
        icon: Mail,
        perm: 'outreach.read',
        keywords: ['emails', 'mails', 'sent', 'replies', 'follow-ups'],
      },
      {
        label: 'Campaigns',
        href: '/campaigns',
        icon: Megaphone,
        perm: 'outreach.read',
        keywords: ['campaign', 'mql', 'sql', 'whatsapp', 'fresh', 'follow up', 'blast', 'send'],
      },
      {
        label: 'Campaign approvals',
        href: '/campaign-approvals',
        icon: CheckCheck,
        perm: 'spocs.read',
        keywords: [
          'approve',
          'approval',
          'reject',
          'restore',
          'level',
          'waiting for me',
          'campaign approval',
        ],
      },
      {
        label: 'Weekly review',
        href: '/weekly-review',
        icon: ClipboardCheck,
        perm: 'clients.read',
        keywords: [
          'weekly',
          'plan',
          'review',
          'meeting review',
          'targets',
          'proposals',
          'discipline',
        ],
      },
      {
        label: 'Delivery tracking',
        href: '/delivery-tracking',
        icon: Target,
        perm: 'clients.read',
        keywords: [
          'delivery',
          'recruitment',
          'tracking',
          'planned',
          'achieved',
          'sourcing',
          'closures',
          'nda',
          'candidates',
        ],
      },
      {
        label: 'Pipeline runs',
        href: '/pipeline-runs',
        icon: GitBranch,
        perm: 'step_runs.read',
        keywords: ['steps', 'jobs', 'enrichment'],
      },
    ],
  },
  {
    label: 'Insights',
    collapsible: true,
    icon: BarChart3,
    tone: 'violet',
    items: [
      {
        label: 'Reports',
        href: '/reports',
        icon: BarChart3,
        perm: 'reports.read',
        anyPerm: ['clients.read', 'spocs.read'],
        tour: 'nav-reports',
        keywords: ['analytics', 'insights', 'charts'],
      },
      {
        label: 'AI Canvas',
        href: '/ai-canvas',
        icon: Sparkles,
        perm: 'ai_assistant.canvas_use',
        keywords: ['ai', 'report builder', 'charts', 'ask'],
      },
      {
        label: 'Org chart',
        href: '/org',
        icon: Network,
        keywords: [
          'org chart',
          'team',
          'hierarchy',
          'reporting',
          'who reports to',
          'people',
          'structure',
        ],
      },
    ],
  },
  {
    label: 'People & access',
    collapsible: true,
    icon: ShieldCheck,
    tone: 'emerald',
    items: [
      {
        label: 'Users',
        href: '/admin/users',
        icon: Users,
        perm: 'users.read',
        keywords: ['team', 'people', 'employees'],
      },
      {
        label: 'Roles & access',
        href: '/admin/roles',
        icon: ShieldCheck,
        perm: 'roles.read',
        keywords: ['permissions'],
      },
      {
        label: 'Org structure',
        href: '/admin/org',
        icon: Boxes,
        perm: 'org.manage',
        keywords: ['business units', 'service lines', 'departments', 'designations'],
      },
      {
        label: 'Handovers',
        href: '/admin/handovers',
        icon: ArrowRightLeft,
        perm: 'clients.assign',
        keywords: ['reassign', 'left', 'leaver', 'handover', 'transfer', 'move work', 'offboard'],
      },
      {
        label: 'Login history',
        href: '/admin/auth-logs',
        icon: History,
        perm: 'audit.view_login_history',
        keywords: ['audit', 'auth logs'],
      },
    ],
  },
  {
    label: 'Setup',
    collapsible: true,
    icon: Settings2,
    tone: 'cyan',
    items: [
      {
        label: 'Pick-lists',
        href: '/admin/lookups',
        icon: ListTree,
        perm: 'lookups.manage',
        keywords: ['lookups', 'industry', 'sales status'],
      },
      {
        label: 'Integrations',
        href: '/admin/integrations',
        icon: Cable,
        perm: 'integrations.manage',
        keywords: ['pipeline', 'engine', 'api keys', 'health'],
      },
      {
        label: 'Run slots',
        href: '/admin/run-slots',
        icon: Gauge,
        perm: 'run_slots.manage',
        keywords: ['limits', 'quota', 'per day', 'per week', 'per month'],
      },
      {
        label: 'AI assistant',
        href: '/admin/ai',
        icon: WandSparkles,
        perm: 'ai_assistant.settings_manage',
        keywords: ['ai', 'quotas', 'budget', 'pricing', 'templates', 'command mode', 'canvas'],
      },
      {
        label: 'AI usage & cost',
        href: '/admin/ai-usage',
        icon: ReceiptIndianRupee,
        perm: 'ai_assistant.usage_view',
        keywords: ['ai', 'cost', 'spend', 'tokens', 'usage'],
      },
    ],
  },
  {
    label: 'Data & health',
    collapsible: true,
    icon: Database,
    tone: 'rose',
    items: [
      {
        label: 'Data map',
        href: '/admin/data-map',
        icon: Database,
        superAdmin: true,
        keywords: [
          'schema',
          'database',
          'tables',
          'structure',
          'data model',
          'architecture',
          'links',
        ],
      },
      {
        label: 'Recycle bin',
        href: '/admin/recycle-bin',
        icon: ArchiveRestore,
        perm: 'recycle_bin.read',
        keywords: ['recycle', 'bin', 'trash', 'deleted', 'restore', 'undo', 'history', 'changes'],
      },
      {
        label: 'System alerts',
        href: '/admin/alerts',
        icon: ShieldAlert,
        perm: 'system_alerts.read',
        keywords: ['errors', 'health', 'failures', 'monitoring'],
      },
    ],
  },
  {
    label: 'Help',
    collapsible: true,
    icon: LifeBuoy,
    tone: 'slate',
    items: [
      {
        label: 'User manual',
        href: '/manual',
        icon: BookOpen,
        keywords: [
          'manual',
          'guide',
          'how to',
          'documentation',
          'what can i do',
          'my role',
          'tutorial',
          'learn',
        ],
      },
      {
        label: 'Support tickets',
        href: '/support',
        icon: Ticket,
        keywords: ['bug', 'report', 'problem', 'issue', 'feature', 'idea', 'ticket', 'support'],
      },
      {
        label: "What's built",
        href: '/docs',
        icon: BookOpenCheck,
        keywords: ['docs', 'documentation', 'features', 'status', 'caspa', 'changelog', 'pending'],
      },
    ],
  },
];

export const FOOTER_NAV: NavItem[] = [
  { label: 'Notifications', href: '/notifications', icon: Bell },
  {
    label: 'Help center',
    href: '/help',
    icon: LifeBuoy,
    tour: 'nav-help',
    keywords: ['faq', 'tour', 'support'],
  },
  {
    label: 'Settings',
    href: '/settings',
    icon: Settings,
    keywords: ['profile', 'password', 'theme'],
  },
];
