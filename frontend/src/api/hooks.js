import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client.js';

/* ---------- Queries ---------- */

export const useBrowseListings = (params) =>
  useQuery({
    queryKey: ['listings', params],
    queryFn: () => api.get('/listings', params),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000, // new surplus appears without a reload
  });

export const usePublicStats = () =>
  useQuery({ queryKey: ['stats'], queryFn: () => api.get('/stats'), staleTime: 60_000 });

export const useMyListings = (params) =>
  useQuery({
    queryKey: ['my-listings', params],
    queryFn: () => api.get('/listings/mine', params),
    placeholderData: keepPreviousData,
  });

export const useListing = (id) =>
  useQuery({ queryKey: ['listing', id], queryFn: () => api.get(`/listings/${id}`), enabled: Boolean(id) });

export const useReservations = (params) =>
  useQuery({
    queryKey: ['reservations', params],
    queryFn: () => api.get('/reservations', params),
    placeholderData: keepPreviousData,
  });

export const useReservation = (id) =>
  useQuery({ queryKey: ['reservation', id], queryFn: () => api.get(`/reservations/${id}`) });

export const useDashboard = (options = {}) =>
  useQuery({ queryKey: ['dashboard'], queryFn: () => api.get('/dashboard'), refetchInterval: 60_000, ...options });

/* ---------- Mutations ---------- */

// Any change can affect listings, requests and the overview, so refresh everything except the session.
function useAppMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' }),
  });
}

export const useSaveListing = (id) =>
  useAppMutation((body) => (id ? api.put(`/listings/${id}`, body) : api.post('/listings', body)));

export const useWithdrawListing = () =>
  useAppMutation(({ id, reason }) => api.post(`/listings/${id}/withdraw`, { reason }));

export const useRequestFood = () =>
  useAppMutation(({ listingId, ...body }) => api.post(`/listings/${listingId}/reservations`, body));

/** action: accept | decline | collect | cancel */
export const useReservationAction = () =>
  useAppMutation(({ id, action, body = {} }) => api.post(`/reservations/${id}/${action}`, body));
