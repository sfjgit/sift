// File: persist.ts
// Path: src/lib/query/persist.ts
//
// Keeps the last-known query cache in IndexedDB so a reload paints from it
// immediately and refetches behind, instead of staring at a spinner while the
// network goes to Neon and back (~224 ms per round trip from here).
//
// IndexedDB rather than localStorage: localStorage is synchronous — writing a
// large grid cache on the main thread would cause exactly the jank this is
// meant to remove — and caps out around 5 MB.
//
// SAFETY: a persisted cache outlives the tab, so it MUST be purged whenever
// the session changes. AuthProvider calls purgeQueryCache() alongside every
// queryClient.clear() (login, logout, session expiry). Without that, the next
// person to open this browser would be served the previous user's rows from
// disk before the first fetch returns.

import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { createStore, del, get, set } from 'idb-keyval';
import type { Query } from '@tanstack/react-query';

const CACHE_KEY = 'sift-query-cache';

/** Bump to invalidate every persisted cache after a shape change. */
const CACHE_BUSTER = 'v1';

/** Restored entries older than this are discarded rather than shown. */
export const CACHE_MAX_AGE = 1000 * 60 * 60 * 24; // 24h

const isBrowser = typeof window !== 'undefined' && typeof indexedDB !== 'undefined';

const store = isBrowser ? createStore('sift-cache', 'queries') : undefined;

/**
 * Queries whose data must never be written to disk — either because it is
 * volatile enough that a stale paint would mislead, or because it should not
 * outlive the tab. Matched against the first segment of the query key.
 */
const NEVER_PERSIST = new Set(['auth', 'session', 'me', 'permissions', 'notifications']);

export const queryPersister = isBrowser
  ? createAsyncStoragePersister({
      key: CACHE_KEY,
      // throttled so a fast sequence of fetches writes once, not once each
      throttleTime: 1_000,
      storage: {
        getItem: (key) => get<string>(key, store).then((v) => v ?? null),
        setItem: (key, value) => set(key, value, store),
        removeItem: (key) => del(key, store),
      },
    })
  : undefined;

/** Only successful, non-sensitive queries are worth restoring. */
export function shouldDehydrateQuery(query: Query): boolean {
  if (query.state.status !== 'success') return false;
  const head = query.queryKey[0];
  return typeof head === 'string' ? !NEVER_PERSIST.has(head) : true;
}

/** Drop the on-disk cache. Must run wherever queryClient.clear() runs. */
export async function purgeQueryCache(): Promise<void> {
  if (!isBrowser) return;
  try {
    await del(CACHE_KEY, store);
  } catch {
    // a browser blocking IndexedDB (private mode, storage pressure) is not a
    // reason to break sign-out — the in-memory cache is cleared regardless
  }
}

export const persistOptions = {
  buster: CACHE_BUSTER,
  maxAge: CACHE_MAX_AGE,
  dehydrateOptions: { shouldDehydrateQuery },
};
