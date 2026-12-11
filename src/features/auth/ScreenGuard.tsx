// File: ScreenGuard.tsx
// Path: src/features/auth/ScreenGuard.tsx
//
// Screenshots can't be blocked from a web page, so for everyone but the super
// admin we make them harder to take:
//   1. printing / "Save as PDF" prints a blank page
//   2. the page blurs while the window isn't in focus (snipping tools, other
//      apps), and clears when you click back in
//
// The faint name/email watermark was removed on request (11 Dec 2026) — no longer wanted.
// The tile() / background watermark code is gone with it; the other two guards stay.

'use client';

import { useEffect } from 'react';
import { useAuth } from './AuthProvider';

const PRINT_CSS = `@media print {
  body > * { display: none !important; }
  body::before { content: "Printing is turned off to protect client data."; display: block; padding: 48px; font: 16px system-ui, sans-serif; }
}`;

export function ScreenGuard() {
  const { user } = useAuth();
  const on = !!user && !user.isSuperAdmin;

  // no printing
  useEffect(() => {
    if (!on) return;
    const style = document.createElement('style');
    style.dataset.screenGuard = 'print';
    style.textContent = PRINT_CSS;
    document.head.appendChild(style);
    return () => style.remove();
  }, [on]);

  // blur while the window is not in focus
  useEffect(() => {
    if (!on) return;
    const body = document.body;
    const hide = () => {
      // focus moving into a frame on our own page (e.g. a screen replay) is not leaving
      if (document.activeElement?.tagName === 'IFRAME') return;
      body.style.filter = 'blur(14px)';
    };
    const show = () => {
      body.style.filter = '';
    };
    const onVisibility = () => (document.hidden ? hide() : show());
    window.addEventListener('blur', hide);
    window.addEventListener('focus', show);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', hide);
      window.removeEventListener('focus', show);
      document.removeEventListener('visibilitychange', onVisibility);
      show();
    };
  }, [on]);

  // the two guards above run as effects; there is nothing to draw now the watermark is gone
  return null;
}
