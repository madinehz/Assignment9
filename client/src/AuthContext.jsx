import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authApi from './api/auth.js';
import { setAuthToken, setUnauthorizedHandler } from './api/request.js';

const STORAGE_KEY = 'readingList.session';

const AuthContext = createContext(null);

function readStoredSession() {
  try {
    const session = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (typeof session?.token === 'string' && session.user && typeof session.user === 'object') {
      return session;
    }
  } catch {
    return null;
  }
  return null;
}

const storedSession = readStoredSession();
setAuthToken(storedSession?.token ?? null);

function saveSession(session) {
  setAuthToken(session?.token ?? null);
  try {
    if (session) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    return;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(storedSession);
  const [notice, setNotice] = useState(null);

  const logout = useCallback((message = null) => {
    saveSession(null);
    setSession(null);
    setNotice(message);
  }, []);

  const login = useCallback(async (email, password) => {
    const { token, user } = await authApi.login(email, password);
    const next = { token, user };
    saveSession(next);
    setSession(next);
    setNotice(null);
    return user;
  }, []);

  const register = useCallback(
    async (email, password) => {
      await authApi.register(email, password);
      return login(email, password);
    },
    [login],
  );

  const clearNotice = useCallback(() => setNotice(null), []);

  useEffect(() => {
    setUnauthorizedHandler(() => logout('Your session has expired. Please log in again.'));
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      login,
      register,
      logout,
      notice,
      clearNotice,
    }),
    [session, login, register, logout, notice, clearNotice],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}