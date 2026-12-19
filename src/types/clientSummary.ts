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
  | 'spocs'
  | 'withEmail'
  | 'withMobile'
  | 'withBoth'
  | 'campaigns'
  | 'whatsapp';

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
  };
  meta: { total: number; page: number; limit: number; pages: number };
}
