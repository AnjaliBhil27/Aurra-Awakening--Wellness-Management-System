import React, { createContext, useContext, useState, useEffect } from "react";
import api from "../api/axios.js";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [auth, setAuth] = useState(() => {
    const token = localStorage.getItem("aurra_token");
    const role = localStorage.getItem("aurra_role");
    const profileRaw = localStorage.getItem("aurra_profile");
    if (token && role && profileRaw) {
      return { token, role, profile: JSON.parse(profileRaw) };
    }
    return null;
  });

  const login = (token, role, profile) => {
    localStorage.setItem("aurra_token", token);
    localStorage.setItem("aurra_role", role);
    localStorage.setItem("aurra_profile", JSON.stringify(profile));
    setAuth({ token, role, profile });
  };

  const logout = () => {
    localStorage.removeItem("aurra_token");
    localStorage.removeItem("aurra_role");
    localStorage.removeItem("aurra_profile");
    setAuth(null);
  };

  // Merge fresh fields (e.g. accountStatus, modality, assignedTrainerId) into
  // the stored profile without needing a new token/role.
  const updateProfile = (partial) => {
    setAuth((prev) => {
      if (!prev) return prev;
      const merged = { ...prev, profile: { ...prev.profile, ...partial } };
      localStorage.setItem("aurra_profile", JSON.stringify(merged.profile));
      return merged;
    });
  };

  const refreshProfile = async () => {
    if (!auth || auth.role !== "user") return;
    try {
      // lightweight refresh via my-payments/plan not required here; placeholder for future expansion
    } catch (e) {}
  };

  return (
    <AuthContext.Provider value={{ auth, login, logout, updateProfile, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
