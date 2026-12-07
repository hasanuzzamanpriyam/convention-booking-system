import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '@services/api';
import { User, Session } from '@types';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

interface RegisterData {
  email: string;
  password: string;
  name: string;
  tenantName: string;
  tenantSlug: string;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const data = await api.get<{ user: User; session: Session }>('/auth/me');
      setUser(data.user);
      setSession(data.session);
    } catch {
      setUser(null);
      setSession(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const login = async (email: string, password: string) => {
    const data = await api.post<{ user: User; session: Session }>('/auth/sign-in', { email, password });
    setUser(data.user);
    setSession(data.session);
    localStorage.setItem('tenantId', data.user.tenantId);
  };

  const register = async (data: RegisterData) => {
    const result = await api.post<{ user: User; session: Session }>('/auth/sign-up', {
      email: data.email,
      password: data.password,
      name: data.name,
      tenantName: data.tenantName,
      tenantSlug: data.tenantSlug,
    });
    setUser(result.user);
    setSession(result.session);
    localStorage.setItem('tenantId', result.user.tenantId);
  };

  const logout = async () => {
    await api.post('/auth/sign-out');
    setUser(null);
    setSession(null);
    localStorage.removeItem('tenantId');
  };

  return (
    <AuthContext.Provider value={{ user, session, isAuthenticated: !!user, isLoading, login, register, logout, refreshSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}