// File: types.ts
// Path: src/content/manual/types.ts
//
// The user manual (/manual): one entry per screen — what it is, when to use it, how to do the
// main jobs, and what every button / control does. `perm` on a control is the permission that
// shows it (the same key the page checks with can()), so the manual can tell each reader
// "you can" or "you can't — ask your admin". Keep entries in step with the page code.

import type { PermissionKey } from '@/config/permissions';

export interface ManualControl {
  /** the button / tab / field as it reads on screen, e.g. "+ Add SPOC", "Filters", "Everyone" */
  label: string;
  /** what clicking / using it does, in plain words */
  does: string;
  /** the control only shows (or only works) with this permission */
  perm?: PermissionKey;
  /** shows with any one of these */
  anyPerm?: PermissionKey[];
  /** super admins only */
  superAdmin?: boolean;
}

export interface ManualHowTo {
  /** the job, e.g. "Find every SPOC in one country" */
  task: string;
  /** numbered steps, each one short */
  steps: string[];
  perm?: PermissionKey;
}

export interface ManualPage {
  /** the page path as in the sidebar ("/clients", "/clients/[id]", "*" = on every page) */
  route: string;
  title: string;
  /** sidebar group, e.g. "Accounts" */
  group: string;
  /** one sentence: what this page is */
  what: string;
  /** who uses it and when, one or two sentences */
  when: string;
  /** the main jobs on this page, step by step */
  howTo: ManualHowTo[];
  /** every button, tab, switch and filter on the page, top to bottom */
  controls: ManualControl[];
  /** short good-practice notes and gotchas */
  tips?: string[];
  /** a page that needs a permission to open (copied from navigation when it has one) */
  perm?: PermissionKey;
  anyPerm?: PermissionKey[];
  superAdmin?: boolean;
  /** tour id in src/features/tour/tours/catalog.ts, when the page has a tour */
  tourId?: string;
}
