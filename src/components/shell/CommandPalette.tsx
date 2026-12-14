// File: CommandPalette.tsx
// Path: src/components/shell/CommandPalette.tsx
//
// ⌘K / Ctrl+K: ONE box. It searches clients, SPOCs and people (scoped by the
// backend), navigates, runs quick actions — and anything it cannot answer
// literally it hands to the assistant, so there is no second box to find and no
// mode to choose first.
//
// The handoff is deliberately a handoff and not a copy: the assistant already
// knows how to answer a how-to, propose an action for you to confirm, and ask
// "which Ajay?". Re-implementing any of that here would mean two things to keep
// in step. The palette only decides WHEN to ask it.
//
// Still opens pre-filled when the assistant decides a request was really a
// search (ui.commandSeed).

'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useDebounce } from 'use-debounce';
import { useTheme } from 'next-themes';
import { Building2, ContactRound, CornerDownLeft, Keyboard, LogOut, Moon, Plus, Sparkles, Sun, User } from 'lucide-react';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command';
import { Command } from '@/components/ui/command';
import { ClientStatusBadge } from '@/components/common/badges';
import { Spinner } from '@/components/common/states';
import { searchApi } from '@/lib/api/endpoints';
import { useAuth } from '@/features/auth/AuthProvider';
import { usePermissions } from '@/features/auth/usePermissions';
import { useTourStore } from '@/features/tour/tourStore';
import { getTourForPath } from '@/features/tour/tours';
import { fullName } from '@/lib/format';
import { useUi } from '@/stores/ui';
import { openAiDock } from '@/features/ai/speech';
import { useAiMe } from '@/features/ai/useAi';
import { useVisibleNav } from './Sidebar';
import type { ClientStatus } from '@/types/crm';

/** the row that hands the typed words to the assistant */
function AskRow({ text, onAsk }: { text: string; onAsk: () => void }) {
  return (
    <CommandGroup heading="Assistant">
      <CommandItem value={`ask-${text}`} onSelect={onAsk}>
        <Sparkles className="text-primary" />
        <span className="truncate">
          Ask: <span className="text-muted-foreground">{text}</span>
        </span>
        <CommandShortcut>
          <CornerDownLeft className="size-3" />
        </CommandShortcut>
      </CommandItem>
    </CommandGroup>
  );
}

export function CommandPalette() {
  const router = useRouter();
  const pathname = usePathname();
  const { logout } = useAuth();
  const { can } = usePermissions();
  const { resolvedTheme, setTheme } = useTheme();
  const { commandOpen: open, setCommandOpen: setOpen, openClientDialog, openSpocDialog, setShortcutsOpen } = useUi();
  const commandSeed = useUi(s => s.commandSeed);
  const [seedApplied, setSeedApplied] = useState('');
  const { sections, footer } = useVisibleNav();
  const { data: aiMe } = useAiMe();
  const [q, setQ] = useState('');
  const [debounced] = useDebounce(q.trim(), 200);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!useUi.getState().commandOpen);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  // the AI command bar handed over a search: start with it, then forget it
  // (adjusting state during render — no effect needed)
  if (open && commandSeed && commandSeed !== seedApplied) {
    setSeedApplied(commandSeed);
    setQ(commandSeed);
  }
  // closing forgets the seed so the next ⌘K starts empty
  if (!open && seedApplied) setSeedApplied('');
  useEffect(() => {
    if (!open && useUi.getState().commandSeed) useUi.getState().setCommandSeed('');
  }, [open]);

  const { data, isFetching } = useQuery({
    queryKey: ['search', debounced],
    queryFn: () => searchApi.query(debounced, 6),
    enabled: open && debounced.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });

  const go = (href: string) => {
    setOpen(false);
    setQ('');
    router.push(href);
  };
  const run = (fn: () => void) => {
    setOpen(false);
    setQ('');
    fn();
  };
  /** hand the typed words to the assistant — it decides guide / act / filter */
  const ask = (text: string) => run(() => openAiDock(text));

  const tour = getTourForPath(pathname);
  const found = !!data && (data.clients.length || data.spocs.length || data.users.length);
  const hasResults = !!data && debounced.length >= 2;

  // Offer the assistant when the words read like a sentence rather than a name — a
  // question, an instruction, or simply more words than anyone types to find a record.
  // Also offer it whenever a real search came back empty, since that is exactly when a
  // person gives up on a search box.
  const canAsk = !!aiMe?.active.command && q.trim().length >= 3;
  const sentence = /^(how|what|where|who|why|when|can|could|should|show|tell|teach|guide|open|find|list|assign|give|move|mark|set|make|change|remind|book|create|add)\b/i;
  const askFirst = canAsk && (sentence.test(q.trim()) || q.trim().split(/\s+/).length >= 4);
  const askLast = canAsk && !askFirst && debounced.length >= 2 && !!data && !found;


  return (
    <CommandDialog
      open={open}
      onOpenChange={o => {
        setOpen(o);
        if (!o) setQ('');
      }}
      title="Search"
      description="Search clients, SPOCs, people and pages"
      className="sm:max-w-xl"
    >
      <Command shouldFilter={!hasResults}>
        <CommandInput
          placeholder={canAsk ? 'Search, or ask me anything…' : 'Search clients, SPOCs, people, pages…'}
          value={q}
          onValueChange={setQ}
        />
        <CommandList className="max-h-[60vh]">
          <CommandEmpty>
            {isFetching ? (
              <span className="inline-flex items-center gap-2">
                <Spinner /> Searching…
              </span>
            ) : debounced.length >= 2 ? (
              canAsk ? (
                <button type="button" className="hover:underline" onClick={() => ask(q.trim())}>
                  Nothing matched “{q.trim()}” — ask the assistant instead
                </button>
              ) : (
                'No results'
              )
            ) : (
              'Type at least 2 characters'
            )}
          </CommandEmpty>

          {askFirst && <AskRow text={q.trim()} onAsk={() => ask(q.trim())} />}

          {hasResults && data.clients.length > 0 && (
            <CommandGroup heading="Clients">
              {data.clients.map(c => (
                <CommandItem key={c.id} value={`client-${c.id}`} onSelect={() => go(`/clients/${c.id}`)}>
                  <Building2 className="text-muted-foreground" />
                  <span className="truncate">{c.name}</span>
                  {c.city && <span className="truncate text-xs text-muted-foreground">{c.city}</span>}
                  <span className="ml-auto">
                    <ClientStatusBadge status={c.status as ClientStatus} />
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {hasResults && data.spocs.length > 0 && (
            <CommandGroup heading="SPOCs">
              {data.spocs.map(s => (
                <CommandItem key={s.id} value={`spoc-${s.id}`} onSelect={() => go(`/spocs/${s.id}`)}>
                  <ContactRound className="text-muted-foreground" />
                  <span className="truncate">{fullName(s)}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {[s.designation, s.client.name].filter(Boolean).join(' · ')}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {hasResults && data.users.length > 0 && (
            <CommandGroup heading="People">
              {data.users.map(u => (
                <CommandItem key={u.id} value={`user-${u.id}`} onSelect={() => go(`/admin/users/${u.id}`)}>
                  <User className="text-muted-foreground" />
                  <span className="truncate">{fullName(u)}</span>
                  <span className="truncate text-xs text-muted-foreground">{u.designation?.name ?? u.email}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {askLast && <AskRow text={q.trim()} onAsk={() => ask(q.trim())} />}

          {!hasResults && (
            <>
              {askFirst && <CommandSeparator />}
              <CommandGroup heading="Quick actions">
                {can('clients.create') && (
                  <CommandItem onSelect={() => run(() => openClientDialog(true))}>
                    <Plus /> New client
                  </CommandItem>
                )}
                {can('spocs.create') && (
                  <CommandItem onSelect={() => run(() => openSpocDialog({}))}>
                    <Plus /> New SPOC
                  </CommandItem>
                )}
                {tour && (
                  <CommandItem onSelect={() => run(() => useTourStore.getState().start(tour.id))}>
                    <Sparkles /> Take the tour of this page
                  </CommandItem>
                )}
                <CommandItem onSelect={() => run(() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark'))}>
                  {resolvedTheme === 'dark' ? <Sun /> : <Moon />} Switch to {resolvedTheme === 'dark' ? 'light' : 'dark'} mode
                </CommandItem>
                <CommandItem onSelect={() => run(() => setShortcutsOpen(true))}>
                  <Keyboard /> Keyboard shortcuts
                  <CommandShortcut>?</CommandShortcut>
                </CommandItem>
              </CommandGroup>
              <CommandSeparator />
              <CommandGroup heading="Go to">
                {[...sections.flatMap(s => s.items), ...footer].map(item => (
                  <CommandItem
                    key={item.href}
                    value={`${item.label} ${item.keywords?.join(' ') ?? ''}`}
                    onSelect={() => go(item.href)}
                  >
                    <item.icon className="text-muted-foreground" /> {item.label}
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandSeparator />
              <CommandGroup>
                <CommandItem onSelect={() => run(() => void logout())}>
                  <LogOut /> Sign out
                </CommandItem>
              </CommandGroup>
            </>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
