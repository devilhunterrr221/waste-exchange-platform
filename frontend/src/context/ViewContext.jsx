import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useAuth } from './AuthContext.jsx';

/**
 * The active role view: "donor" (Donor View) or "receiver" (NGO Dispatch Hub).
 * Accounts with both roles switch with the pill in the command bar; the choice is remembered per account.
 */
const ViewContext = createContext(null);

const storageKey = (userId) => `spareplate:view:${userId}`;

function readStored(userId) {
  try {
    return window.localStorage.getItem(storageKey(userId));
  } catch {
    return null;
  }
}

export function ViewProvider({ children }) {
  const { user } = useAuth();
  const [chosen, setChosen] = useState({});

  const roles = user?.roles ?? [];
  const preferred = user ? (chosen[user.id] ?? readStored(user.id)) : null;
  const view = roles.includes(preferred) ? preferred : (roles[0] ?? null);

  const setView = useCallback(
    (next) => {
      if (!user || !user.roles.includes(next)) return;
      setChosen((c) => ({ ...c, [user.id]: next }));
      try {
        window.localStorage.setItem(storageKey(user.id), next);
      } catch {
        /* the choice just won't persist */
      }
    },
    [user],
  );

  const value = useMemo(
    () => ({ view, setView, canSwitch: roles.length > 1, isDonorView: view === 'donor', isNgoView: view === 'receiver' }),
    [view, setView, roles.length],
  );
  return <ViewContext.Provider value={value}>{children}</ViewContext.Provider>;
}

export const useView = () => useContext(ViewContext);
