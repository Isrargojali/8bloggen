import React, { createContext, useEffect, useState, useCallback } from "react";
import axios from "../api/axios";

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem("user");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const fetchUser = useCallback(async () => {
    const token = localStorage.getItem("token") || localStorage.getItem("authToken");
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await axios.get("/auth/me");
      if (res.data && res.data.user) {
        const u = res.data.user;
        const normalized = {
          ...u,
          role: u.role || (u.isAdmin ? "admin" : "writer"),
          isAdmin: Boolean(u.isAdmin || u.role === "admin"),
        };
        setUser(normalized);
        localStorage.setItem("user", JSON.stringify(normalized));
      }
    } catch {
      // Clear invalid credentials
      localStorage.removeItem("user");
      localStorage.removeItem("token");
      localStorage.removeItem("authToken");
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  const login = (token, userData) => {
    localStorage.setItem("token", token);
    localStorage.setItem("authToken", token);
    const normalized = {
      ...userData,
      role: userData.role || (userData.isAdmin ? "admin" : "writer"),
      isAdmin: Boolean(userData.isAdmin || userData.role === "admin"),
    };
    localStorage.setItem("user", JSON.stringify(normalized));
    setUser(normalized);
  };

  const logout = () => {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    localStorage.removeItem("authToken");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, fetchUser, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
