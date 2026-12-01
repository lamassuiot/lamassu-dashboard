'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

export const TENANT_OPTIONS = ['TENANT-PRUEBA', 'TENANT-PRUEBA2'] as const;
export type TenantId = (typeof TENANT_OPTIONS)[number];
export const DEFAULT_TENANT_ID: TenantId = TENANT_OPTIONS[0];
export const TENANT_STORAGE_KEY = 'lamassu.active-tenant';

export const isTenantId = (value: string): value is TenantId =>
  TENANT_OPTIONS.includes(value as TenantId);

const getStoredTenantId = (): TenantId => {
  if (typeof window === 'undefined') {
    return DEFAULT_TENANT_ID;
  }

  const storedTenantId = window.sessionStorage.getItem(TENANT_STORAGE_KEY);
  return storedTenantId && isTenantId(storedTenantId) ? storedTenantId : DEFAULT_TENANT_ID;
};

let activeTenantId: TenantId = getStoredTenantId();

export const getActiveTenantId = (): TenantId => activeTenantId;

export const setActiveTenantId = (tenantId: TenantId): void => {
  activeTenantId = tenantId;
  if (typeof window !== 'undefined') {
    window.sessionStorage.setItem(TENANT_STORAGE_KEY, tenantId);
  }
};

interface TenantContextValue {
  tenantId: TenantId;
  setTenantId: (tenantId: TenantId) => void;
}

const TenantContext = createContext<TenantContextValue | undefined>(undefined);

export const TenantProvider = ({ children }: { children: ReactNode }) => {
  const [tenantId, setTenantIdState] = useState<TenantId>(getActiveTenantId);

  const setTenantId = (nextTenantId: TenantId) => {
    setActiveTenantId(nextTenantId);
    setTenantIdState(nextTenantId);
  };

  return (
    <TenantContext.Provider value={{ tenantId, setTenantId }}>
      {children}
    </TenantContext.Provider>
  );
};

export const useTenant = (): TenantContextValue => {
  const context = useContext(TenantContext);
  if (!context) {
    throw new Error('useTenant must be used within a TenantProvider');
  }
  return context;
};
