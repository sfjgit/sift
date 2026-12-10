// File: SpocPicker.tsx
// Path: src/features/meetings/SpocPicker.tsx
//
// Find a person across every client you may see. A meeting is held WITH SOMEBODY — naming them
// is the one thing you always know — so this is the first field on a meeting, and the client
// comes from whoever you pick instead of being asked for separately.

'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useDebounce } from 'use-debounce';
import { Combobox } from '@/components/pickers/Combobox';
import { spocsApi } from '@/lib/api/endpoints';
import { fullName } from '@/lib/format';
import type { Spoc } from '@/types/crm';

export function SpocPicker({
  value,
  onChange,
  selectedLabel,
  /** only this client's people (a SPOC's or a client's own page) */
  clientId,
  id,
  disabled,
}: {
  value: string | null;
  /** the SPOC and the client they work at — the caller needs both */
  onChange: (spoc: Spoc | null) => void;
  selectedLabel?: string;
  clientId?: string;
  id?: string;
  disabled?: boolean;
}) {
  const [search, setSearch] = useState('');
  const [debounced] = useDebounce(search, 250);

  const { data, isFetching } = useQuery({
    queryKey: ['spoc-options', debounced, clientId ?? 'all'],
    queryFn: () =>
      spocsApi.list({
        search: debounced || undefined,
        clientId,
        limit: 20,
        page: 1,
        sortBy: 'firstName',
        sortDir: 'asc',
      }),
    staleTime: 60_000,
  });

  const rows = useMemo(() => (data?.data ?? []) as Spoc[], [data]);
  const options = useMemo(
    () =>
      rows.map(s => ({
        value: s.id,
        label: fullName(s),
        // the client is the point: it is what gets filled in for you
        hint: [s.designation, clientId ? null : s.client?.name].filter(Boolean).join(' · '),
      })),
    [rows, clientId]
  );

  return (
    <Combobox
      id={id}
      value={value}
      options={options}
      onSearch={setSearch}
      loading={isFetching && !options.length}
      selectedLabel={selectedLabel}
      disabled={disabled}
      clearable
      placeholder="Search a person…"
      searchPlaceholder="Name, email or client…"
      emptyText={debounced ? 'Nobody matches' : 'Type a name'}
      onChange={v => onChange(v ? (rows.find(s => s.id === v) ?? null) : null)}
    />
  );
}
