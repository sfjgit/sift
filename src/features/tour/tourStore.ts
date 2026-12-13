// File: tourStore.ts
// Path: src/features/tour/tourStore.ts

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { TOUR_CONFIG } from './tour.constants';
import type { TourDefinition } from './types';

/** the id reserved for a one-off step — never a catalog tour */
export const POINTER_TOUR_ID = '__pointer__';

interface TourState {
  activeTourId: string | null;
  /**
   * A tour built on the spot rather than looked up in the catalog — how the assistant
   * points at a button while it answers ("here is where you do that"). Kept out of the
   * persisted `seen` map: a pointer is shown every time it is asked for.
   */
  adHoc: TourDefinition | null;
  /** True once persisted "seen" state has loaded from storage. */
  hydrated: boolean;
  /** `${userKey}:${tourId}` → last completed/skipped version. */
  seen: Record<string, number>;

  /** Starts a tour. Ignored (returns false) if another tour is running. */
  start: (tourId: string) => boolean;
  /** Point at one element now. Replaces a pointer already up; yields to a real tour. */
  point: (step: TourDefinition['steps'][number]) => boolean;
  stop: () => void;
  markSeen: (userKey: string, tourId: string, version: number) => void;
  /** Reset one tour, or every tour for this user when tourId is omitted. */
  resetSeen: (userKey: string, tourId?: string) => void;
  setHydrated: (value: boolean) => void;
}

export const seenKey = (userKey: string, tourId: string) => `${userKey}:${tourId}`;

export const useTourStore = create<TourState>()(
  persist(
    (set, get) => ({
      activeTourId: null,
      adHoc: null,
      hydrated: false,
      seen: {},

      start: tourId => {
        if (get().activeTourId) return false;
        set({ activeTourId: tourId, adHoc: null });
        return true;
      },

      point: step => {
        // a real tour is someone's deliberate walkthrough — never interrupt it
        const active = get().activeTourId;
        if (active && active !== POINTER_TOUR_ID) return false;
        set({
          activeTourId: POINTER_TOUR_ID,
          adHoc: {
            id: POINTER_TOUR_ID,
            version: 1,
            route: '',
            title: step.title,
            description: step.body,
            steps: [step],
          },
        });
        return true;
      },

      stop: () => set({ activeTourId: null, adHoc: null }),

      markSeen: (userKey, tourId, version) =>
        set(s => ({ seen: { ...s.seen, [seenKey(userKey, tourId)]: version } })),

      resetSeen: (userKey, tourId) =>
        set(s => {
          const next = { ...s.seen };
          for (const key of Object.keys(next)) {
            const match = tourId ? key === seenKey(userKey, tourId) : key.startsWith(`${userKey}:`);
            if (match) delete next[key];
          }
          return { seen: next };
        }),

      setHydrated: value => set({ hydrated: value }),
    }),
    {
      name: TOUR_CONFIG.storageKey,
      version: TOUR_CONFIG.storageVersion,
      storage: createJSONStorage(() => localStorage),
      partialize: s => ({ seen: s.seen }),
      // Rehydrated manually in TourEngine to avoid SSR hydration mismatches.
      skipHydration: true,
    }
  )
);
