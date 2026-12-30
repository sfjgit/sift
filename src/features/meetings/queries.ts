// File: queries.ts
// Path: src/features/meetings/queries.ts
//
// The meeting record, its files and the lead's decision — the same API the phone app has used
// since 19 Nov 2026. The web was booking meetings as bare tasks and never reading any of this.

'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAction } from '@/hooks/useResource';
import { keyAccountsApi, meetingsApi } from '@/lib/api/endpoints';
import type { ListParams } from '@/types/api';
import type { MeetingFileKind, MeetingInput } from '@/types/meetings';

export const meetingKeys = {
  all: ['meetings'] as const,
  list: (params?: ListParams) => ['meetings', 'list', params ?? {}] as const,
  stats: (params?: ListParams) => ['meetings', 'stats', params ?? {}] as const,
  one: (clientId: string, taskId: string) => ['meetings', 'one', clientId, taskId] as const,
};
export const keyAccountKeys = {
  all: ['key-accounts'] as const,
  list: (of: 'clients' | 'spocs', params?: ListParams) =>
    ['key-accounts', of, params ?? {}] as const,
  stats: (params?: ListParams) => ['key-accounts', 'stats', params ?? {}] as const,
  analytics: (params?: ListParams) => ['key-accounts', 'analytics', params ?? {}] as const,
};

/** one meeting + this tenant's pick lists + whether I may approve it */
export const useMeeting = (clientId?: string | null, taskId?: string | null) =>
  useQuery({
    queryKey: meetingKeys.one(clientId ?? '', taskId ?? ''),
    queryFn: () => meetingsApi.get(clientId!, taskId!),
    enabled: !!clientId && !!taskId,
  });

/** the pick lists on their own, for a meeting that does not exist yet */
export const useMeetingOptions = () =>
  useQuery({
    queryKey: ['meetings', 'options'],
    queryFn: () => meetingsApi.options(),
    staleTime: 10 * 60_000,
  });

/** book it and fill it in with one save — no bare task left behind if you stop half way */
export function useCreateMeeting() {
  return useAction(
    ({
      _ai,
      ...body
    }: MeetingInput & {
      title: string;
      spocId?: string | null;
      clientId?: string;
      _ai?: boolean;
    }) => meetingsApi.create(body, { ai: _ai }),
    { invalidate: [meetingKeys.all, keyAccountKeys.all, ['work-tasks'], ['client-activity']] }
  );
}

export const useMeetingList = (params: ListParams, enabled = true) =>
  useQuery({
    queryKey: meetingKeys.list(params),
    queryFn: () => meetingsApi.list(params),
    enabled,
  });

export const useMeetingStats = (params: ListParams) =>
  useQuery({ queryKey: meetingKeys.stats(params), queryFn: () => meetingsApi.stats(params) });

export const useKeyAccountStats = (params: ListParams) =>
  useQuery({ queryKey: keyAccountKeys.stats(params), queryFn: () => keyAccountsApi.stats(params) });

export const useKeyAccountAnalytics = (params: ListParams) =>
  useQuery({
    queryKey: keyAccountKeys.analytics(params),
    queryFn: () => keyAccountsApi.analytics(params),
  });

/** everything a saved meeting touches: itself, the client's work list, the Meetings page */
const touched = (clientId: string, taskId: string) => [
  meetingKeys.one(clientId, taskId),
  meetingKeys.all,
  keyAccountKeys.all,
  ['work-tasks', clientId] as const,
  ['client-activity', clientId] as const,
];

export function useSaveMeeting(clientId: string, taskId: string) {
  return useAction((body: MeetingInput) => meetingsApi.save(clientId, taskId, body), {
    invalidate: touched(clientId, taskId),
  });
}

export function useDecideMeeting(clientId: string, taskId: string) {
  return useAction(
    ({ decision, note }: { decision: 'APPROVED' | 'REJECTED'; note?: string }) =>
      meetingsApi.decide(clientId, taskId, decision, note),
    {
      success: (_r, v) =>
        v.decision === 'APPROVED' ? 'Meeting approved' : 'Sent back to the owner',
      invalidate: touched(clientId, taskId),
    }
  );
}

export function useMeetingFiles(clientId: string, taskId: string) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: meetingKeys.one(clientId, taskId) });

  const upload = useAction(
    ({ kind, file }: { kind: MeetingFileKind; file: File }) =>
      meetingsApi.uploadFile(clientId, taskId, kind, file),
    { success: 'File uploaded', onSuccess: refresh }
  );
  const remove = useAction((fileId: string) => meetingsApi.deleteFile(clientId, taskId, fileId), {
    success: 'File removed',
    onSuccess: refresh,
  });

  /** signed URL, good for 15 minutes */
  const open = async (fileId: string) => {
    try {
      const { url } = await meetingsApi.fileUrl(clientId, taskId, fileId);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      toast.error('Could not open that file');
    }
  };

  return { upload, remove, open };
}
