import React, { useEffect, useMemo, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import api from "../../api/axios.js";
import DashboardLayout from "../../components/DashboardLayout.jsx";
import Overview from "./Overview.jsx";
import Users from "./Users.jsx";
import Trainers from "./Trainers.jsx";
import AddTrainer from "./AddTrainer.jsx";
import Sessions from "./Sessions.jsx";
import Payments from "./Payments.jsx";
import Plans from "./Plans.jsx";
import Salary from "./Salary.jsx";
import ClientRequests from "./ClientRequests.jsx";
import Profile from "./Profile.jsx";
import Settings from "./Settings.jsx";

export default function AdminDashboard() {
  // Live count of pending trainer requests, shown as a badge so the admin can see at a glance when something waits.
  const [pending, setPending] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => api.get("/admin/overview").then((r) => alive && setPending(r.data.pendingClientRequests || 0)).catch(() => {});
    load();
    const t = setInterval(load, 60000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  // Grouped navigation. "Add Trainer" lives on the Trainers page as a button (it is the same task, not a separate area).
  const links = useMemo(() => [
    { to: "/admin", label: "Overview", icon: "dashboard", end: true },
    { section: "People" },
    { to: "/admin/users", label: "Users", icon: "clients" },
    { to: "/admin/trainers", label: "Trainers", icon: "trainerCheck" },
    { to: "/admin/add-trainer", label: "Add Trainer", hidden: true },
    { to: "/admin/requests", label: "Trainer Requests", icon: "requests", badge: pending },
    { section: "Operations" },
    { to: "/admin/sessions", label: "Sessions", icon: "sessions" },
    { to: "/admin/payments", label: "Payments", icon: "payments" },
    { to: "/admin/plans", label: "Plans", icon: "plans" },
    { to: "/admin/salary", label: "Payroll", icon: "salary" },
    { section: "Account" },
    { to: "/admin/profile", label: "My Profile", icon: "profile" },
    { to: "/admin/settings", label: "Settings", icon: "settings" },
  ], [pending]);

  return (
    <DashboardLayout title="Admin Dashboard" links={links} variant="admin">
      <Routes>
        <Route index element={<Overview />} />
        <Route path="users" element={<Users />} />
        <Route path="trainers" element={<Trainers />} />
        <Route path="add-trainer" element={<AddTrainer />} />
        <Route path="sessions" element={<Sessions />} />
        <Route path="requests" element={<ClientRequests />} />
        <Route path="salary" element={<Salary />} />
        <Route path="payments" element={<Payments />} />
        <Route path="plans" element={<Plans />} />
        <Route path="profile" element={<Profile />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </DashboardLayout>
  );
}
