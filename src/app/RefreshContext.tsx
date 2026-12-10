/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useCallback, useContext, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

export type RefreshIntervalOption = 5000 | 15000 | 30000 | 0;

interface RefreshContextValue {
  refreshIntervalMs: RefreshIntervalOption;
  setRefreshIntervalMs: (ms: RefreshIntervalOption) => void;
  refreshNow: () => void;
}

const STORAGE_KEY = 'danube.refreshIntervalMs';

const RefreshContext = createContext<RefreshContextValue | undefined>(undefined);

function readInitialInterval(): RefreshIntervalOption {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = Number(raw);
    if (parsed === 0 || parsed === 5000 || parsed === 15000 || parsed === 30000) {
      return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return 5000;
}

export const RefreshProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const [refreshIntervalMs, setIntervalState] = useState<RefreshIntervalOption>(readInitialInterval);

  const setRefreshIntervalMs = useCallback((ms: RefreshIntervalOption) => {
    setIntervalState(ms);
    try {
      localStorage.setItem(STORAGE_KEY, String(ms));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const refreshNow = useCallback(() => {
    void queryClient.invalidateQueries();
  }, [queryClient]);

  return (
    <RefreshContext.Provider value={{ refreshIntervalMs, setRefreshIntervalMs, refreshNow }}>
      {children}
    </RefreshContext.Provider>
  );
};

export const useRefresh = () => {
  const ctx = useContext(RefreshContext);
  if (!ctx) {
    throw new Error('useRefresh must be used within RefreshProvider');
  }
  return ctx;
};

