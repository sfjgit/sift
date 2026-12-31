// File: useQuietStart.ts
// Path: src/hooks/useQuietStart.ts
//
// False while a freshly opened app is still loading its first screen, true from then on. A browser runs only a
// few calls to one address at a time, so what nobody is waiting for (the handover strip, the run tray, Disha's
// work list …) asks after the screen's own rows and numbers, not in front of them.

'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

/** no call running for this long = the first screen is in */
const QUIET_MS = 300;
/** …and at the latest after this, however slow the first screen is */
const LATEST_MS = 6_000;

let started = false;

export function useQuietStart(): boolean {
  const qc = useQueryClient();
  const [on, setOn] = useState(started);
  useEffect(() => {
    if (on) return;
    const go = () => {
      started = true;
      setOn(true);
    };
    let idle: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      clearTimeout(idle);
      if (!qc.isFetching()) idle = setTimeout(go, QUIET_MS);
    };
    const latest = setTimeout(go, LATEST_MS);
    const stop = qc.getQueryCache().subscribe(check);
    check();
    return () => {
      stop();
      clearTimeout(idle);
      clearTimeout(latest);
    };
  }, [on, qc]);
  return on;
}
