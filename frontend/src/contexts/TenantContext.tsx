import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '@services/api';
import { Tenant } from '@types';

interface TenantContextType {
  tenant: Tenant | null;
  isLoading: boolean;
  refreshTenant: () => Promise<void>;
  switchTenant: (tenantId: string) => Promise<void>;
}

const TenantContext = createContext<TenantContextType | null>(null);

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshTenant = useCallback(async () => {
    const tenantId = localStorage.getItem('tenantId');
    if (!tenantId) {
      setIsLoading(false);
      return;
    }
    try {
      const data = await api.get<Tenant>(`/tenants/${tenantId}`);
      setTenant(data);
    } catch {
      setTenant(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const switchTenant = async (tenantId: string) => {
    localStorage.setItem('tenantId', tenantId);
    await refreshTenant();
    window.location.reload();
  };

  useEffect(() => {
    refreshTenant();
  }, [refreshTenant]);

  return (
    <TenantContext.Provider value={{ tenant, isLoading, refreshTenant, switchTenant }}>
      {children}
    </TenantContext.Provider>
  );
}

export function useTenant() {
  const context = useContext(TenantContext);
  if (!context) throw new Error('useTenant must be used within TenantProvider');
  return context;
}