import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../lib/api';
import type { ServiceStatusPayload, User, UserRole } from '../types';

interface MentorInfo {
  id: string;
  fullName: string;
  email: string;
  department: string;
}

interface AuthContextValue {
  user: User | null;
  mentor: MentorInfo | null;
  systemStatus: ServiceStatusPayload | null;
  loading: boolean;
  login: (email: string, password: string, role?: UserRole) => Promise<User>;
  register: (payload: Record<string, unknown>) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [mentor, setMentor] = useState<MentorInfo | null>(null);
  const [systemStatus, setSystemStatus] = useState<ServiceStatusPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSystemStatus = useCallback(async () => {
    try {
      const status = await apiRequest<ServiceStatusPayload>('/system/status', { auth: false });
      setSystemStatus(status);
    } catch {
      // Backend may be starting up
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setMentor(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<{
        user: User;
        mentor: MentorInfo | null;
        systemStatus: ServiceStatusPayload;
      }>('/auth/me');
      setUser(data.user);
      setMentor(data.mentor);
      setSystemStatus(data.systemStatus);
    } catch {
      setStoredToken(null);
      setUser(null);
      setMentor(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSystemStatus();
    refreshUser();
  }, [loadSystemStatus, refreshUser]);

  const login = async (email: string, password: string, role?: UserRole) => {
    const data = await apiRequest<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email, password, role }),
    });
    setStoredToken(data.token);
    await refreshUser();
    return data.user;
  };

  const register = async (payload: Record<string, unknown>) => {
    const data = await apiRequest<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      auth: false,
      body: JSON.stringify(payload),
    });
    setStoredToken(data.token);
    await refreshUser();
    return data.user;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setMentor(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, mentor, systemStatus, loading, login, register, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
