// File: AppProviders.tsx
// Path: src/components/common/AppProviders.tsx

'use client';

import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { ThemeProvider } from 'next-themes';
import { AccentApplier } from '@/features/theme/accent';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { ConfirmProvider } from './ConfirmProvider';
import { CACHE_MAX_AGE, persistOptions, queryPersister } from '@/lib/query/persist';
import type { ApiError } from '@/lib/api/client';

export function AppProviders({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            // must be >= the persister's maxAge, or an untouched query is
            // garbage-collected from memory and then dropped from the next
            // save — the restored cache would quietly shrink to nothing
            gcTime: CACHE_MAX_AGE,
            refetchOnWindowFocus: false,
            // 4xx won't fix itself — only retry network / server errors
            retry: (count, err) => count < 2 && ((err as ApiError).status ?? 500) >= 500,
          },
        },
      })
  );

  const tree = (
    <AuthProvider>
      <TooltipProvider delayDuration={250}>
        <ConfirmProvider>{children}</ConfirmProvider>
        <Toaster />
      </TooltipProvider>
    </AuthProvider>
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <AccentApplier />
      {queryPersister ? (
        // paints from the last-known cache, then refetches behind
        <PersistQueryClientProvider
          client={client}
          persistOptions={{ persister: queryPersister, ...persistOptions }}
        >
          {tree}
        </PersistQueryClientProvider>
      ) : (
        // server render, or a browser with IndexedDB unavailable
        <QueryClientProvider client={client}>{tree}</QueryClientProvider>
      )}
    </ThemeProvider>
  );
}
