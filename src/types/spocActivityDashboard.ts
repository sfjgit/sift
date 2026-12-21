// File: spocActivityDashboard.ts
// Path: src/types/spocActivityDashboard.ts
// CASPA 📋 SPOC Activity dashboard — GET /spoc-activity

export interface SadRow {
  id: string;
  client_id: string;
  name: string;
  designation: string;
  email: string;
  phone: string;
  state: string;
  role: string;
  ss: string;
  ss_id: string | null;
  /** call status enum, YES_OLD / NO_OLD (CASPA's older Yes / No), or '' */
  cs: string;
  cgroup: 'positive' | 'followup' | 'unreached' | 'negative' | 'other' | 'none';
  handler_id: string;
  added_by: string;
  client_name: string;
  ccat: string;
  industry: string;
  csr_spent: string | null;
  sl: string;
  loc: string;
  dist: string | null;
  n_com: number;
  n_task: number;
  t_open: number;
  t_inprog: number;
  t_closed: number;
  n_mail: number;
  n_meet: number;
  n_calls: number;
  dev_names: string;
  last_activity: string | null;
}
interface Opt {
  id: string;
  label: string;
}
export interface ChangeRow {
  by: string;
  byId: string;
  dev: string;
  devName: string;
  total: number;
  st: Record<string, number>;
}
export interface SpocActivityDashboard {
  wide: boolean;
  isAdmin: boolean;
  cachedAt: string | null;
  cards: Record<
    | 'total'
    | 'with_act'
    | 'clients_spoc'
    | 'comments'
    | 't_open'
    | 't_inprog'
    | 't_closed'
    | 'emails'
    | 'meetings'
    | 'calls'
    | 'cs_set'
    | 'cs_positive'
    | 'cs_followup'
    | 'cs_unreached'
    | 'cs_negative'
    | 'cs_other',
    number
  >;
  clients: { total: number; withSpocs: number };
  lines: { sl: string; n: number }[];
  months: { m: string; n: number }[];
  callStatus: { cs: string; n: number }[];
  people: { name: string; n: number }[];
  changes: { n: number; rows: ChangeRow[]; total: Record<string, number>; spocsTotal: number };
  mails: { n: number; rows: { name: string; n: number; spocs: number; last: string | null }[] };
  emp: { id: string; name: string; cs: Record<string, number> }[];
  callback: { counts: Record<string, number>; rows: SadRow[] };
  options: {
    addedBy: Opt[];
    assignedSales: Opt[];
    salesStatus: Opt[];
    role: Opt[];
    clientCategory: Opt[];
    designation: string[];
    state: string[];
  };
  rows: SadRow[];
  total: number;
  page: number;
  pages: number;
  pageSize: number;
}
export interface SadClient {
  id: string;
  name: string;
  cat: string;
  ind: string;
  spocs: number;
  sales: string | null;
}
