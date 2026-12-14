// File: page.tsx
// Path: src/app/(app)/presentation/page.tsx
//
// PRESENTATION — the deck you open in front of a lead or the CEO to show what is built.
//
// Two rules make it worth having:
//   1. Nothing is written twice. Every slide reads appStatus.ts — the same data /docs uses — so
//      the deck cannot drift from the app. Close a gap, update the status, the deck says so.
//   2. Every claim is openable. A slide does not say "we built the dashboard"; it gives you the
//      link, and you click it in the room. Live figures come from the real API, not a screenshot.
//
// ← → or the buttons move between slides. F for full screen, Esc to leave.

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Building2,
  ChevronLeft,
  ChevronRight,
  ContactRound,
  IndianRupee,
  Maximize2,
  Megaphone,
  Presentation,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Pill, type Tone } from '@/components/common/badges';
import { RequirePermission } from '@/features/auth/RequirePermission';
import { areaSlides, caspaScore, featureScore } from '@/features/presentation/slides';
import { BLOCKERS, HEADLINE, LAST_UPDATED, type Status } from '@/content/appStatus';
import { campaignsApi, coverageApi, keyAccountsApi, meetingsApi } from '@/lib/api/endpoints';
import { fmtNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const TONE: Record<Status, Tone> = {
  done: 'success',
  partial: 'warning',
  'not-started': 'neutral',
};
const crore = (v: string | number) => {
  const n = Number(v) || 0;
  if (n >= 1e7) return `₹${fmtNumber(Math.round(n / 1e7))} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1)} L`;
  return `₹${fmtNumber(n)}`;
};

/** one big number on the "by the numbers" slide */
function Figure({
  value,
  label,
  sub,
  icon: Icon,
}: {
  value: React.ReactNode;
  label: string;
  sub?: string;
  icon?: typeof Building2;
}) {
  return (
    <div className="rounded-xl border bg-card p-5">
      <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
        {Icon && <Icon className="size-4" />} {label}
      </p>
      <p className="mt-1 text-4xl font-semibold tabular">{value}</p>
      {sub && <p className="mt-0.5 text-[13px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

function PresentationPage() {
  const [i, setI] = useState(0);

  // live figures — the deck shows the real database, not a screenshot
  const cov = useQuery({ queryKey: ['pres', 'cov'], queryFn: () => coverageApi.summary({}) });
  const meet = useQuery({ queryKey: ['pres', 'meet'], queryFn: () => meetingsApi.stats({}) });
  const keyAcc = useQuery({ queryKey: ['pres', 'ka'], queryFn: () => keyAccountsApi.stats({}) });
  const camps = useQuery({
    queryKey: ['pres', 'camp'],
    queryFn: () => campaignsApi.list({ limit: 1 }),
  });

  const areas = useMemo(() => areaSlides(), []);
  const caspa = useMemo(() => caspaScore(), []);
  const feats = useMemo(() => featureScore(), []);

  const slides = useMemo(
    () => ['title', 'stand', 'numbers', 'caspa', ...areas.map(a => `area:${a.id}`), 'next'],
    [areas]
  );
  const go = useCallback(
    (d: number) => setI(x => Math.min(slides.length - 1, Math.max(0, x + d))),
    [slides.length]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') go(1);
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key.toLowerCase() === 'f') void document.documentElement.requestFullscreen?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  const cur = slides[i];
  const area = cur?.startsWith('area:') ? areas.find(a => `area:${a.id}` === cur) : null;
  const d = cov.data;

  return (
    <div className="flex min-h-[calc(100vh-7rem)] flex-col">
      {/* the slide */}
      <div className="flex-1">
        {cur === 'title' && (
          <section className="flex h-full flex-col justify-center py-12">
            <p className="flex items-center gap-2 text-[13px] font-semibold tracking-widest text-primary uppercase">
              <Presentation className="size-4" /> SFJBS
            </p>
            <h1 className="mt-3 text-5xl leading-tight font-bold">{HEADLINE.title}</h1>
            <p className="mt-4 max-w-3xl text-lg text-muted-foreground">{HEADLINE.summary}</p>
            <p className="mt-6 text-[13px] text-muted-foreground">
              Updated {LAST_UPDATED} · {feats.done} of {feats.total} features done · press → to
              start
            </p>
          </section>
        )}

        {cur === 'stand' && (
          <section className="py-8">
            <h2 className="text-3xl font-bold">Shipped</h2>
            <p className="mt-1 text-muted-foreground">
              What is working today — click any of these in the room.
            </p>
            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              {HEADLINE.done.map(x => (
                <p
                  key={x}
                  className="flex items-start gap-2 rounded-lg border bg-card p-3 text-[14px]"
                >
                  <span className="mt-0.5 text-success">✓</span>
                  {x}
                </p>
              ))}
            </div>
          </section>
        )}

        {cur === 'numbers' && (
          <section className="py-8">
            <h2 className="text-3xl font-bold">By the numbers</h2>
            <p className="mt-1 text-muted-foreground">Live from the database, right now.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Figure
                icon={Building2}
                label="Clients"
                value={fmtNumber(d?.clients.total ?? 0)}
                sub={`${fmtNumber(d?.clients.withoutSpoc ?? 0)} with no SPOC yet`}
              />
              <Figure
                icon={ContactRound}
                label="SPOCs"
                value={fmtNumber(d?.spocs.total ?? 0)}
                sub={`${fmtNumber(d?.reach.emailAndMobile ?? 0)} reachable by email + mobile`}
              />
              <Figure
                icon={IndianRupee}
                label="CSR spend tracked"
                value={d ? crore(d.csr.totalSpentRs) : '—'}
                sub={`${fmtNumber(d?.csr.clientsWithFigure ?? 0)} clients with a figure`}
              />
              <Figure
                icon={Megaphone}
                label="Meetings"
                value={fmtNumber(meet.data?.held ?? 0)}
                sub={`${fmtNumber(meet.data?.upcoming ?? 0)} coming up`}
              />
              <Figure
                label="Key accounts"
                value={fmtNumber(keyAcc.data?.clients ?? 0)}
                sub={`${fmtNumber(keyAcc.data?.noNextMeeting ?? 0)} with nothing booked`}
              />
              <Figure
                label="Campaigns"
                value={fmtNumber(camps.data?.length ?? 0)}
                sub="Fresh + FU1–5 sequences"
              />
              <Figure
                label="Email reach"
                value={`${d && d.spocs.total ? Math.round((d.reach.email / d.spocs.total) * 100) : 0}%`}
                sub={`${fmtNumber(d?.reach.noEmail ?? 0)} still have no email`}
              />
              <Figure
                label="Unique emails"
                value={fmtNumber(d?.spocs.uniqueEmails ?? 0)}
                sub={`${fmtNumber(d?.spocs.duplicateEmails ?? 0)} addresses shared`}
              />
            </div>
          </section>
        )}

        {cur === 'caspa' && (
          <section className="py-8">
            <h2 className="text-3xl font-bold">What we replaced from CASPA</h2>
            <p className="mt-1 text-muted-foreground">
              Checked against the live CASPA server, signed in as a super admin and two sales people
              — so this is what each role actually sees.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <Figure label="Rebuilt" value={caspa.done} sub="matching CASPA" />
              <Figure label="Partly done" value={caspa.partial} sub="works, some bits left" />
              <Figure label="Not started" value={caspa.notStarted} sub="deliberate or queued" />
            </div>
            <p className="mt-6 max-w-3xl text-[14px] text-muted-foreground">
              CASPA runs the whole office — training, NDAs, attendance, payroll. We rebuilt the{' '}
              <strong className="text-foreground">sales &amp; marketing</strong> half, on one client
              record with per-unit facts beside it, instead of a table per vertical. That is why one
              dashboard with a business-unit switch replaces six near-identical pages.
            </p>
            <Button className="mt-5" variant="outline" asChild>
              <Link href="/docs">
                See the full comparison <ArrowRight />
              </Link>
            </Button>
          </section>
        )}

        {area && (
          <section className="py-8">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-3xl font-bold">{area.title}</h2>
              <Pill tone={area.done === area.total ? 'success' : 'warning'}>
                {area.done} of {area.total} done
              </Pill>
            </div>
            {area.links.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {area.links.map(l => (
                  <Button key={l.href} size="sm" variant="outline" asChild>
                    <Link href={l.href}>
                      Open {l.label} <ArrowRight />
                    </Link>
                  </Button>
                ))}
              </div>
            )}
            <ul className="mt-5 grid gap-2 lg:grid-cols-2">
              {area.features.map(f => (
                <li key={f.title} className="rounded-lg border bg-card p-3">
                  <div className="flex items-start gap-2">
                    <Pill tone={TONE[f.status]}>
                      {f.status === 'done' ? 'Done' : f.status === 'partial' ? 'Partly' : 'Open'}
                    </Pill>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-medium">{f.title}</p>
                      <p className="text-[13px] text-muted-foreground">{f.description}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {cur === 'next' && (
          <section className="py-8">
            <h2 className="text-3xl font-bold">What is next</h2>
            <p className="mt-1 text-muted-foreground">
              And what is holding it up — named, so it can be cleared in this meeting.
            </p>
            <ul className="mt-6 space-y-3">
              {BLOCKERS.map(b => (
                <li key={b.title} className="rounded-lg border border-warning/40 bg-warning/5 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Pill tone={b.owner === 'You' ? 'primary' : 'warning'}>{b.owner}</Pill>
                    <span className="text-[15px] font-medium">{b.title}</span>
                  </div>
                  <p className="mt-1 text-[13.5px] text-muted-foreground">{b.why}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* the bar: where you are, and how to move */}
      <div className="sticky bottom-0 flex items-center gap-3 border-t bg-card/95 px-2 py-2 backdrop-blur">
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Previous slide"
          disabled={i === 0}
          onClick={() => go(-1)}
        >
          <ChevronLeft />
        </Button>
        <div className="flex flex-1 items-center gap-1">
          {slides.map((s, n) => (
            <button
              key={s}
              type="button"
              aria-label={`Slide ${n + 1}`}
              onClick={() => setI(n)}
              className={cn(
                'h-1.5 flex-1 rounded-full transition-colors',
                n === i ? 'bg-primary' : n < i ? 'bg-primary/30' : 'bg-muted'
              )}
            />
          ))}
        </div>
        <span className="text-xs text-muted-foreground tabular">
          {i + 1} / {slides.length}
        </span>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Full screen"
          onClick={() => void document.documentElement.requestFullscreen?.()}
        >
          <Maximize2 />
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Next slide"
          disabled={i === slides.length - 1}
          onClick={() => go(1)}
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <RequirePermission perm="clients.read">
      <PresentationPage />
    </RequirePermission>
  );
}
