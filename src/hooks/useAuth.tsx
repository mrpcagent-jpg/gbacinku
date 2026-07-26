import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { api } from '../services/api1.ts';

type User = {
  id: string;
  uid?: string;
  email?: string | null;
  role?: string;
  displayName?: string | null;
  phone?: string;
} | null;

type AuthUser = {
  id: string;
  uid?: string;
  email?: string | null;
  role?: string;
  displayName?: string | null;
  phone?: string;
};

type AuthContextValue = {
  user: User;
  setUser: (u: User) => void;
  login: (email: string, password: string) => Promise<AuthUser | null>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  setUser: () => {},
  login: async () => null,
  logout: async () => {},
});

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User>(null);

  useEffect(() => {
    const storedUser = globalThis?.localStorage?.getItem?.('gbacinku_user');
    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        globalThis?.localStorage?.removeItem?.('gbacinku_user');
      }
    }

    api.checkConnection().catch(() => {
      // connection status is already logged by the API layer
    });
  }, []);

  const login = async (email: string, password: string) => {
    const result = await api.login(email, password);
    const normalizedRole = (result?.role || result?.user?.role || 'farmer').toString().toLowerCase();
    const nextUser: AuthUser = {
      id: result?.id || result?.user?.id || email,
      email,
      role: ['admin', 'agent', 'farmer'].includes(normalizedRole) ? normalizedRole : 'farmer',
      displayName: result?.displayName || result?.user?.displayName || email,
    };
    setUser(nextUser);
    globalThis?.localStorage?.setItem?.('gbacinku_user', JSON.stringify(nextUser));
    return nextUser;
  };

  const logout = async () => {
    setUser(null);
    globalThis?.localStorage?.removeItem?.('gbacinku_user');
  };

  return (
    <AuthContext.Provider value={{ user, setUser, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
