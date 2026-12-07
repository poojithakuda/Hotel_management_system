import { createContext, useContext, useEffect, useMemo, useState } from "react";
import api from "./api";

const AuthContext = createContext(null);
const ACCESS_TOKEN_KEY = "hotel_access_token";

function clearStoredTokens() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  sessionStorage.removeItem(ACCESS_TOKEN_KEY);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem(ACCESS_TOKEN_KEY) || sessionStorage.getItem(ACCESS_TOKEN_KEY);
    if (!token) {
      setChecking(false);
      return;
    }
    api.get("/auth/me")
      .then(({ data }) => setUser(data))
      .catch(() => clearStoredTokens())
      .finally(() => setChecking(false));
  }, []);

  const value = useMemo(() => ({
    user,
    login: async (email, password, rememberMe = true) => {
      const { data } = await api.post("/auth/login", { email, password });
      clearStoredTokens();
      const storage = rememberMe ? localStorage : sessionStorage;
      storage.setItem(ACCESS_TOKEN_KEY, data.access_token);
      setUser(data.user);
      return data.user;
    },
    register: async (customer) => {
      const { data } = await api.post("/auth/register", customer);
      clearStoredTokens();
      localStorage.setItem(ACCESS_TOKEN_KEY, data.access_token);
      setUser(data.user);
      return data.user;
    },
    logout: () => {
      clearStoredTokens();
      setUser(null);
    },
  }), [user]);

  if (checking) return <div className="screen-center"><div className="spinner" /></div>;
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
