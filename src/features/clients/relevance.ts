// File: relevance.ts
// Path: src/features/clients/relevance.ts
//
// What applies to ONE client record (25 Dec 2026) — the record-level half of "show only what
// is relevant". The list-level half (which columns a business unit + service line view shows)
// is businessViews.ts.
//
// The flags are kept by the database (hasCompany / isCsr / isGovt / isInstitution) next to
// entityType. The rule comes from the data: CSR spend is a company thing (Companies Act s.135)
// — 0 of 38,893 government bodies and institutions have a CSR figure — so a university's
// profile has no CSR pages, and a ministry's none either, unless it actually holds CSR data.
// Anything that HAS data always shows: relevance hides empty boxes, never facts.

import type { ClientDetail } from '@/types/crm';

type Flags = Pick<
  ClientDetail,
  'entityType' | 'hasCompany' | 'isCsr' | 'isGovt' | 'isInstitution' | 'govt' | 'institution'
> &
  Partial<Pick<ClientDetail, 'csrFinancials' | 'csrPrograms'>>;

export interface ClientRelevance {
  /** company facts: CIN, industry, category, head count, ownership */
  company: boolean;
  /** CSR profile, CSR figures, CSR programmes, CSR attachments */
  csr: boolean;
  govt: boolean;
  institution: boolean;
  /** "Company profile" / "Government body profile" / "Institution profile" */
  profileTitle: string;
}

export function clientRelevance(c: Flags): ClientRelevance {
  const company = c.entityType === 'COMPANY' || c.hasCompany;
  const govt = c.entityType === 'GOVERNMENT' || c.isGovt || !!c.govt;
  const institution = c.entityType === 'INSTITUTION' || c.isInstitution || !!c.institution;
  const hasCsrData = c.isCsr || !!c.csrFinancials?.length || !!c.csrPrograms?.length;
  return {
    company,
    // by TYPE, not by hasCompany: 98 government bodies carry a registration row and 1 of them
    // has any CSR data — that one shows it through hasCsrData
    csr: c.entityType === 'COMPANY' || hasCsrData,
    govt,
    institution,
    profileTitle:
      c.entityType === 'INSTITUTION'
        ? 'Institution profile'
        : c.entityType === 'GOVERNMENT'
          ? 'Government body profile'
          : 'Company profile',
  };
}
