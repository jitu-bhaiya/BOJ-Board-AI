/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '../types/index';
import { api, removeStoredToken } from '../services/api';

interface SignupInput {
  name: string;
  email?: string;
  phone?: string;
  password: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (identifier: string, pass: string) => Promise<void>;
  signup: (payload: SignupInput) => Promise<void>;
  logout: () => Promise<void>;
  demoLogin: (role?: 'alex' | 'sara') => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadUser() {
      try {
        const { user } = await api.getCurrentUser();
        setUser(user);
      } catch {
        removeStoredToken();
      } finally {
        setLoading(false);
      }
    }
    loadUser();
  }, []);

  const login = async (identifier: string, pass: string) => {
    const res = await api.login(identifier, pass);
    setUser(res.user);
  };

  const signup = async (payload: SignupInput) => {
    const res = await api.signup(payload);
    setUser(res.user);
  };

  const logout = async () => {
    await api.logout();
    setUser(null);
  };

  const demoLogin = async (role: 'alex' | 'sara' = 'alex') => {
    const identifier = role === 'alex' ? 'alex@nexusboard.ai' : 'sara@nexusboard.ai';
    await login(identifier, 'demo1234');
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout, demoLogin }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
