// File: LogBar.tsx
// Path: src/features/work/LogBar.tsx
//
// The one "Log / add" bar of a client or SPOC page: Call · Email · WhatsApp · Comment · Meeting · Task.
// It pins to the top of the page while you scroll and it is the only switcher — the composer under
// "Activity & tasks" has no tabs of its own, so there is one place to log each thing.
// Every button says (on hover / the ? icon) what it saves and where it counts.

'use client';

import {
  CalendarClock,
  CircleHelp,
  ListTodo,
  Mail,
  MessageCircle,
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
}[] = [
  {
    key: 'call',
    label: 'Call',
    icon: Phone,
    help: 'Log a call. On a SPOC (or About = a SPOC): its outcome (No answer, Interested, Meeting fixed…), sales status, remarks and a follow-up call task — counts on SPOC Activity and Call priority. On a client with About = the whole client: a call note on the client.',
  },
  {
    key: 'email',
    label: 'Email',
    icon: Mail,
    help: 'Log an email you sent this person yourself. Counts under Emails on SPOC Activity. (Campaign mails are tracked under Campaigns.)',
  },
  {
    key: 'whatsapp',
    label: 'WhatsApp',
    icon: MessageCircle,
    help: 'Log a WhatsApp message you sent. Shows in History below. To send from sift, use My WhatsApp.',
  },
  {
    key: 'comment',
    label: 'Comment',
    icon: MessageSquareText,
    help: 'A note — what was said, what happens next. Date and time are saved for you. Counts under Comments on SPOC Activity.',
  },
  {
    key: 'meeting',
    label: 'Meeting',
    icon: CalendarClock,
    help: 'Book a meeting: when, online or in person, where, who joins. It appears under Meetings & revenue and on the Meetings page, and counts under Meetings on SPOC Activity.',
  },
  {
    key: 'task',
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
                  mode === a.key
                    ? 'bg-primary/10 text-primary'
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
      <HelpTip text="Log what you did with this client or person. Pick one — the form opens under Activity & tasks, and everything saved shows in its History and on SPOC Activity." />
    </div>
  );
}
