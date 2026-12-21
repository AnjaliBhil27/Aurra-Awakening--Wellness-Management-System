import React, { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import api from "../../api/axios.js";
import StatusBadge from "../../components/StatusBadge.jsx";
import Tabs from "../../components/Tabs.jsx";
import JoinButton from "../../components/JoinButton.jsx";
import AttendanceInfo from "../../components/AttendanceInfo.jsx";
import { isCancelled, isClosed, creditNote, TRAINER_NO_SHOW, CLIENT_NO_SHOW } from "../../utils/sessionStatus.js";
import { fmt12 } from "../../utils/availability.js";

// All data comes from the backend. Statuses (including automatic trainer / client no-show outcomes) are decided
// by the server, so this page refreshes itself instead of relying on anything the browser computes.
const longDate = (s) => new Date(`${s}T00:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

export default function Sessions() {
  const location = useLocation();
  const navigate = useNavigate();
  // Set by the booking page after a successful booking. Kept in state, then cleared from the history entry so a
  // page refresh does not show the message again.
  const [booked, setBooked] = useState(location.state?.booked || null);
  useEffect(() => {
    if (location.state?.booked) navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, []);
  useEffect(() => {
    if (!booked) return;
    const t = setTimeout(() => setBooked(null), 15000);
    return () => clearTimeout(t);
  }, [booked]);

  const [loaded, setLoaded] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [plan, setPlan] = useState(null);
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") || "upcoming";

  const load = useCallback(() => {
    api.get("/sessions/my").then((res) => setSessions(res.data)).catch(() => {}).finally(() => setLoaded(true));
    api.get("/users/me/plan-summary").then((res) => setPlan(res.data)).catch(() => {});
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    window.addEventListener("focus", load);
    return () => { clearInterval(t); window.removeEventListener("focus", load); };
  }, [load]);

  const groups = {
    upcoming: sessions.filter((s) => !isClosed(s)),
    completed: sessions.filter((s) => s.status === "Completed"),
    cancelled: sessions.filter((s) => isCancelled(s)),
  };
  const visible = groups[tab] || [];

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-2xl text-teal-900">My Sessions</h2>
        <Link to="/dashboard/sessions/book" className="btn-primary !py-2 !px-5 text-sm">Book a Session</Link>
      </div>
      {booked && (
        <div role="status" className="animate-pop relative overflow-hidden rounded-2xl bg-gradient-to-r from-teal-800 to-teal-900 text-cream shadow-soft mb-6 px-5 py-4 sm:px-6 sm:py-5 flex items-start gap-4">
          <span className="w-11 h-11 shrink-0 rounded-full bg-gold-400 text-teal-900 flex items-center justify-center">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6"><path d="M5 13l4 4L19 7" /></svg>
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-serif text-xl leading-tight">Session booked successfully!</p>
            <p className="text-sm text-cream/85 mt-1">
              {booked.modality ? `${booked.modality} session` : "Your session"}{booked.trainer ? ` with ${booked.trainer}` : ""} on <span className="font-medium text-gold-300">{longDate(booked.date)}</span> at <span className="font-medium text-gold-300">{fmt12(booked.time)}</span>.
            </p>
            <p className="text-xs text-cream/60 mt-1">It now appears in your upcoming sessions below. Your meeting link will be shared before the session.</p>
          </div>
          <button onClick={() => setBooked(null)} aria-label="Dismiss" className="text-cream/60 hover:text-cream text-lg leading-none shrink-0">×</button>
        </div>
      )}
      <p className="text-sm text-teal-900/50 mb-2">
        You can join any time before your session ends, and your trainer will attend for the remaining time. Join through this page so your attendance is recorded.
      </p>
      {plan && (
        <p className="text-sm text-teal-900 mb-4">
          Session days remaining: <span className="font-semibold">{plan.remaining}</span> of {plan.total}
        </p>
      )}
      <Tabs
        tabs={[
          { key: "upcoming", label: "Upcoming", count: groups.upcoming.length },
          { key: "completed", label: "Completed", count: groups.completed.length },
          { key: "cancelled", label: "Cancelled", count: groups.cancelled.length },
        ]}
        active={tab}
        onChange={(k) => setParams({ tab: k })}
      />
      <div className="card !p-0 overflow-x-auto">
        <table className="w-full text-sm min-w-[900px]">
          <thead>
            <tr className="text-left text-teal-900/50 border-b border-sage-100">
              <th className="px-6 py-4">Trainer Name</th>
              <th className="px-6 py-4">Modality</th>
              <th className="px-6 py-4">Date</th>
              <th className="px-6 py-4">Time</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Attendance</th>
              <th className="px-6 py-4">{tab === "upcoming" ? "Join" : "Details"}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((s) => (
              <tr key={s._id} className={`border-b border-sage-50 last:border-0 align-top ${booked?.sessionId && booked.sessionId === s._id ? "bg-gold-300/20" : ""}`}>
                <td className="px-6 py-4">{s.trainerId?.fullName || "Unassigned"}</td>
                <td className="px-6 py-4">{s.modality}</td>
                <td className="px-6 py-4">{s.date}</td>
                <td className="px-6 py-4">{s.time}</td>
                <td className="px-6 py-4"><StatusBadge status={s.status} /></td>
                <td className="px-6 py-4"><AttendanceInfo s={s} viewer="user" /></td>
                <td className="px-6 py-4 text-xs max-w-[260px]">
                  {tab === "upcoming" ? (
                    <JoinButton session={s} role="user" onChanged={load} />
                  ) : (
                    <div className="space-y-1">
                      {isCancelled(s) && s.cancellationReason && <p className="text-teal-900/70">{s.status === TRAINER_NO_SHOW ? "Reason: trainer absent. " : s.status === CLIENT_NO_SHOW ? "Reason: client no-show. " : "Reason: "}{s.cancellationReason}</p>}
                      <p className={s.status === TRAINER_NO_SHOW ? "text-sage-700 font-medium" : "text-teal-900/60"}>{creditNote(s)}</p>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr><td colSpan="7" className="px-6 py-10 text-center text-teal-900/45">{loaded ? "No sessions in this view." : "Loading your sessions..."}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
