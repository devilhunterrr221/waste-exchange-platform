import { Suspense, createContext, lazy, useCallback, useContext, useMemo, useState } from 'react';
import { useAuth } from './AuthContext.jsx';

// Loaded on first use: the listing drawer pulls in the map library.
const ListingDrawer = lazy(() => import('../components/drawers/ListingDrawer.jsx').then((m) => ({ default: m.ListingDrawer })));
const ClaimDrawer = lazy(() => import('../components/drawers/ClaimDrawer.jsx').then((m) => ({ default: m.ClaimDrawer })));
const CourierDrawer = lazy(() => import('../components/drawers/CourierDrawer.jsx').then((m) => ({ default: m.CourierDrawer })));

/**
 * Opens the slide-over drawers (list surplus food, claim & assign, add courier) from anywhere.
 * Each open gets a fresh key so the form starts clean; closing keeps the key so the exit animation plays.
 */
const DrawerContext = createContext(null);

export function DrawerProvider({ children }) {
  const { user } = useAuth();
  const [state, setState] = useState({ type: null, open: false, key: 0, props: {} });

  const openDrawer = useCallback((type, props = {}) => setState((s) => ({ type, open: true, key: s.key + 1, props })), []);
  const close = useCallback(() => setState((s) => ({ ...s, open: false })), []);

  const api = useMemo(
    () => ({
      openListing: (props) => openDrawer('listing', props),
      openClaim: (listingId) => openDrawer('claim', { listingId }),
      openCourier: () => openDrawer('courier'),
      close,
    }),
    [openDrawer, close],
  );

  const shown = (type) => state.type === type;
  return (
    <DrawerContext.Provider value={api}>
      {children}
      <Suspense fallback={null}>
        {user && shown('listing') && <ListingDrawer key={state.key} open={state.open} onClose={close} {...state.props} />}
        {user && shown('claim') && <ClaimDrawer key={state.key} open={state.open} onClose={close} onAddCourier={api.openCourier} {...state.props} />}
        {user && shown('courier') && <CourierDrawer key={state.key} open={state.open} onClose={close} />}
      </Suspense>
    </DrawerContext.Provider>
  );
}

export const useDrawers = () => useContext(DrawerContext);
