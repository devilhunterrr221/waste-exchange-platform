import './index.css';

import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { DrawerProvider } from './context/DrawerContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { ViewProvider } from './context/ViewContext.jsx';

const queryClient = new QueryClient({
  // A 401 anywhere means the session ended, so drop the cached user and let route guards redirect.
  queryCache: new QueryCache({
    onError: (err, query) => {
      if (err.status === 401 && query.queryKey[0] !== 'me') queryClient.setQueryData(['me'], null);
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 5_000,
      retry: (failures, err) => (err.status === 0 || err.status >= 500) && failures < 2,
    },
  },
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <MotionConfig reducedMotion="user">
          <ToastProvider>
            <AuthProvider>
              <ViewProvider>
                <DrawerProvider>
                  <App />
                </DrawerProvider>
              </ViewProvider>
            </AuthProvider>
          </ToastProvider>
        </MotionConfig>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
