// File: AppShell.tsx
// Path: src/components/shell/AppShell.tsx
//
// Authenticated frame: sidebar + top bar + global dialogs (⌘K palette, AI
// command bar) + tour engine.
// Unauthenticated visitors are sent to /sign-in?next=<where they were>.
//
// Desktop (lg+, mouse): sidebar and top bar are hidden by default and slide in
// over the page when the mouse rests on the left / top window edge (see
// useEdgeReveal). Each bar has its own pin that puts it back in the layout.
// Smaller screens and touch devices keep the classic always-on layout.

'use client';

import { MustRead } from '@/components/shell/MustRead';
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { RunsTray } from './RunsTray';
import { MobileTabBar } from './MobileTabBar';
import { CreateRedirects } from './CreateRedirects';
import { WebsitePopup } from '@/features/website/WebsitePopup';
import { useRouter } from 'next/navigation';
import { Building2, Menu, Search, UserRoundX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { FullPageLoader } from '@/components/common/states';
import { useAuth } from '@/features/auth/AuthProvider';
import { getImpersonationTarget, type ImpersonationTarget } from '@/features/auth/impersonation';
import { authApi } from '@/lib/api/endpoints';
import { refreshSession } from '@/lib/api/client';
import { TourEngine } from '@/features/tour/TourEngine';
import { GuideDock } from '@/features/guide/GuideDock';
import { HandoverBanner } from '@/features/handover/HandoverBanner';
import { BackBar } from '@/components/common/BackBar';
import { PendingTourStarter } from '@/features/tour/PendingTourStarter';
import { tourTarget } from '@/features/tour/tour.constants';
import { cn } from '@/lib/utils';
import { useUi } from '@/stores/ui';
import { useAiMe } from '@/features/ai/useAi';
import { CommandPalette } from './CommandPalette';
import { VoiceAssistant } from '@/components/ai/VoiceAssistant';
import { AiTopbarControl } from '@/components/ai/AiModeToggle';
import { AiDock } from '@/components/ai/AiDock';
import { SupportRoot } from '@/features/support/ReportProblem';
import { CopyGuard } from '@/features/auth/CopyGuard';
import { ScreenGuard } from '@/features/auth/ScreenGuard';
import { NotificationsPopover } from './Notifications';
import { WaitingAlert } from './WaitingAlert';
import { PinToggle, SidebarContent } from './Sidebar';
import { HelpMenu, ReportBugButton, QuickAddMenu, ShortcutsLayer, UserMenu } from './TopbarMenus';
import { TodayMeter } from './TodayMeter';
import { announceLayoutChange, useAutoHideDesktop, useEdgeReveal } from './useEdgeReveal';
import { useMeetingReminders } from '@/features/meetings/useMeetingReminders';

function ImpersonationBanner() {
  // rendered only after auth resolves (client-side), so the cookie can be read directly
  const [target] = useState<ImpersonationTarget | null>(getImpersonationTarget);
  const [busy, setBusy] = useState(false);
  if (!target) return null;

  const stop = async () => {
    setBusy(true);
    try {
      await authApi.stopImpersonation();
      await refreshSession();
      window.location.href = '/admin/users';
    } catch {
      window.location.href = '/sign-in';
    }
  };

  return (
    <div className="flex items-center justify-center gap-3 bg-warning px-4 py-1.5 text-xs font-medium text-[oklch(0.25_0.05_60)]">
      <UserRoundX className="size-3.5" />
      <span>
        You’re signed in as <strong>{target.name}</strong> ({target.email}). Every change is audited
        under your name.
      </span>
      <button
        type="button"
        onClick={stop}
        disabled={busy}
        className="rounded-md bg-black/10 px-2 py-0.5 font-semibold hover:bg-black/20 disabled:opacity-60"
      >
        {busy ? 'Switching…' : 'Back to my account'}
      </button>
    </div>
  );
}

/** the one box: search, navigation, quick actions, and anything the assistant can answer */
function SearchTrigger() {
  const setOpen = useUi(s => s.setCommandOpen);
  const { data: aiMe } = useAiMe();
  const label = aiMe?.active.command
    ? 'Search, or ask me anything…'
    : 'Search clients, SPOCs, people…';
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      {...tourTarget('global-search')}
      className="flex h-8 w-full min-w-0 max-w-md items-center gap-2 rounded-lg border bg-surface px-2.5 text-[14px] text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground"
    >
      <Search className="size-3.5" />
      <span className="flex-1 truncate text-left">{label}</span>
      <span className="hidden items-center gap-0.5 sm:flex">
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
      </span>
    </button>
  );
}

// which company's workspace this is — matters once there is more than one
function TenantBadge() {
  const { user } = useAuth();
  if (!user?.tenant) return null;
  return (
    <span
      className="hidden items-center gap-1.5 rounded-lg border bg-card px-2.5 py-1 text-xs font-medium md:inline-flex"
      title={`Workspace: ${user.tenant.name}`}
    >
      <Building2 className="size-3.5 text-muted-foreground" />
      {user.tenant.name}
    </span>
  );
}

const noopSubscribe = () => () => {};
/** true only when this page is shown inside another page's frame (a workspace pane) */
function useInFrame() {
  return useSyncExternalStore(
    noopSubscribe,
    () => {
      try {
        return window.self !== window.top;
      } catch {
        return true; // a cross-origin parent can't be read — we are framed
      }
    },
    () => false
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { isLoading, isAuthenticated, expired } = useAuth();
  // "your meeting is in 30 minutes" — in-app, wherever you are (see useMeetingReminders).
  // Only once signed in: before that there is nothing to ask the server for.
  useMeetingReminders(isAuthenticated);
  const {
    sidebarCollapsed,
    toggleSidebar,
    sidebarPinned,
    topbarPinned,
    toggleSidebarPin,
    toggleTopbarPin,
  } = useUi();
  const [mobileOpen, setMobileOpen] = useState(false);

  const inFrame = useInFrame();
  const autoHide = useAutoHideDesktop();
  const sideFloat = autoHide && !sidebarPinned;
  const topFloat = autoHide && !topbarPinned;
  const {
    ref: sideRef,
    shown: sideShown,
    setShown: setSideShown,
  } = useEdgeReveal<HTMLElement>('left', sideFloat);
  const {
    ref: topRef,
    shown: topShown,
    setShown: setTopShown,
  } = useEdgeReveal<HTMLElement>('top', topFloat);

  // pinning/unpinning reflows the page: let fitted tables re-measure
  useEffect(() => {
    announceLayoutChange();
  }, [sideFloat, topFloat]);

  // unpinning happens under the mouse — keep the bar out until the mouse leaves
  const onSidebarPin = () => {
    if (sidebarPinned) setSideShown(true);
    toggleSidebarPin();
  };
  const onTopbarPin = () => {
    if (topbarPinned) setTopShown(true);
    toggleTopbarPin();
  };

  useEffect(() => {
    if (isLoading || isAuthenticated) return;
    const next = encodeURIComponent(`${window.location.pathname}${window.location.search}`);
    router.replace(`/sign-in?next=${next}${expired ? '&expired=1' : ''}`);
  }, [isLoading, isAuthenticated, expired, router]);

  if (isLoading || !isAuthenticated) return <FullPageLoader />;

  // shown inside a workspace pane (Dashboard › Workspace): just the page — the workspace around it
  // already has the sidebar, top bar and Disha. Only ever true inside such a frame.
  if (inFrame)
    return (
      <div
        className="min-h-svh bg-background p-2"
        style={{ '--topbar-h': '0px', '--mobile-nav-h': '0px' } as CSSProperties}
      >
        {children}
        <CopyGuard />
        <ScreenGuard />
      </div>
    );

  // the floating top bar starts where a pinned sidebar ends
  const topLeft = sideFloat ? 'left-0' : sidebarCollapsed ? 'left-[60px]' : 'left-60';
  const slide = 'duration-200 ease-out motion-reduce:transition-none';

  return (
    <div
      className="flex min-h-svh flex-col"
      // pages that size to the viewport subtract the top bar only when it takes space
      style={{ '--topbar-h': topFloat ? '0px' : '3.5rem' } as CSSProperties}
    >
      <ImpersonationBanner />
      <div className="flex flex-1">
        <aside
          ref={sideRef}
          className={cn(
            'hidden h-svh shrink-0 border-r border-sidebar-border bg-sidebar md:block',
            sideFloat
              ? cn(
                  'fixed top-0 left-0 z-[45] transition-[width,transform,opacity,box-shadow]',
                  slide,
                  sideShown
                    ? 'translate-x-0 opacity-100 shadow-2xl'
                    : 'pointer-events-none -translate-x-full opacity-0'
                )
              : 'sticky top-0 transition-[width] duration-200',
            sidebarCollapsed ? 'w-[60px]' : 'w-60'
          )}
        >
          <SidebarContent
            collapsed={sidebarCollapsed}
            onToggle={toggleSidebar}
            {...(autoHide ? { pinned: sidebarPinned, onPinToggle: onSidebarPin } : {})}
          />
        </aside>

        {/* faint edge hints where the hidden bars live — never intercept the mouse */}
        {sideFloat && (
          <div
            aria-hidden
            className={cn(
              'pointer-events-none fixed inset-y-0 left-0 z-[44] w-[2px] bg-linear-to-b from-transparent via-primary/25 to-transparent transition-opacity',
              slide,
              sideShown && 'opacity-0'
            )}
          />
        )}
        {topFloat && (
          <div
            aria-hidden
            className={cn(
              'pointer-events-none fixed top-0 right-0 z-[44] h-[2px] bg-linear-to-r from-transparent via-primary/25 to-transparent transition-opacity',
              slide,
              topLeft,
              topShown && 'opacity-0'
            )}
          />
        )}

        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="w-64 bg-sidebar p-0" showCloseButton={false}>
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </SheetContent>
        </Sheet>

        <div className="flex min-w-0 flex-1 flex-col">
          <header
            ref={topRef}
            className={cn(
              // min-w-0 + clip: on a phone the bar never widens the page (it made phone pages 554px wide)
              'flex h-14 min-w-0 items-center gap-2 overflow-x-clip border-b bg-background/85 px-2 backdrop-blur-md md:gap-3 md:px-6',
              topFloat
                ? cn(
                    'fixed top-0 right-0 z-40 transition-[transform,opacity,box-shadow,left]',
                    slide,
                    topLeft,
                    topShown
                      ? 'translate-y-0 opacity-100 shadow-lg'
                      : 'pointer-events-none -translate-y-full opacity-0'
                  )
                : 'sticky top-0 z-30'
            )}
          >
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu />
            </Button>
            <SearchTrigger />
            <TenantBadge />
            <div className="ml-auto flex items-center gap-1">
              <AiTopbarControl />
              <QuickAddMenu />
              {/* phones: these two live in the account menu */}
              <span className="hidden md:contents">
                <ReportBugButton />
                <HelpMenu />
              </span>
              <TodayMeter />
              <WaitingAlert />
              <NotificationsPopover />
              {autoHide && (
                <PinToggle pinned={topbarPinned} onToggle={onTopbarPin} what="top bar" />
              )}
              <div className="mx-1 hidden h-6 w-px bg-border md:block" />
              <UserMenu />
            </div>
          </header>

          {/* every page uses the full width — no empty side margins */}
          {/* phones: bottom padding clears the tab bar */}
          <main className="w-full flex-1 px-3 pt-3 pb-[calc(0.75rem+var(--mobile-nav-h))] md:px-5 md:pb-3">
            {/* people left with work on them: a strip on every page until it has new owners */}
            <HandoverBanner />
            {/* arrived from the workspace? one click back to the exact view you left */}
            <BackBar />
            {children}
          </main>
          <MobileTabBar onMenu={() => setMobileOpen(true)} />
          <RunsTray />
          <WebsitePopup />
        </div>
      </div>

      <CommandPalette />
      <VoiceAssistant />
      <AiDock />
      <SupportRoot />
      {/* must-read notices (can't be skipped) + unread notifications once per login */}
      <MustRead />
      <CopyGuard />
      <ScreenGuard />
      <ShortcutsLayer />
      {/* create forms are full pages now (/clients/new, /spocs/new) */}
      <CreateRedirects />
      <TourEngine />
      <PendingTourStarter />
      {/* Disha — the guide, bottom-left on every page */}
      <GuideDock />
    </div>
  );
}
