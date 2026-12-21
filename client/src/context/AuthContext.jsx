import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, tokenStore } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!tokenStore.get()) {
      setReady(true);
      return;
    }
    api
      .me()
      .then((d) => setUser(d.user))
      .catch(() => tokenStore.clear())
      .finally(() => setReady(true));
  }, []);

  const handleAuth = useCallback(({ token, user: u }) => {
    tokenStore.set(token);
    setUser(u);
    return u;
  }, []);

  const value = {
    user,
    ready,
    isAdmin: user?.role === 'admin',
    login: async (email, password) => handleAuth(await api.login(email, password)),
    register: async (data) => handleAuth(await api.register(data)),
    logout: () => {
      tokenStore.clear();
      setUser(null);
    },
    setUser,
    // Обране: список id номерів зберігається в профілі користувача на сервері.
    isFavorite: (roomId) => Boolean(user?.favorites?.includes(roomId)),
    toggleFavorite: async (roomId) => {
      const has = user?.favorites?.includes(roomId);
      const { favorites } = has ? await api.removeFavorite(roomId) : await api.addFavorite(roomId);
      setUser((u) => ({ ...u, favorites }));
      return !has;
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
