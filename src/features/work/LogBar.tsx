// File: LogBar.tsx
// Path: src/features/work/LogBar.tsx
//
// The one "Log / add" bar of a client or SPOC page: Call · Email · Comment · Meeting · Task.
// It pins to the top of the page while you scroll and it is the only switcher — the composer under
// "Activity & tasks" has no tabs of its own, so there is one place to log each thing.
// Every button says (on hover / the ? icon) what it saves and where it counts.

'use client';

import {
  CalendarClock,
  CircleHelp,
  ListTodo,
  Mail,
  MessageSquareText,
  Phone,
  type LucideIcon,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import type { ComposeMode } from './WorkPanel';

export const LOG_ACTIONS: {
  key: ComposeMode;
  label: string;
  icon: LucideIcon;
  /** what it saves and where it shows — the ? text */
  help: string;
  /** its colour when picked */
  active: string;
}[] = [
  {
    key: 'call',
    active: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400',
    label: 'Call',
    icon: Phone,
    help: 'Log a call with a SPOC (CASPA call status form): outcome (No answer, Interested, Meeting fixed…), sales status, remarks, follow-up → a call task. On a SPOC page it opens the Calls section. Counts on SPOC Activity and Call priority.',
  },
  {
    key: 'email',
    active: 'bg-sky-500/12 text-sky-700 dark:text-sky-400',
    label: 'Email',
    icon: Mail,
    help: 'Log an email you sent this person yourself. Counts under Emails on SPOC Activity. (Campaign mails are tracked under Campaigns.)',
  },
  {
    key: 'comment',
    active: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-400',
    label: 'Comment',
    icon: MessageSquareText,
    help: 'A note — what was said, what happens next. Date and time are saved for you. Counts under Comments on SPOC Activity.',
  },
  {
    key: 'meeting',
    active: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
    label: 'Meeting',
    icon: CalendarClock,
    help: 'Opens the Meetings section with the booking form: when, online or in person, where, who joins. Counts under Meetings on SPOC Activity and on the Meetings page.',
  },
  {
    key: 'task',
    active: 'bg-teal-500/12 text-teal-700 dark:text-teal-400',
    label: 'Task',
    icon: ListTodo,
    help: 'A to-do with a due date, for you or a teammate. It shows under Open tasks below until closed. Counts under Tasks on SPOC Activity.',
  },
];

export const logHelp = (m: ComposeMode) => LOG_ACTIONS.find(a => a.key === m)?.help ?? '';

/** a small ? that explains something on hover / tap */
export function HelpTip({ text, className }: { text: string; className?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label="What is this?"
          className={cn(
            'inline-flex size-5 items-center justify-center rounded-full text-muted-foreground hover:text-foreground',
            className
          )}
        >
          <CircleHelp className="size-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-xs text-[12px] leading-snug">
        {text}
      </TooltipContent>
    </Tooltip>
  );
}

export function LogBar({
  mode,
  onPick,
}: {
  /** the composer's current mode — highlighted */
  mode?: ComposeMode;
  onPick: (m: ComposeMode) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <div className="flex overflow-hidden rounded-lg border bg-card">
        {LOG_ACTIONS.map(a => (
          <Tooltip key={a.key}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onPick(a.key)}
                className={cn(
                  'inline-flex items-center gap-1.5 border-r px-2.5 py-1.5 text-[13px] font-medium last:border-r-0',
                  'transition-[transform,background-color,color] duration-150 active:scale-95',
                  mode === a.key
                    ? a.active
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                <a.icon className="size-3.5" /> {a.label}
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-xs text-[12px] leading-snug">
              {a.help}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
      <HelpTip text="Log what you did with this client or person. Each button takes you to the one place that thing is entered: Meeting → Meetings, Call → Calls (on a client page: pick the SPOC in Activity & tasks), Comment / Email / Task → Activity & tasks. Everything saved shows in History and on SPOC Activity." />
    </div>
  );
}
