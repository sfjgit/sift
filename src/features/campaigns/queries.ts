// File: queries.ts
// Path: src/features/campaigns/queries.ts

'use client';

import { useQuery } from '@tanstack/react-query';
import { useAction } from '@/hooks/useResource';
import { campaignsApi } from '@/lib/api/endpoints';
import type { ListParams } from '@/types/api';
import type { CampaignInput } from '@/types/campaigns';

export const campaignKeys = {
  all: ['campaigns'] as const,
  list: (p?: ListParams) => ['campaigns', 'list', p ?? {}] as const,
  one: (id: string) => ['campaigns', 'one', id] as const,
};

export const useCampaigns = (params: ListParams) =>
  useQuery({ queryKey: campaignKeys.list(params), queryFn: () => campaignsApi.list(params) });

export const useCampaign = (id?: string | null) =>
  useQuery({
    queryKey: campaignKeys.one(id ?? ''),
    queryFn: () => campaignsApi.get(id!),
    enabled: !!id,
  });

export const useCreateCampaign = () =>
  useAction((body: CampaignInput) => campaignsApi.create(body), {
    invalidate: [campaignKeys.all],
  });
