/** CASPA "Summary": the filtered SPOC slice grouped by client (GET /spocs/client-summary) */
export interface ClientSummaryRow {
  id: string;
  caspaId: number | null;
  name: string;
  sales: string[];
  state: string | null;
  baseLocation: string | null;
  industry: string | null;
  category: string | null;
  csrSpentRs: number | null;
  authorisedCapitalRs: number | null;
  authorisedCategory: string | null;
  itExpenses: string | null;
  skilling: number;
  placement: number;
  spocs: number;
  withEmail: number;
  withMobile: number;
  withBoth: number;
  campaigns: number;
  whatsapp: number;
}

export type ClientSummarySort =
  | 'clientId'
  | 'sales'
  | 'state'
  | 'baseLocation'
  | 'clientName'
  | 'industry'
  | 'category'
  | 'authorisedCapital'
  | 'itExpenses'
  | 'spocs'
  | 'withEmail'
  | 'withMobile'
  | 'withBoth'
  | 'campaigns'
  | 'whatsapp'
  | 'skilling'
  | 'placement';

export interface ClientSummary {
  rows: ClientSummaryRow[];
  totals: {
    clients: number;
    spocs: number;
    withEmail: number;
    withMobile: number;
    withBoth: number;
    campaigns: number;
    whatsapp: number;
    skilling: number;
    placement: number;
  };
  /** a column shows only when sift has data behind it (as CASPA does) */
  available: { itExpenses: boolean; skilling: boolean; placement: boolean };
  meta: { total: number; page: number; limit: number; pages: number };
}

/** one row of a CASPA breakdown card (GET /spocs/breakdown) */
export interface BreakdownRow {
  key: string;
  label: string;
  spocs: number;
  clients: number;
  /** clients with a SPOC in an email campaign */
  campC: number;
  /** SPOCs in an email campaign */
  campS: number;
  /** SPOCs a WhatsApp went out to */
  wa: number;
}
