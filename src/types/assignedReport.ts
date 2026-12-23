// CASPA 🧭 Assigned Report (Sales Person × Client Category × Developer)
export interface AssignedClient {
  id: string;
  caspaId: number | null;
  name: string;
  cat: string;
  sales: string[];
  devs: string[];
  spocs: number;
  email: number;
  mobile: number;
  both: number;
}
export interface AssignedReport {
  clients: AssignedClient[];
  names: Record<string, string>;
  /** non-admin: only their own Developer rows */
  devOnlyMe: boolean;
}
export type AssignedKind = 'all' | 'email' | 'mobile' | 'both' | 'dist';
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
