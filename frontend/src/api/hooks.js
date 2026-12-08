import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client.js';

// Operational screens poll so claims, acceptances and courier moves made by others show up quickly.
const LIVE_MS = 10_000;

/* ---------- Queries ---------- */

export const useFeed = (params, options = {}) =>
  useQuery({
    queryKey: ['listings', params],
    queryFn: () => api.get('/listings', params),
    placeholderData: keepPreviousData,
    refetchInterval: LIVE_MS,
    ...options,
  });

export const useMyListings = (params) =>
  useQuery({
    queryKey: ['my-listings', params],
    queryFn: () => api.get('/listings/mine', params),
    placeholderData: keepPreviousData,
  });

export const useListing = (id) =>
  useQuery({ queryKey: ['listing', id], queryFn: () => api.get(`/listings/${id}`), enabled: Boolean(id) });

export const useClaims = (params) =>
  useQuery({
    queryKey: ['reservations', params],
    queryFn: () => api.get('/reservations', params),
    placeholderData: keepPreviousData,
  });

export const useClaim = (id) => useQuery({ queryKey: ['reservation', id], queryFn: () => api.get(`/reservations/${id}`) });

export const useConsole = (view, options = {}) =>
  useQuery({
    queryKey: ['console', view],
    queryFn: () => api.get('/dashboard', { as: view }),
    refetchInterval: LIVE_MS,
    enabled: Boolean(view),
    ...options,
  });

export const useFleet = (options = {}) =>
  useQuery({ queryKey: ['fleet'], queryFn: () => api.get('/fleet'), refetchInterval: LIVE_MS, ...options });

export const usePublicStats = () => useQuery({ queryKey: ['stats'], queryFn: () => api.get('/stats'), staleTime: 60_000 });

/* ---------- Mutations ---------- */

// Any change can affect batches, claims, the fleet and the console, so refresh everything except the session.
function useAppMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' }),
  });
}

export const useSaveListing = (id) =>
  useAppMutation((body) => (id ? api.put(`/listings/${id}`, body) : api.post('/listings', body)));

export const useWithdrawListing = () => useAppMutation(({ id, reason }) => api.post(`/listings/${id}/withdraw`, { reason }));

export const useClaimBatch = () => useAppMutation(({ listingId, ...body }) => api.post(`/listings/${listingId}/reservations`, body));

/** action: accept | decline | collect | cancel | assign | temperature | deliver */
export const useClaimAction = () =>
  useAppMutation(({ id, action, body = {} }) => api.post(`/reservations/${id}/${action}`, body));

export const useAddCourier = () => useAppMutation((body) => api.post('/fleet', body));

export const useSetCourierDuty = () => useAppMutation(({ id, onDuty }) => api.patch(`/fleet/${id}`, { onDuty }));
