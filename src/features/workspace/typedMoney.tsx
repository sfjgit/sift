// File: typedMoney.tsx
// Path: src/features/workspace/typedMoney.tsx

import { fmtInr } from '@/lib/format';

const dash = <span className="text-muted-foreground">—</span>;

/** CASPA capFmt: these two were typed as text there, some with units; a bare number reads ₹2,535.2 Cr */
export const typedMoney = (raw: string | null | undefined) => {
  const t = (raw ?? '').trim();
  if (!t || ['-', 'na', 'n/a', 'null', '0'].includes(t.toLowerCase())) return dash;
  const n = Number(t.replace(/[,₹\s]/g, ''));
  if (!Number.isFinite(n) || n <= 0) return <span>{t}</span>;
  const r = (x: number) => (Math.round(x * 100) / 100).toLocaleString('en-IN');
  return (
    <span title={fmtInr(n)}>
      {n >= 1e7 ? `₹${r(n / 1e7)} Cr` : n >= 1e5 ? `₹${r(n / 1e5)} L` : fmtInr(n)}
    </span>
  );
};
