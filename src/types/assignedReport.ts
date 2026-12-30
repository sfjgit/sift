// CASPA 🧭 Assigned Report (Sales Person × Client Category × Developer)
export interface AssignedFigures {
  clients: number;
  spocs: number;
  email: number;
  mobile: number;
  both: number;
}
export interface AssignedGroup extends AssignedFigures {
  /** user ids; "0" = nobody */
  sid: string;
  cat: string;
  did: string;
}
export interface AssignedReport {
  groups: AssignedGroup[];
  /** each client once */
  total: AssignedFigures;
  names: Record<string, string>;
  /** non-admin: only their own Developer rows */
  devOnlyMe: boolean;
}
/** which clients a number stands for: people ("0" = nobody) and category labels, or one client; absent = any */
export interface AssignedPick {
  sid?: string[];
  cat?: string[];
  did?: string[];
  clientId?: string;
}
export interface AssignedPage extends AssignedPick {
  search?: string;
  page: number;
  limit: number;
}
export interface AssignedClient extends Omit<AssignedFigures, 'clients'> {
  id: string;
  caspaId: number | null;
  name: string;
  cat: string;
  /** names */
  sales: string[];
  devs: string[];
}
export type AssignedKind = 'all' | 'email' | 'mobile' | 'both';
export interface AssignedSpoc {
  id: string;
  caspaId: number | null;
  name: string;
  designation: string | null;
  email: string | null;
  phone: string | null;
  state: string | null;
  distanceKm: number | null;
  client: { id: string; caspaId: number | null; name: string; cat: string | null };
}
