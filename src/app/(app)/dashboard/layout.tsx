// File: layout.tsx
// Path: src/app/(app)/dashboard/layout.tsx
//
// The Dashboard plus its pop-up slot (26 Dec 2026, CEO: "make most of them dialog boxes … make
// dialog box acquire entire screen", like CASPA's pop-ups). Anything opened FROM the Dashboard —
// a client, a SPOC, a figure card's list — opens in @modal as a full-screen dialog over it, so
// closing it lands back on the Dashboard exactly as it was (filters, scroll, open panels). The
// address still changes, so the link can be shared; opened fresh, it is the normal full page.

import type { ReactNode } from 'react';

export default function DashboardLayout({
  children,
  modal,
}: {
  children: ReactNode;
  modal: ReactNode;
}) {
  return (
    <>
      {children}
      {modal}
    </>
  );
}
