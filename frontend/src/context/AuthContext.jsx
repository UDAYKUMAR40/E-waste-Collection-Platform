import { createContext, useContext, useMemo, useState } from 'react';
import { TOKEN_KEY } from '../api/client';
import { authService } from '../services';

// Holds the logged-in user for the whole app.
const AuthContext = createContext(null);
const USER_KEY = 'ewaste_user';

const readUser = () => {
  try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readUser);

  const login = async (credentials) => {
    const res = await authService.login(credentials);
    localStorage.setItem(TOKEN_KEY, res.data.token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    try { await authService.logout(); } catch { /* ignore: we clear the session anyway */ }
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  };

  // Used by the profile page after saving so the header shows the new name.
  const updateUser = (patch) => {
    const next = { ...user, ...patch };
    localStorage.setItem(USER_KEY, JSON.stringify(next));
    setUser(next);
  };

  const value = useMemo(() => ({ user, isAuthenticated: !!user, login, logout, updateUser }), [user]); // eslint-disable-line
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
