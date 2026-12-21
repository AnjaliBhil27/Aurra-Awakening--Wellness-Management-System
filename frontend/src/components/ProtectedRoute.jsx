import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

// requireActive: for routes that must not be reachable until payment has
// succeeded (the dashboard). Registration alone is not enough.
export default function ProtectedRoute({ role, requireActive = false, children }) {
  const { auth } = useAuth();
  if (!auth) return <Navigate to="/login" replace />;
  if (role && auth.role !== role) return <Navigate to="/" replace />;
  if (requireActive && auth.role === "user" && auth.profile?.accountStatus !== "active") {
    return <Navigate to="/plans" replace />;
  }
  return children;
}
