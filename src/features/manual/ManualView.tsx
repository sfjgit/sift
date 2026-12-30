// File: ManualView.tsx
// Path: src/features/manual/ManualView.tsx
//
// The user manual (/manual). Two tabs:
//   My guide   — built from the signed-in user: who they are, their daily / weekly routine, what
//                their role lets them do (live from their permissions) and the pages they can open.
//   Every page — the full manual: what each page is, when to use it, how to do the main jobs and
//                what every button does, with a lock on whatever the reader's role can't use.
// Deep links: /manual#clients-id opens "Every page" at the Client page.

'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  Check,
  CircleHelp,
  Hand,
  Lightbulb,
  LibraryBig,
  Lock,
  MousePointerClick,
  PlayCircle,
  Search,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  UserRound,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Segmented } from '@/components/ui/segmented';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { PageHeader } from '@/components/common/PageHeader';
import { TONE } from '@/components/shell/Sidebar';
import { MODULES, type ModuleKey, type PermissionKey } from '@/config/permissions';
import { useAuth } from '@/features/auth/AuthProvider';
import { usePermissions } from '@/features/auth/usePermissions';
import { launchTour } from '@/features/help/launchTour';
import { getTour } from '@/features/tour/tours';
import { MANUAL, type ManualControl, type ManualEntry } from '@/content/manual';
import { PLAYBOOKS, personaFor, type PlaybookStep } from '@/content/manual/playbooks';
import { aiActionsFor, capabilitiesFor, SCOPE_PLAIN } from './capabilities';
import { cn } from '@/lib/utils';

type Tab = 'mine' | 'all';
type Lockable = Pick<ManualControl, 'perm' | 'anyPerm' | 'superAdmin'>;

/** "Client SPOCs: Edit" for a permission key */
const permLabel = (key: PermissionKey) => {
  const [mod, action] = key.split('.') as [ModuleKey, string];
  const m = MODULES[mod] as { label: string; actions: Record<string, { label: string }> };
  return `${m?.label ?? mod}: ${m?.actions[action]?.label ?? action}`;
};

/** open the Disha panel (GuideDock listens) */
const askDisha = () => window.dispatchEvent(new CustomEvent('disha:open'));

export function ManualView() {
  const router = useRouter();
  const { user } = useAuth();
  const { can, canAny, scopeOf, isSuperAdmin } = usePermissions();
  const [tab, setTab] = useState<Tab>('mine');
  const [search, setSearch] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);

  const allowed = (x: Lockable) =>
    x.superAdmin ? isSuperAdmin : x.perm ? can(x.perm) : x.anyPerm ? canAny(x.anyPerm) : true;
  const needs = (x: Lockable) =>
    x.superAdmin
      ? 'Super admins only'
      : x.perm
        ? permLabel(x.perm)
        : x.anyPerm
          ? x.anyPerm.map(permLabel).join(' or ')
          : '';

  // deep link: /manual#slug → Every page, scrolled there
  useEffect(() => {
    const go = () => {
      const slug = decodeURIComponent(window.location.hash.slice(1));
      if (!slug) return;
      setTab('all');
      setTimeout(
        () => document.getElementById(`m-${slug}`)?.scrollIntoView({ block: 'start' }),
        60
      );
    };
    go();
    window.addEventListener('hashchange', go);
    return () => window.removeEventListener('hashchange', go);
  }, []);

  const openEntry = (slug: string) => {
    setSearch('');
    setTab('all');
    window.history.pushState(null, '', `#${slug}`);
    setTimeout(() => document.getElementById(`m-${slug}`)?.scrollIntoView({ block: 'start' }), 60);
  };

  const persona = personaFor({
    isSuperAdmin,
    can,
    scopeOf,
    caspaUserType: user?.caspaUserType,
  });
  const book = PLAYBOOKS[persona];
  const caps = useMemo(() => capabilitiesFor(can, scopeOf), [can, scopeOf]);
  const aiOn = isSuperAdmin || can('ai_assistant.command_use');
  const aiActions = aiActionsFor(can, isSuperAdmin);
  const myPages = MANUAL.filter(m => m.route !== '*' && !m.route.includes('[') && allowed(m));

  const q = search.trim().toLowerCase();
  const shown = MANUAL.filter(m => {
    if (onlyMine && !allowed(m)) return false;
    if (!q) return true;
    const hay = [
      m.title,
      m.what,
      m.when,
      ...m.howTo.flatMap(h => [h.task, ...h.steps]),
      ...m.controls.flatMap(c => [c.label, c.does]),
      ...(m.tips ?? []),
    ]
      .join(' ')
      .toLowerCase();
    return q.split(/\s+/).every(w => hay.includes(w));
  });

  const scope = scopeOf('spocs.read') ?? scopeOf('clients.read');

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 pb-16">
      <PageHeader
        title="User manual"
        description="What every page does, how to use it, and what your role lets you do."
        icon={
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-fuchsia-600 text-white shadow-sm">
            <BookOpen className="size-5" />
          </span>
        }
        tabs={
          <Segmented<Tab>
            value={tab}
            onChange={setTab}
            options={[
              { value: 'mine', label: 'My guide', icon: UserRound },
              { value: 'all', label: 'Every page', icon: LibraryBig },
            ]}
          />
        }
        actions={
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => {
                setSearch(e.target.value);
                if (e.target.value) setTab('all');
              }}
              placeholder="Search the manual… e.g. “country”"
              aria-label="Search the manual"
              className="pr-8 pl-9"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        }
      />

      {tab === 'mine' ? (
        <>
          {/* who you are */}
          <section className="overflow-hidden rounded-2xl border bg-card shadow-card">
            <div className="h-1.5 bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-amber-400" />
            <div className="flex flex-wrap items-start gap-5 p-5">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                <Hand className="size-7" />
              </span>
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-sm text-muted-foreground">
                  Hi {user?.firstName ?? 'there'} — your role is{' '}
                  <b className="text-foreground">{user?.role?.name ?? '—'}</b>
                  {isSuperAdmin && ' (super admin: you can do everything)'}
                </p>
                <h2 className="text-xl font-semibold">You work as {aOrAn(book.title)}</h2>
                <p className="max-w-3xl text-[15px]">{book.summary}</p>
                {scope && (
                  <p className="flex items-center gap-1.5 text-[14px] text-muted-foreground">
                    <ShieldCheck className="size-4 text-emerald-600" />
                    You see{' '}
                    {scope === 'ASSIGNED_CLIENTS'
                      ? 'every SPOC of the clients assigned to you (CSR line, validated e-mail)'
                      : scope === 'ALL'
                        ? 'every client and SPOC'
                        : scope === 'OWN'
                          ? 'the clients and SPOCs you own'
                          : `${SCOPE_PLAIN[scope]} clients and SPOCs`}
                    .
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    const t = getTour('welcome');
                    if (t) launchTour(t, router);
                  }}
                >
                  <PlayCircle /> 2-minute tour
                </Button>
                <Button variant="outline" onClick={askDisha}>
                  <Sparkles /> Ask Disha
                </Button>
              </div>
            </div>
          </section>

          {/* routine */}
          <div className="grid gap-4 md:grid-cols-2">
            <Routine icon={CalendarCheck} title="Every day" steps={book.daily} allowed={allowed} />
            <Routine
              icon={CalendarDays}
              title="Every week"
              steps={book.weekly}
              allowed={allowed}
              empty="Nothing weekly for your role."
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card icon={TriangleAlert} title="Avoid these" tone="text-amber-600">
              <ul className="space-y-1.5 text-[14px]">
                {book.avoid.map(a => (
                  <li key={a} className="flex gap-2">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-amber-500" />
                    {a}
                  </li>
                ))}
              </ul>
            </Card>
            <Card icon={CircleHelp} title="Need something you can’t do?" tone="text-sky-600">
              <p className="text-[14px]">
                Ask {book.askFor.charAt(0).toLowerCase() + book.askFor.slice(1)}
              </p>
              <p className="mt-2 text-[14px] text-muted-foreground">
                Stuck on a screen? Tap Disha (bottom corner) — she explains the page you are on.
              </p>
            </Card>
          </div>

          {/* what your role allows */}
          <section>
            <SectionTitle
              icon={ShieldCheck}
              title="What your role lets you do"
              sub="Read live from your access — this is exactly what the server allows."
            />
            {isSuperAdmin ? (
              <p className="rounded-xl border bg-card p-4 text-[14px]">
                You are a super admin: every action on every page, for every record.
              </p>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {caps
                    .filter(c => c.can.length)
                    .map(c => (
                      <div key={c.module} className="rounded-xl border bg-card p-3.5">
                        <p className="text-sm font-semibold">{c.label}</p>
                        <ul className="mt-2 space-y-1 text-[14px]">
                          {c.can.map(a => (
                            <li key={a.key} className="flex items-start gap-1.5">
                              <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                              <span>
                                {a.label}
                                {a.scope && (
                                  <span className="text-muted-foreground"> — {a.scope}</span>
                                )}
                                {a.reserved && (
                                  <span className="text-muted-foreground">
                                    {' '}
                                    (not switched on yet)
                                  </span>
                                )}
                              </span>
                            </li>
                          ))}
                        </ul>
                        {c.cannot.filter(a => !a.reserved).length > 0 && (
                          <p className="mt-2 flex items-start gap-1.5 text-[13px] text-muted-foreground">
                            <Lock className="mt-0.5 size-3.5 shrink-0" />
                            Can’t:{' '}
                            {c.cannot
                              .filter(a => !a.reserved)
                              .map(a => a.label)
                              .join(', ')}
                          </p>
                        )}
                      </div>
                    ))}
                </div>
                {caps.some(c => !c.can.length) && (
                  <p className="mt-3 flex items-start gap-1.5 text-[13px] text-muted-foreground">
                    <Lock className="mt-0.5 size-3.5 shrink-0" />
                    Not part of your role:{' '}
                    {caps
                      .filter(c => !c.can.length)
                      .map(c => c.label)
                      .join(' · ')}
                  </p>
                )}
              </>
            )}
          </section>

          {/* the assistant does it for you — only what the role allows */}
          <section>
            <SectionTitle
              icon={Sparkles}
              title="Ask the assistant to do it for you"
              sub="Type it in the AI box as an instruction. It shows you exactly what will change; nothing happens until you confirm, and Undo puts it back."
            />
            {!aiOn ? (
              <p className="rounded-xl border bg-card p-4 text-[14px] text-muted-foreground">
                The AI assistant isn’t switched on for your role. {book.askFor}
              </p>
            ) : aiActions.length === 0 ? (
              <p className="rounded-xl border bg-card p-4 text-[14px] text-muted-foreground">
                Your role can’t change records, so the assistant finds pages and answers questions
                for you.
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {aiActions.map(a => (
                  <div key={a.does} className="rounded-xl border bg-card p-3.5">
                    <p className="flex items-start gap-1.5 text-[14px] font-medium">
                      <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                      {a.does}
                    </p>
                    <p className="mt-1 pl-5.5 text-[13px] text-muted-foreground">Say {a.say}</p>
                  </div>
                ))}
              </div>
            )}
            {aiOn && (
              <p className="mt-2 text-[13px] text-muted-foreground">
                It never sends emails or WhatsApps, approves anything or runs the pipeline — do
                those on their pages. Deletes need a button press, not a typed “yes”. You can undo
                your own change for an hour.
              </p>
            )}
          </section>

          {/* your pages */}
          <section>
            <SectionTitle
              icon={MousePointerClick}
              title="Your pages"
              sub="Every page your role can open. Click one to read how it works."
            />
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {myPages.map(m => (
                <button
                  key={m.slug}
                  type="button"
                  onClick={() => openEntry(m.slug)}
                  className="group flex items-start gap-3 rounded-xl border bg-card p-3 text-left transition-colors hover:border-primary/40"
                >
                  <Badge entry={m} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold group-hover:text-primary">
                      {m.title}
                    </span>
                    <span className="line-clamp-2 text-[13px] text-muted-foreground">{m.what}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        </>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
          {/* contents */}
          <aside className="hidden lg:block">
            <div className="sticky top-4 max-h-[calc(100vh-7rem)] space-y-3 overflow-y-auto pr-1">
              <label className="flex items-center gap-2 text-[13px]">
                <Switch
                  checked={onlyMine}
                  onCheckedChange={setOnlyMine}
                  aria-label="Only my pages"
                />
                Only pages I can open
              </label>
              <nav className="space-y-0.5 text-[13px]">
                {shown.map(m => (
                  <a
                    key={m.slug}
                    href={`#${m.slug}`}
                    className={cn(
                      'flex items-center gap-2 rounded-md px-2 py-1 hover:bg-muted',
                      m.route.split('/').length > 2 && m.route !== '*' && 'pl-6',
                      !allowed(m) && 'text-muted-foreground'
                    )}
                  >
                    <m.icon className="size-3.5 shrink-0" />
                    <span className="truncate">{m.title}</span>
                    {!allowed(m) && <Lock className="ml-auto size-3 shrink-0" />}
                  </a>
                ))}
              </nav>
            </div>
          </aside>

          <div className="min-w-0 space-y-5">
            <label className="flex items-center gap-2 text-[13px] lg:hidden">
              <Switch checked={onlyMine} onCheckedChange={setOnlyMine} aria-label="Only my pages" />
              Only pages I can open
            </label>
            {shown.length === 0 && (
              <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
                Nothing in the manual matches “{search}”. Try another word, or ask Disha.
              </p>
            )}
            {shown.map(m => (
              <PageArticle
                key={m.slug}
                m={m}
                open={allowed(m)}
                needs={needs}
                allowed={allowed}
                onTour={() => {
                  const t = m.tourId ? getTour(m.tourId) : undefined;
                  if (t) launchTour(t, router);
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const aOrAn = (w: string) => (/^[aeiou]/i.test(w) ? `an ${w}` : `a ${w}`);

function Badge({ entry }: { entry: ManualEntry }) {
  return (
    <span
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-lg shadow-sm',
        TONE[entry.tone].badge
      )}
    >
      <entry.icon className="size-[18px]" />
    </span>
  );
}

function SectionTitle({
  icon: Icon,
  title,
  sub,
}: {
  icon: typeof BookOpen;
  title: string;
  sub?: string;
}) {
  return (
    <div className="mb-3 flex items-start gap-2.5">
      <span className="mt-0.5 grid size-7 place-items-center rounded-lg bg-primary/10 text-primary">
        <Icon className="size-4" />
      </span>
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        {sub && <p className="text-[13px] text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}

function Card({
  icon: Icon,
  title,
  tone,
  children,
}: {
  icon: typeof BookOpen;
  title: string;
  tone: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-card p-4">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <Icon className={cn('size-4', tone)} /> {title}
      </h3>
      {children}
    </section>
  );
}

function Routine({
  icon,
  title,
  steps,
  allowed,
  empty,
}: {
  icon: typeof BookOpen;
  title: string;
  steps: PlaybookStep[];
  allowed: (x: Lockable) => boolean;
  empty?: string;
}) {
  const mine = steps.filter(s => allowed(s));
  return (
    <Card icon={icon} title={title} tone="text-primary">
      {mine.length === 0 ? (
        <p className="text-[14px] text-muted-foreground">{empty}</p>
      ) : (
        <ol className="space-y-2">
          {mine.map((s, i) => (
            <li key={s.text} className="flex items-start gap-2.5 text-[14px]">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                {i + 1}
              </span>
              <span className="flex-1">{s.text}</span>
              {s.href && (
                <Link
                  href={s.href}
                  className="flex shrink-0 items-center gap-0.5 text-[13px] font-medium text-primary hover:underline"
                >
                  Open <ArrowRight className="size-3.5" />
                </Link>
              )}
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function PageArticle({
  m,
  open,
  needs,
  allowed,
  onTour,
}: {
  m: ManualEntry;
  open: boolean;
  needs: (x: Lockable) => string;
  allowed: (x: Lockable) => boolean;
  onTour: () => void;
}) {
  const canGo = open && m.route !== '*' && !m.route.includes('[');
  return (
    <article id={`m-${m.slug}`} className="scroll-mt-4 rounded-2xl border bg-card shadow-card">
      <header className="flex flex-wrap items-start gap-3 border-b p-4">
        <Badge entry={m} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold">{m.title}</h2>
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
              {m.group}
            </span>
            {!open && (
              <span className="flex items-center gap-1 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                <Lock className="size-3" /> Not in your role — {needs(m)}
              </span>
            )}
          </div>
          <p className="mt-1 text-[15px]">{m.what}</p>
          <p className="mt-1 text-[14px] text-muted-foreground">{m.when}</p>
        </div>
        <div className="flex gap-2">
          {m.tourId && open && (
            <Button size="sm" variant="outline" onClick={onTour}>
              <PlayCircle /> Show me
            </Button>
          )}
          {canGo && (
            <Button size="sm" asChild>
              <Link href={m.route}>
                Open <ArrowRight />
              </Link>
            </Button>
          )}
        </div>
      </header>

      <div className="space-y-4 p-4">
        {m.howTo.length > 0 && (
          <div>
            <h3 className="mb-1 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">
              How to
            </h3>
            <Accordion type="multiple" className="rounded-lg border">
              {m.howTo.map(h => (
                <AccordionItem key={h.task} value={h.task} className="px-3">
                  <AccordionTrigger className="py-2.5 text-[14px]">
                    <span className="flex items-center gap-2">
                      {h.task}
                      {!allowed(h) && <Lock className="size-3.5 text-muted-foreground" />}
                    </span>
                  </AccordionTrigger>
                  <AccordionContent>
                    {!allowed(h) && (
                      <p className="mb-2 text-[13px] text-amber-700 dark:text-amber-400">
                        Your role can’t do this ({needs(h)}).
                      </p>
                    )}
                    <ol className="list-decimal space-y-1 pl-5 text-[14px]">
                      {h.steps.map(s => (
                        <li key={s}>{s}</li>
                      ))}
                    </ol>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        )}

        {m.controls.length > 0 && (
          <div>
            <h3 className="mb-1 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">
              Every button on this page
            </h3>
            <ul className="divide-y rounded-lg border">
              {m.controls.map(c => {
                const ok = allowed(c);
                return (
                  <li
                    key={c.label}
                    className={cn(
                      'grid gap-1 px-3 py-2 text-[14px] sm:grid-cols-[200px_minmax(0,1fr)_auto] sm:items-start sm:gap-3',
                      !ok && 'text-muted-foreground'
                    )}
                  >
                    <span className="font-medium text-foreground">{c.label}</span>
                    <span>{c.does}</span>
                    <span className="text-[12px]">
                      {ok ? (
                        (c.perm || c.anyPerm || c.superAdmin) && (
                          <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                            <Check className="size-3.5" /> You can
                          </span>
                        )
                      ) : (
                        <span
                          className="flex items-center gap-1 text-amber-700 dark:text-amber-400"
                          title={needs(c)}
                        >
                          <Lock className="size-3.5" /> Needs {needs(c)}
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {m.tips && m.tips.length > 0 && (
          <ul className="space-y-1.5 rounded-lg bg-amber-500/5 p-3 text-[14px]">
            {m.tips.map(t => (
              <li key={t} className="flex gap-2">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-500" />
                {t}
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
