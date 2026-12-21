import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import api from "../../api/axios.js";
import StatCard from "../../components/StatCard.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import Icon from "../../components/Icon.jsx";
import JoinButton from "../../components/JoinButton.jsx";

export default function Overview() {
  const { auth } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [requestCount, setRequestCount] = useState(0);
  const [clientCount, setClientCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = () => Promise.all([
    api.get(`/sessions/trainer/${auth.profile.id}`),
    api.get("/practices/assignments/trainer"),
    api.get("/users/my-requests").catch(() => ({ data: [] })),
    api.get("/users/my-clients").catch(() => null),
  ]).then(([s, a, r, c]) => {
    setSessions(s.data);
    setAssignments(a.data);
    setRequestCount(r.data.length);
    if (c) setClientCount(new Set(c.data.map((u) => u._id)).size); // accepted clients straight from the database
    setLoading(false);
  });
  useEffect(() => {
    load();
    const t = setInterval(load, 30000); // statuses are decided by the server (auto-cancel / auto-complete)
    return () => clearInterval(t);
  }, [auth.profile.id]);

  const today = new Date().toISOString().split("T")[0];
  const todaysSessions = sessions.filter((s) => s.date === today);
  const upcoming = sessions.filter((s) => ["Scheduled", "Confirmed", "Rescheduled", "Pending"].includes(s.status) && s.date >= today);
  const completed = sessions.filter((s) => s.status === "Completed");
  const activePrograms = new Set(assignments.filter((a) => a.status !== "Completed").map((a) => a.practiceId?._id)).size;

  const quickActions = [
    { label: "Add Session", icon: "sessions", to: "/trainer/sessions" },
    { label: "View Calendar", icon: "calendar", to: "/trainer/calendar" },
    { label: "View Clients", icon: "clients", to: "/trainer/clients" },
    { label: "Manage Availability", icon: "availability", to: "/trainer/availability" },
  ];

  return (
    <div>
      <div className="mb-6 md:mb-8">
        <h2 className="text-3xl md:text-[34px] leading-tight text-teal-900">Welcome back, {auth.profile.fullName?.split(" ")[0]}</h2>
        <p className="text-teal-900/55 mt-1.5 text-sm max-w-2xl">Here's what's happening with your practice today.</p>
      </div>

      {requestCount > 0 && (
        <Link to="/trainer/clients?filter=requests" className="flex items-center justify-between gap-3 rounded-2xl bg-gold-300/25 border border-gold-300 px-5 py-3 mb-6 text-sm text-teal-900 hover:bg-gold-300/40 transition-colors">
          <span><span className="font-medium">{requestCount} new client request{requestCount === 1 ? "" : "s"}</span> waiting for your reply</span>
          <span className="text-teal-800 font-medium">Review →</span>
        </Link>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-5 mb-6">
        <StatCard label="Total Clients" value={clientCount} />
        <StatCard label="Today's Sessions" value={todaysSessions.length} accent />
        <StatCard label="Upcoming Sessions" value={upcoming.length} />
        <StatCard label="Completed Sessions" value={completed.length} />
        <StatCard label="Active Programs" value={activePrograms} />
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        {quickActions.map((q) => (
          <Link key={q.label} to={q.to} className="dash-card flex items-center gap-3 !p-4">
            <div className="w-10 h-10 rounded-full bg-sage-100 text-teal-800 flex items-center justify-center shrink-0">
              <Icon name={q.icon} className="w-5 h-5" />
            </div>
            <span className="text-sm font-medium text-teal-900">{q.label}</span>
          </Link>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <SessionListCard title="Today's Sessions" sessions={todaysSessions} empty="No sessions scheduled for today." showJoin />
        <SessionListCard title="Upcoming Sessions" sessions={upcoming.slice(0, 6)} empty="No upcoming sessions." />
      </div>
      {loading && <p className="text-sm text-teal-900/40 mt-6">Loading your dashboard...</p>}
    </div>
  );
}

function SessionListCard({ title, sessions, empty, showJoin }) {
  return (
    <div className="dash-card !p-0 overflow-hidden">
      <div className="px-6 py-4 border-b border-sage-100 flex items-center justify-between">
        <h4 className="font-serif text-lg text-teal-900">{title}</h4>
        <Link to="/trainer/sessions" className="text-xs text-sage-600 font-medium hover:underline">View all</Link>
      </div>
      <div className="divide-y divide-sage-50 max-h-[380px] overflow-y-auto">
        {sessions.map((s) => (
          <div key={s._id} className="px-6 py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-teal-800 text-cream flex items-center justify-center text-sm font-semibold shrink-0">
                {s.userId?.fullName?.charAt(0) || "?"}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-teal-900 truncate">{s.userId?.fullName || "Client"}</p>
                <p className="text-xs text-teal-900/50">{s.modality} · {s.date} · {s.time}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <StatusBadge status={s.status} />
              {showJoin && <JoinButton session={s} role="trainer" onChanged={load} className="pill-btn bg-teal-800 text-cream" hint={false} />}
            </div>
          </div>
        ))}
        {sessions.length === 0 && <p className="px-6 py-8 text-sm text-teal-900/45 text-center">{empty}</p>}
      </div>
    </div>
  );
}
