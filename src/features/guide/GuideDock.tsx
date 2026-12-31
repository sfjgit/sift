// File: GuideDock.tsx
// Path: src/features/guide/GuideDock.tsx
//
// Disha, the in-app guide (25 Nov 2026) — a character in the bottom-left corner on every page.
//   • This page — what it is for, do / don't, 🔊 Tell me (spoken), ✨ Show me (the page tour; Disha reads
//     each step aloud).                                                                    — free
//   • Onboard me — the path through the main pages, ticked as each tour is finished.         — free
//   • My work — a spoken summary of my overdue / today / this-week work.                    — free
//   • Ask — how-to / KT questions answered by the AI (day / week / month limits; falls back to the
//     help-center search when the limit or the monthly budget is used up).                  — AI
// Voice = the browser's own speech (free). Sound on / off is remembered.

'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Briefcase,
  CheckCircle2,
  Circle,
  GraduationCap,
  Loader2,
  MessageCircleQuestion,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/AuthProvider';
import { canSpeak, speak, stopSpeaking } from '@/features/ai/speech';
import { launchTour } from '@/features/help/launchTour';
import { getTour } from '@/features/tour/tours';
import { TOUR_END_EVENT, TOUR_STEP_EVENT } from '@/features/tour/tour.constants';
import { useMyWork } from '@/features/dashboard/TodayBoard';
import { guideApi, type GuideAnswer } from '@/lib/api/endpoints';
import type { ApiError } from '@/lib/api/client';
import { useQuietStart } from '@/hooks/useQuietStart';
import { useIsPhone } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/utils';
import { DishaCharacter, type DishaMood } from './DishaCharacter';
import { manualFor } from '@/content/manual';
import { ONBOARDING, guideFor } from './pageGuides';

type Tab = 'page' | 'onboard' | 'work' | 'ask';
const TABS: { key: Tab; label: string; icon: typeof BookOpen }[] = [
  { key: 'page', label: 'This page', icon: BookOpen },
  { key: 'onboard', label: 'Onboard me', icon: GraduationCap },
  { key: 'work', label: 'My work', icon: Briefcase },
  { key: 'ask', label: 'Ask', icon: MessageCircleQuestion },
];

const store = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* private mode — just not remembered */
    }
  },
};
const SOUND_KEY = 'crm:disha:sound';
const POS_KEY = 'crm:disha:pos';
const HIDDEN_KEY = 'crm:disha:hidden';
const doneKey = (uid?: string) => `crm:disha:onboarded:${uid ?? 'me'}`;
const greetKey = (uid?: string) => `crm:disha:greeted:${uid ?? 'me'}`;
const PERIOD_WORD = { DAY: 'today', WEEK: 'this week', MONTH: 'this month' } as const;

export function GuideDock() {
  const { user } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const phone = useIsPhone();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('page');
  const [mood, setMood] = useState<DishaMood>('idle');
  const [sound, setSound] = useState(() => store.get(SOUND_KEY) !== '0');
  const [bubble, setBubble] = useState<string | null>(null);
  const narrate = useRef(false);

  // ── where Disha stands: dragged anywhere (remembered), or tucked away into a tab at the edge ──
  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      return JSON.parse(store.get(POS_KEY) ?? 'null') as { x: number; y: number } | null;
    } catch {
      return null;
    }
  });
  const [hidden, setHidden] = useState(() => store.get(HIDDEN_KEY) === '1');
  const drag = useRef<{ dx: number; dy: number; sx: number; sy: number; moved: boolean } | null>(
    null
  );
  const clamp = (x: number, y: number) => ({
    x: Math.min(Math.max(4, x), window.innerWidth - 70),
    y: Math.min(Math.max(4, y), window.innerHeight - 70),
  });
  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    drag.current = {
      dx: e.clientX - r.left,
      dy: e.clientY - r.top,
      sx: e.clientX,
      sy: e.clientY,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    // a click that wobbles a little is still a click
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return;
    d.moved = true;
    setPos(clamp(e.clientX - d.dx, e.clientY - d.dy));
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved) {
      if (pos) store.set(POS_KEY, JSON.stringify(pos));
      return;
    }
    setBubble(null);
    setOpen(o => !o);
  };
  const hide = (h: boolean) => {
    setHidden(h);
    store.set(HIDDEN_KEY, h ? '1' : '0');
    if (h) {
      setOpen(false);
      stopSpeaking();
    }
  };
  // the panel opens beside Disha: above when Disha is low on the screen, below when high
  const panelStyle = (): React.CSSProperties | undefined => {
    if (!pos || typeof window === 'undefined') return undefined;
    const left = Math.min(Math.max(8, pos.x), window.innerWidth - 408);
    return pos.y > window.innerHeight / 2
      ? { left, bottom: window.innerHeight - pos.y + 8, top: 'auto' }
      : { left, top: pos.y + 72, bottom: 'auto' };
  };
  const guide = useMemo(() => guideFor(pathname), [pathname]);
  // the manual's entry for this page: a fallback when there is no guide, and "Read the manual"
  const man = useMemo(() => manualFor(pathname), [pathname]);
  const manualHref = man ? `/manual#${man.slug}` : '/manual';

  // "Ask Disha" buttons elsewhere (the manual) open the panel
  useEffect(() => {
    const onOpen = () => {
      setHidden(false);
      setOpen(true);
    };
    window.addEventListener('disha:open', onOpen);
    return () => window.removeEventListener('disha:open', onOpen);
  }, []);

  // ── voice ──
  const say = useCallback(
    async (text: string) => {
      if (!sound || !canSpeak()) return;
      setMood('talking');
      await speak(text);
      setMood(m => (m === 'talking' ? 'idle' : m));
    },
    [sound]
  );
  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    store.set(SOUND_KEY, next ? '1' : '0');
    if (!next) {
      stopSpeaking();
      setMood('idle');
    }
  };

  // Esc closes the panel (unless a menu / dialog inside the page has it)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('[role="dialog"][data-state="open"]'))
        return;
      stopSpeaking();
      setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // ── a hello once a day ──
  useEffect(() => {
    if (!user) return;
    const today = new Date().toDateString();
    if (store.get(greetKey(user.id)) === today) return;
    store.set(greetKey(user.id), today);
    const t1 = setTimeout(
      () => setBubble(`Hi ${user.firstName}! I’m Disha — tap me for help on any page.`),
      1500
    );
    const t2 = setTimeout(() => setBubble(null), 9000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [user]);

  // ── tours: read each step aloud when Disha started it (or sound is on and a tour runs) ──
  const [onboarded, setOnboarded] = useState<string[]>([]);
  // the ticks are per person: read them once we know who is signed in
  useEffect(() => {
    if (!user?.id) return;
    try {
      // one-time read of this person's saved ticks

      setOnboarded(JSON.parse(store.get(doneKey(user.id)) ?? '[]') as string[]);
    } catch {
      setOnboarded([]);
    }
  }, [user?.id]);
  useEffect(() => {
    const onStep = (e: Event) => {
      const d = (e as CustomEvent<{ title: string; body: string; index: number; total: number }>)
        .detail;
      if (narrate.current || sound) void say(`${d.title}. ${d.body}`);
    };
    const onEnd = (e: Event) => {
      const d = (e as CustomEvent<{ tourId: string; reason: string }>).detail;
      narrate.current = false;
      stopSpeaking();
      if (d.reason === 'completed') {
        setMood('happy');
        setTimeout(() => setMood('idle'), 2500);
        setOnboarded(cur => {
          if (cur.includes(d.tourId)) return cur;
          const next = [...cur, d.tourId];
          store.set(doneKey(user?.id), JSON.stringify(next));
          return next;
        });
      }
    };
    window.addEventListener(TOUR_STEP_EVENT, onStep);
    window.addEventListener(TOUR_END_EVENT, onEnd);
    return () => {
      window.removeEventListener(TOUR_STEP_EVENT, onStep);
      window.removeEventListener(TOUR_END_EVENT, onEnd);
    };
  }, [say, sound, user?.id]);

  const showMe = (tourId?: string) => {
    const tour = tourId ? getTour(tourId) : undefined;
    if (!tour) return toast.info('This page has no tour yet — “Tell me” explains it.');
    narrate.current = true;
    setOpen(false);
    launchTour(tour, router);
  };

  // ── my work (free) ──
  const work = useMyWork(useQuietStart());
  const workText = useMemo(() => {
    const { overdue, today, next } = work.lanes;
    if (!overdue.length && !today.length && !next.length)
      return 'Your list is clear — nothing overdue, today or this week. A good moment to add follow-ups for your clients.';
    const first = overdue[0] ?? today[0];
    return [
      `You have ${overdue.length} overdue, ${today.length} due today and ${next.length} coming up this week.`,
      first ? `Start with “${first.title}” for ${first.client.name}.` : '',
      overdue.length ? 'Clear the overdue ones first, then today’s.' : '',
    ]
      .filter(Boolean)
      .join(' ');
  }, [work.lanes]);

  // ── ask (AI, limited) ──
  const me = useQuery({
    queryKey: ['guide', 'me'],
    queryFn: guideApi.me,
    enabled: open && tab === 'ask',
    staleTime: 30_000,
  });
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [thread, setThread] = useState<{ q: string; a: GuideAnswer }[]>([]);
  const ask = async (question = q) => {
    if (!question.trim() || busy) return;
    setBusy(true);
    setMood('thinking');
    try {
      const a = await guideApi.ask(question.trim(), pathname);
      setThread(t => [...t, { q: question.trim(), a }]);
      setQ('');
      qc.setQueryData(['guide', 'me'], (old: unknown) =>
        old ? { ...(old as object), quota: a.quota } : old
      );
      setMood('idle');
      void say(a.say);
    } catch (e) {
      setMood('idle');
      toast.error((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };
  const quota = me.data?.quota;
  const left = quota?.max != null ? Math.max(0, quota.max - quota.used) : null;

  if (!user) return null;

  const onboardDone = ONBOARDING.filter(s => !s.tourId || onboarded.includes(s.tourId)).length;

  const panel = (
    <div
      className={cn(
        'flex flex-col overflow-hidden border bg-popover text-popover-foreground shadow-2xl',
        phone
          ? 'fixed inset-x-2 bottom-[calc(var(--mobile-nav-h)+0.5rem)] z-50 max-h-[75svh] rounded-2xl'
          : 'fixed bottom-24 left-4 z-50 max-h-[min(640px,calc(100svh-8rem))] w-[400px] rounded-2xl'
      )}
      style={phone ? undefined : panelStyle()}
      role="dialog"
      aria-label="Disha, your guide"
    >
      {/* header: the character, who, sound, close */}
      <div className="relative flex items-center gap-3 bg-[linear-gradient(135deg,#312e81,#4f46e5_45%,#0ea5e9)] px-4 py-3 text-white">
        <DishaCharacter mood={mood} size={52} />
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-bold">Disha</p>
          <p className="truncate text-[12.5px] text-white/80">
            {mood === 'thinking'
              ? 'Thinking…'
              : mood === 'talking'
                ? 'Speaking…'
                : 'Your guide · here on every page'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => hide(true)}
          className="rounded-full px-2 py-1 text-[12px] font-semibold hover:bg-white/15"
          title="Tuck Disha away — the small tab at the left edge brings her back"
        >
          Hide
        </button>
        <button
          type="button"
          onClick={toggleSound}
          className="rounded-full p-1.5 hover:bg-white/15"
          title={sound ? 'Sound on — click to mute' : 'Muted — click for sound'}
          aria-label={sound ? 'Mute Disha' : 'Unmute Disha'}
        >
          {sound ? <Volume2 className="size-4.5" /> : <VolumeX className="size-4.5" />}
        </button>
        <button
          type="button"
          onClick={() => {
            stopSpeaking();
            setOpen(false);
          }}
          className="rounded-full p-1.5 hover:bg-white/15"
          aria-label="Close Disha"
        >
          <X className="size-4.5" />
        </button>
      </div>

      {/* tabs */}
      <div className="grid grid-cols-4 gap-1 border-b bg-muted/40 p-1.5">
        {TABS.map(t => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              'flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[11.5px] font-semibold transition-colors',
              tab === t.key
                ? 'bg-card text-primary shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <t.icon className="size-4" />
            {t.label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 text-[14px]">
        {tab === 'page' &&
          (guide ? (
            <div className="space-y-3">
              <h3 className="text-[16px] font-bold">{guide.title}</h3>
              <p className="leading-relaxed text-foreground/85">{guide.purpose}</p>
              {guide.dos.length > 0 && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/40">
                  <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-bold text-emerald-800 uppercase dark:text-emerald-300">
                    <ThumbsUp className="size-3.5" /> Do
                  </p>
                  <ul className="space-y-1">
                    {guide.dos.map(d => (
                      <li key={d} className="flex gap-2 text-[13.5px]">
                        <span className="text-emerald-600">✓</span>
                        {d}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {guide.donts.length > 0 && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 dark:border-rose-900 dark:bg-rose-950/40">
                  <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-bold text-rose-800 uppercase dark:text-rose-300">
                    <ThumbsDown className="size-3.5" /> Don’t
                  </p>
                  <ul className="space-y-1">
                    {guide.donts.map(d => (
                      <li key={d} className="flex gap-2 text-[13.5px]">
                        <span className="text-rose-600">✕</span>
                        {d}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void say(
                      `${guide.title}. ${guide.purpose} Do: ${guide.dos.join(' ')} ${guide.donts.length ? `Don't: ${guide.donts.join(' ')}` : ''}`
                    )
                  }
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border bg-card py-2 font-semibold hover:border-primary"
                  disabled={!sound}
                  title={sound ? 'Read this to me' : 'Unmute Disha first'}
                >
                  <Volume2 className="size-4" /> Tell me
                </button>
                <button
                  type="button"
                  onClick={() => showMe(guide.tourId)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary py-2 font-semibold text-primary-foreground hover:opacity-90"
                >
                  <Sparkles className="size-4" /> Show me
                </button>
              </div>
              <ManualLink href={manualHref} />
            </div>
          ) : man ? (
            <div className="space-y-3">
              <h3 className="text-[16px] font-bold">{man.title}</h3>
              <p className="leading-relaxed text-foreground/85">{man.what}</p>
              <p className="text-[13.5px] text-muted-foreground">{man.when}</p>
              <ManualLink href={manualHref} />
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-muted-foreground">
                I don’t have a guide for this page yet — ask me anything in the Ask tab.
              </p>
              <ManualLink href={manualHref} />
            </div>
          ))}

        {tab === 'onboard' && (
          <div className="space-y-3">
            <div>
              <p className="font-semibold">Your onboarding path</p>
              <p className="text-[13px] text-muted-foreground">
                {onboardDone} of {ONBOARDING.length} done — each step opens the page and I walk you
                through it.
              </p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-[linear-gradient(90deg,#6366f1,#0ea5e9)] transition-all"
                  style={{ width: `${(onboardDone / ONBOARDING.length) * 100}%` }}
                />
              </div>
            </div>
            <ol className="space-y-1.5">
              {ONBOARDING.map((s, i) => {
                const done = !!s.tourId && onboarded.includes(s.tourId);
                return (
                  <li key={s.route}>
                    <button
                      type="button"
                      onClick={() =>
                        s.tourId ? showMe(s.tourId) : (router.push(s.route), setOpen(false))
                      }
                      className={cn(
                        'flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors hover:border-primary',
                        done ? 'bg-emerald-50/70 dark:bg-emerald-950/30' : 'bg-card'
                      )}
                    >
                      {done ? (
                        <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
                      ) : (
                        <Circle className="size-5 shrink-0 text-muted-foreground" />
                      )}
                      <span className="flex-1">
                        <span className="block text-[12px] text-muted-foreground">
                          Step {i + 1}
                        </span>
                        <span className="font-medium">{s.label}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <p className="text-[12.5px] text-muted-foreground">
              Want the story behind the work? Ask me in the Ask tab — e.g. “How does B2I selling
              work here?”
            </p>
          </div>
        )}

        {tab === 'work' && (
          <div className="space-y-3">
            <p className="font-semibold">Your work right now</p>
            {work.loading ? (
              <p className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Looking at your list…
              </p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {(
                    [
                      [
                        'Overdue',
                        work.lanes.overdue.length,
                        'text-rose-700 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-300',
                      ],
                      [
                        'Today',
                        work.lanes.today.length,
                        'text-amber-700 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300',
                      ],
                      [
                        'This week',
                        work.lanes.next.length,
                        'text-blue-700 bg-blue-50 dark:bg-blue-950/40 dark:text-blue-300',
                      ],
                    ] as const
                  ).map(([l, n, c]) => (
                    <div key={l} className={cn('rounded-xl py-2', c)}>
                      <p className="text-[22px] font-bold tabular">{n}</p>
                      <p className="text-[12px] font-semibold">{l}</p>
                    </div>
                  ))}
                </div>
                <p className="leading-relaxed text-foreground/85">{workText}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void say(workText)}
                    disabled={!sound}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border bg-card py-2 font-semibold hover:border-primary"
                  >
                    <Volume2 className="size-4" /> Read it to me
                  </button>
                  <Link
                    href="/call-priority"
                    onClick={() => setOpen(false)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary py-2 font-semibold text-primary-foreground hover:opacity-90"
                  >
                    Open Call priority
                  </Link>
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'ask' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[12.5px]">
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 font-semibold',
                  left === 0
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                )}
              >
                {quota
                  ? quota.max == null
                    ? 'No limit for you'
                    : `${left} of ${quota.max} questions left ${quota.period ? PERIOD_WORD[quota.period] : ''}`
                  : 'Checking your limit…'}
              </span>
              {me.data && !me.data.aiReady && (
                <span className="text-muted-foreground">AI off — I’ll search the help center</span>
              )}
            </div>
            {!thread.length && (
              <div className="space-y-1.5">
                <p className="text-[13px] text-muted-foreground">Try:</p>
                {[
                  'How do I add a SPOC without making a duplicate?',
                  'What should I do first every morning?',
                  'How does the B2I view differ from B2B?',
                  'Explain the edit rule to me',
                ].map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void ask(s)}
                    className="block w-full rounded-lg border border-dashed bg-card px-3 py-1.5 text-left text-[13px] hover:border-solid hover:border-primary"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            {thread.map((t, i) => (
              <div key={i} className="space-y-2">
                <p className="ml-8 rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-[13.5px] text-primary-foreground">
                  {t.q}
                </p>
                <div className="mr-4 space-y-2 rounded-2xl rounded-bl-sm border bg-card px-3 py-2.5">
                  <p className="text-[13.5px] leading-relaxed">{t.a.say}</p>
                  {t.a.steps.length > 0 && (
                    <ol className="list-decimal space-y-0.5 pl-5 text-[13px]">
                      {t.a.steps.map(s => (
                        <li key={s}>{s}</li>
                      ))}
                    </ol>
                  )}
                  {t.a.dont.length > 0 && (
                    <ul className="space-y-0.5 text-[13px] text-rose-700 dark:text-rose-300">
                      {t.a.dont.map(s => (
                        <li key={s}>✕ {s}</li>
                      ))}
                    </ul>
                  )}
                  {t.a.links.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {t.a.links.map(l => (
                        <Link
                          key={l.href}
                          href={l.href}
                          onClick={() => setOpen(false)}
                          className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[12.5px] font-medium text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950 dark:text-indigo-300"
                        >
                          {l.label} →
                        </Link>
                      ))}
                    </div>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    {t.a.source === 'ai' ? 'Answered by Disha’s AI' : 'From the help center (free)'}
                  </p>
                </div>
              </div>
            ))}
            {busy && (
              <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Disha is thinking…
              </p>
            )}
          </div>
        )}
      </div>

      {tab === 'ask' && (
        <form
          className="flex items-center gap-2 border-t p-2.5"
          onSubmit={e => {
            e.preventDefault();
            void ask();
          }}
        >
          <input
            value={q}
            onChange={e => setQ(e.target.value)}
            maxLength={500}
            placeholder="Ask how to do something…"
            className="h-10 min-w-0 flex-1 rounded-xl border bg-card px-3 text-[14px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            aria-label="Ask Disha"
          />
          <button
            type="submit"
            disabled={!q.trim() || busy}
            className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground disabled:opacity-50"
            aria-label="Send"
          >
            <Send className="size-4" />
          </button>
        </form>
      )}
    </div>
  );

  return (
    <div className="print:hidden">
      {open && panel}
      {hidden ? (
        // tucked away: a slim tab at the left edge
        <button
          type="button"
          onClick={() => hide(false)}
          className="fixed top-1/2 left-0 z-40 flex -translate-y-1/2 flex-col items-center gap-1 rounded-r-lg bg-[linear-gradient(180deg,#4f46e5,#0ea5e9)] px-1 py-2.5 text-[11px] font-semibold text-white shadow-lg"
          title="Bring Disha back"
        >
          <Sparkles className="size-3.5" />
          <span className="[writing-mode:vertical-rl]">Disha</span>
        </button>
      ) : (
        <div
          className={cn(
            'fixed z-40 flex items-end gap-2',
            !pos && (phone ? 'bottom-[calc(var(--mobile-nav-h)+0.5rem)] left-2' : 'bottom-4 left-4')
          )}
          style={pos ? { left: pos.x, top: pos.y } : undefined}
        >
          <button
            type="button"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onContextMenu={e => {
              e.preventDefault();
              hide(true);
            }}
            className="cursor-grab touch-none rounded-full bg-white/70 p-1 shadow-lg ring-1 ring-indigo-200 backdrop-blur transition-transform select-none hover:scale-105 active:cursor-grabbing dark:bg-slate-900/70 dark:ring-indigo-900"
            aria-label={open ? 'Close Disha' : 'Open Disha, your guide'}
            title="Disha — click to open · drag to move · right-click to tuck away"
          >
            <DishaCharacter mood={mood} size={phone ? 44 : 56} />
          </button>
          {bubble && !open && (
            <div className="mb-3 max-w-60 animate-fade-up rounded-2xl rounded-bl-sm border bg-popover px-3 py-2 text-[13px] shadow-lg">
              {bubble}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** "Read the full manual for this page" — every button explained, and what your role allows */
function ManualLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="flex items-center justify-center gap-1.5 rounded-lg border border-dashed py-2 text-[13.5px] font-semibold text-primary hover:border-primary"
    >
      <BookOpen className="size-4" /> Read the full manual for this page
    </Link>
  );
}
