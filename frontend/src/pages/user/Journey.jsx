import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/axios.js";
import Icon from "../../components/Icon.jsx";

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—");

const Info = ({ icon, label, value, sub }) => (
  <div className="dash-card !p-4 flex items-start gap-3">
    <div className="w-10 h-10 rounded-full bg-sage-100 text-teal-800 flex items-center justify-center shrink-0">
      <Icon name={icon} className="w-[18px] h-[18px]" />
    </div>
    <div className="min-w-0">
      <p className="text-[11px] uppercase tracking-wide text-teal-900/45">{label}</p>
      <p className="text-sm font-medium text-teal-900 break-words">{value || "—"}</p>
      {sub && <p className="text-xs text-teal-900/50 mt-0.5">{sub}</p>}
    </div>
  </div>
);

export default function Journey() {
  const [assignments, setAssignments] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      api.get("/practices/assignments/my"),
      api.get("/users/me"),
      api.get("/sessions/my"),
    ])
      .then(([a, p, s]) => { setAssignments(a.data); setProfile(p.data); setSessions(s.data); })
      .catch(() => setError("We couldn't load your journey details. Please try again."))
      .finally(() => setLoading(false));
  }, []);

  const info = useMemo(() => {
    const today = new Date().toISOString().split("T")[0];
    const upcoming = sessions
      .filter((s) => ["Scheduled", "Confirmed", "Pending", "Rescheduled"].includes(s.status) && s.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))[0];
    const completed = sessions.filter((s) => s.status === "Completed").length;
    const used = profile?.sessionsUsed ?? completed;
    const included = profile?.sessionsIncluded ?? 0;
    const expired = profile?.planValidTill && new Date(profile.planValidTill) < new Date();
    let status = "Awaiting Payment";
    if (profile?.accountStatus === "suspended") status = "Suspended";
    else if (profile?.accountStatus === "active") {
      if (expired) status = "Plan Expired";
      else if (profile?.trainerAssignmentStatus === "rejected") status = "Select Another Trainer";
      else if (!profile?.assignedTrainerId) status = "Choose Your Trainer";
      else if (profile.trainerAssignmentStatus === "pending") status = "Awaiting Trainer Acceptance";
      else status = "In Progress";
    }
    return { upcoming, completed, used, included, status, remaining: Math.max(included - used, 0) };
  }, [profile, sessions]);

  const completedGoals = (profile?.goals || []).filter((g) => g.status === "Completed");
  const upcomingGoals = (profile?.goals || []).filter((g) => g.status !== "Completed");
  const stage = assignments.length === 0 ? "Getting Started" : assignments.some((a) => a.status === "Completed") ? "Building Momentum" : "Beginning Your Practice";
  const pct = info.included ? Math.min(Math.round((info.used / info.included) * 100), 100) : 0;
  const trainer = profile?.assignedTrainerId;

  if (loading) return <p className="text-sm text-teal-900/50">Loading...</p>;
  if (error) return <p className="text-sm text-red-600">{error}</p>;

  return (
    <div className="space-y-6">
      <h2 className="text-2xl text-teal-900">My Wellness Journey</h2>

      <div className="dash-card bg-gradient-to-br from-teal-800 to-teal-900 !border-0 text-cream">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-gold-300/80">Current Journey Stage</p>
            <p className="text-2xl font-serif mt-1">{stage}</p>
            <p className="text-sm text-cream/70 mt-1">{profile?.modality} · {profile?.activePlanId?.name || "No active plan"}</p>
          </div>
          <span className="self-start sm:self-center inline-block text-xs font-medium tracking-wide uppercase px-4 py-1.5 rounded-full bg-gold-400/90 text-teal-900">
            {info.status}
          </span>
        </div>
        <div className="mt-5">
          <div className="flex justify-between text-xs text-cream/70 mb-1.5">
            <span>Session progress</span>
            <span>{info.used}/{info.included} used · {info.remaining} remaining</span>
          </div>
          <div className="w-full h-2.5 bg-cream/15 rounded-full overflow-hidden">
            <div className="h-full bg-gold-400 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <Info icon="practices" label="Modality" value={profile?.modality} sub="Selected at registration" />
        <Info
          icon="clients" label="Assigned Trainer"
          value={trainer?.fullName || (profile?.trainerAssignmentStatus === "rejected" ? "Request declined" : "Not assigned yet")}
          sub={trainer ? `${trainer.specialization || trainer.modality}${profile.trainerAssignmentStatus === "pending" ? " · pending acceptance" : ""}` : profile?.trainerAssignmentStatus === "rejected" ? "Select another trainer from your dashboard" : "Choose a trainer from your dashboard"}
        />
        <Info icon="journey" label="Journey Start Date" value={fmtDate(profile?.planPurchaseDate || profile?.registrationDate)} sub={`Registered ${fmtDate(profile?.registrationDate)}`} />
        <Info icon="salary" label="Selected Plan" value={profile?.activePlanId?.name || "No active plan"}
          sub={profile?.activePlanId ? `${profile.activePlanId.sessionCount} session days · ${profile.activePlanId.duration} per session` : null} />
        <Info icon="availability" label="Plan Validity" value={profile?.planValidTill ? `Till ${fmtDate(profile.planValidTill)}` : profile?.activePlanId ? "No expiry date" : "—"}
          sub={profile?.nextPlanId ? `Next: ${profile.nextPlanId.name} from ${fmtDate(profile.nextPlanStartDate)}` : null} />
        <Info
          icon="sessions" label="Sessions"
          value={`${info.completed} completed · ${info.remaining} remaining`}
          sub={info.upcoming ? `Next: ${info.upcoming.date} · ${info.upcoming.time}` : "No upcoming session booked"}
        />
      </div>

      {!profile?.activePlanId && (
        <p className="text-sm text-teal-900/60">
          You don't have an active plan. <Link to="/plans" className="text-teal-800 font-semibold">Browse plans</Link>
        </p>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <div className="dash-card">
          <h4 className="font-serif text-lg text-teal-900 mb-3">Completed Milestones</h4>
          {completedGoals.length === 0 && <p className="text-sm text-teal-900/45">No milestones completed yet.</p>}
          <ul className="space-y-2">
            {completedGoals.map((g) => (
              <li key={g._id} className="flex items-center gap-2 text-sm text-teal-900/80">
                <span className="w-2 h-2 rounded-full bg-sage-500" /> {g.title}
              </li>
            ))}
          </ul>
        </div>
        <div className="dash-card">
          <h4 className="font-serif text-lg text-teal-900 mb-3">Upcoming Milestones</h4>
          {upcomingGoals.length === 0 && <p className="text-sm text-teal-900/45">No milestones set.</p>}
          <ul className="space-y-2">
            {upcomingGoals.map((g) => (
              <li key={g._id} className="flex items-center gap-2 text-sm text-teal-900/80">
                <span className="w-2 h-2 rounded-full bg-sage-200" /> {g.title} <span className="text-teal-900/40">({g.progress}%)</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
