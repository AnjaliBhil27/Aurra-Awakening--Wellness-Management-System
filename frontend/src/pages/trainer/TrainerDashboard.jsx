import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout.jsx";
import NotificationsPage from "../../components/NotificationsPage.jsx";
import Overview from "./Overview.jsx";
import Clients from "./Clients.jsx";
import ClientProfile from "./ClientProfile.jsx";
import Sessions from "./Sessions.jsx";
import Calendar from "./Calendar.jsx";
import Availability from "./Availability.jsx";
import Practices from "./Practices.jsx";
import Salary from "./Salary.jsx";
import Notes from "./Notes.jsx";
import Messages from "./Messages.jsx";
import Profile from "./Profile.jsx";
import Settings from "./Settings.jsx";

const links = [
  { label: "Dashboard", to: "/trainer", icon: "dashboard", end: true },
  {
    label: "My Clients", icon: "clients", to: "/trainer/clients",
  },
  {
    label: "Sessions", icon: "sessions", to: "/trainer/sessions",
  },
  { label: "Calendar", to: "/trainer/calendar", icon: "calendar" },
  { label: "Availability", to: "/trainer/availability", icon: "availability" },
  { label: "Practices", icon: "practices", to: "/trainer/practices" },
  { label: "Notes & Reports", to: "/trainer/notes", icon: "notes" },
  { label: "Earnings", to: "/trainer/salary", icon: "salary" },
  { label: "Messages", to: "/trainer/messages", icon: "messages" },
  { label: "Notifications", to: "/trainer/notifications", icon: "notifications" },
  { label: "My Profile", to: "/trainer/profile", icon: "profile" },
  { label: "Settings", to: "/trainer/settings", icon: "settings" },
];

export default function TrainerDashboard() {
  return (
    <DashboardLayout title="Trainer Dashboard" links={links}>
      <Routes>
        <Route index element={<Overview />} />
        <Route path="clients" element={<Clients />} />
        <Route path="clients/:id" element={<ClientProfile />} />
        <Route path="sessions" element={<Sessions />} />
        <Route path="calendar" element={<Calendar />} />
        <Route path="availability" element={<Availability />} />
        <Route path="practices" element={<Practices />} />
        <Route path="salary" element={<Salary />} />
        <Route path="notes" element={<Notes />} />
        <Route path="messages" element={<Messages />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<Profile />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/trainer" replace />} />
      </Routes>
    </DashboardLayout>
  );
}
