// File: spocRelease.ts
// Path: src/types/spocRelease.ts
//
// SPOC release / takeover requests — CASPA approve_spocs.php.

import type { Person } from './api';

export type SpocReleaseKind = 'RELEASE' | 'TAKEOVER';
export type SpocReleaseStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface SpocReleaseRequest {
  id: string;
  kind: SpocReleaseKind;
  reason: string;
  status: SpocReleaseStatus;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
  requestedBy: Person;
  currentOwner: Person;
  decidedBy: Person | null;
  spoc: {
    id: string;
    firstName: string;
    lastName: string | null;
    designation: string | null;
    source: { label: string } | null;
    client: { id: string; name: string };
  };
}
