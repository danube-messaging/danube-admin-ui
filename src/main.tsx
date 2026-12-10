import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './app/queryClient';
import { router } from './app/routes';
import { ThemeModeProvider } from './app/ThemeModeProvider';
import { RefreshProvider } from './app/RefreshContext';
import { ToastProvider } from './components/common/ToastContext';

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <ThemeModeProvider>
        <QueryClientProvider client={queryClient}>
          <RefreshProvider>
            <ToastProvider>
              <RouterProvider router={router} />
            </ToastProvider>
          </RefreshProvider>
        </QueryClientProvider>
      </ThemeModeProvider>
    </StrictMode>
  );
}
