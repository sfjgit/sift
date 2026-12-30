// CASPA programmes (tbl_csr.skilling_programs / placement_programs) + the CSR Spent list.

export type ProgrammeKey = 'skilling' | 'placement';
export type ProgrammeEntry = Record<string, string>;

export interface ClientProgrammes {
  id: string;
  name: string;
  skilling: ProgrammeEntry[];
  placement: ProgrammeEntry[];
}

export interface ProgrammeClient {
  id: string;
  caspaId: number | null;
  name: string;
  industry: string | null;
  category: string | null;
  state: string | null;
  spocs: number;
  entryCount: number;
  /** the first few, cut to what a list row shows; all of them: GET /clients/:id/programmes */
  entries: ProgrammeEntry[];
}

export interface ProgrammeClients {
  clients: ProgrammeClient[];
  counts: { has: number; no: number; all: number };
}

export interface CsrSpentClient {
  id: string;
  caspaId: number | null;
  name: string;
  sales: string[];
  fy: string;
  amount: number;
}

export interface CsrSpentList {
  clients: CsrSpentClient[];
  /** "latest" or the FYs picked in the CSR FY filter */
  fy: string;
  total: number;
  /** clients behind the filtered SPOCs (with or without a figure) */
  inView: number;
}

/** CASPA's column order; columns with no data in the shown rows are hidden */
export const SKILLING_COLS: [string, string][] = [
  ['fy', 'FY'],
  ['program', 'Program'],
  ['dev_sector', 'Development sector'],
  ['csr_sub_dev_sector', 'Sub-sector'],
  ['sdg', 'SDG'],
  ['csr_state', 'State'],
  ['csr_district', 'District'],
  ['locations', 'Locations'],
  ['budget', 'Budget'],
  ['beneficiaries', 'Beneficiaries'],
];
export const PLACEMENT_COLS: [string, string][] = [
  ['job_title', 'Job title'],
  ['job_type', 'Job type'],
  ['location', 'Location'],
  ['experience', 'Experience'],
  ['vendor_name', 'Vendor'],
  ['competitor', 'Competitor'],
  ['added_by', 'Added by'],
  ['added_at', 'Added at'],
];
