import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo } from 'react';
import { api } from '../api/client.js';

const AuthContext = createContext(null);

const fetchSession = () => api.get('/auth/me').then((d) => d.user);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const { data: user, isPending } = useQuery({
    queryKey: ['me'],
    queryFn: fetchSession,
    staleTime: Infinity,
    retry: false,
  });

  const startSession = useCallback(
    (nextUser) => {
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
      queryClient.setQueryData(['me'], nextUser);
      return nextUser;
    },
    [queryClient],
  );

  const value = useMemo(
    () => ({
      user: user ?? null,
      isLoading: isPending,
      hasRole: (role) => Boolean(user?.roles?.includes(role)),
      login: (credentials) => api.post('/auth/login', credentials).then((d) => startSession(d.user)),
      register: (profile) => api.post('/auth/register', profile).then((d) => startSession(d.user)),
      updateProfile: (profile) =>
        api.put('/auth/me', profile).then((d) => {
          queryClient.setQueryData(['me'], d.user);
          queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
          return d.user;
        }),
      changePassword: (body) => api.post('/auth/password', body),
      logout: async () => {
        await api.post('/auth/logout').catch(() => {});
        queryClient.clear();
        queryClient.setQueryData(['me'], null);
      },
    }),
    [user, isPending, queryClient, startSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
