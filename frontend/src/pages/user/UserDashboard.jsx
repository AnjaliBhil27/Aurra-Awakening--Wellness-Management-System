import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout.jsx";
import NotificationsPage from "../../components/NotificationsPage.jsx";
import Overview from "./Overview.jsx";
import Journey from "./Journey.jsx";
import Sessions from "./Sessions.jsx";
import Practices from "./Practices.jsx";
import Messages from "./Messages.jsx";
import Profile from "./Profile.jsx";
import Settings from "./Settings.jsx";
import MyPlan from "./MyPlan.jsx";
import BookSession from "./BookSession.jsx";

const links = [
  { label: "Dashboard", to: "/dashboard", icon: "dashboard", end: true },
  { label: "My Wellness Journey", to: "/dashboard/journey", icon: "journey" },
  { label: "My Plan", to: "/dashboard/plan", icon: "salary" },
  {
    label: "My Sessions", icon: "sessions", to: "/dashboard/sessions",
  },
  { label: "My Practices", to: "/dashboard/practices", icon: "practices" },
  { label: "Messages", to: "/dashboard/messages", icon: "messages" },
  { label: "Notifications", to: "/dashboard/notifications", icon: "notifications" },
  { label: "My Profile", to: "/dashboard/profile", icon: "profile" },
  { label: "Settings", to: "/dashboard/settings", icon: "settings" },
];

export default function UserDashboard() {
  return (
    <DashboardLayout title="User Dashboard" links={links}>
      <Routes>
        <Route index element={<Overview />} />
        <Route path="journey" element={<Journey />} />
        <Route path="sessions" element={<Sessions />} />
        <Route path="practices" element={<Practices />} />
        <Route path="messages" element={<Messages />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<Profile />} />
        <Route path="settings" element={<Settings />} />
        <Route path="plan" element={<MyPlan />} />
        {/* Booking lives inside the Sessions section: reachable only from the button on My Sessions. */}
        <Route path="sessions/book" element={<BookSession />} />
        <Route path="book" element={<Navigate to="/dashboard/sessions" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </DashboardLayout>
  );
}
