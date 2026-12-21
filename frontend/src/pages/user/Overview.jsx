import JoinButton from "../../components/JoinButton.jsx";
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import api from "../../api/axios.js";
import Icon from "../../components/Icon.jsx";
import PlanCredits from "../../components/PlanCredits.jsx";
import MyTrainerSection from "../../components/MyTrainerSection.jsx";
import TrainerRequestBanner from "../../components/TrainerRequestBanner.jsx";

function computeStreak(assignments) {
  const dates = new Set();
  assignments.forEach((a) => a.completions.forEach((d) => dates.add(d)));
  let streak = 0;
  let cursor = new Date();
  while (dates.has(cursor.toISOString().split("T")[0])) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export default function Overview() {
  const { auth } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [profile, setProfile] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => Promise.all([
    api.get("/sessions/my"),
    api.get("/practices/assignments/my"),
    api.get("/users/me"),
    api.get("/users/me/plan-summary"),
  ]).then(([s, a, p, ps]) => { setSessions(s.data); setAssignments(a.data); setProfile(p.data); setSummary(ps.data); setLoading(false); })
    .catch(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const today = new Date().toISOString().split("T")[0];
  const nextSession = sessions
    .filter((s) => ["Scheduled", "Confirmed", "Pending", "Rescheduled"].includes(s.status) && s.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const completedSessions = sessions.filter((s) => s.status === "Completed").length;
  const journeyPct = sessions.length ? Math.round((completedSessions / sessions.length) * 100) : 0;
  const todaysPractice = assignments.find((a) => !a.completions.includes(today));
  const streak = computeStreak(assignments);

  const completeToday = async (id) => {
    await api.patch(`/practices/assignments/${id}/complete`);
    load();
  };

  return (
    <div>
      <div className="mb-6 md:mb-8">
        <h2 className="text-3xl md:text-[34px] leading-tight text-teal-900">Welcome back, {auth?.profile?.fullName?.split(" ")[0]}</h2>
        <p className="text-teal-900/55 mt-1.5 text-sm max-w-2xl">Continue your wellness journey, one practice at a time.</p>
      </div>

      <TrainerRequestBanner onChange={load} />

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
        <div className="dash-card">
          <p className="label !mb-3">Next Session</p>
          {nextSession ? (
            <>
              <p className="font-medium text-teal-900">{nextSession.modality}</p>
              <p className="text-sm text-teal-900/60">{nextSession.trainerId?.fullName || "Trainer"}</p>
              <p className="text-sm text-teal-900/60 mb-3">{nextSession.date} · {nextSession.time}</p>
              <JoinButton session={nextSession} role="user" onChanged={load} className="btn-primary w-full !py-2 text-sm justify-center" />
              {!nextSession.canJoin && !nextSession.hasMeetingLink && <span className="text-xs text-teal-900/40">Link shared closer to session</span>}
            </>
          ) : (
            <>
              <p className="text-sm text-teal-900/45">No upcoming session booked.</p>
              <Link to="/dashboard/sessions" className="text-xs text-teal-800 font-medium hover:underline mt-2 inline-block">Go to My Sessions</Link>
            </>
          )}
        </div>

        <div className="dash-card">
          <p className="label !mb-3">Journey Progress</p>
          <p className="text-3xl font-serif text-teal-900 mb-3">{journeyPct}%</p>
          <div className="progress-track"><div className="progress-fill" style={{ width: `${journeyPct}%` }} /></div>
        </div>

        <div className="dash-card">
          <p className="label !mb-3">Today's Practice</p>
          {todaysPractice ? (
            <>
              <p className="font-medium text-teal-900">{todaysPractice.practiceId?.name}</p>
              <p className="text-sm text-teal-900/60 mb-3">{todaysPractice.practiceId?.duration}</p>
              <button onClick={() => completeToday(todaysPractice._id)} className="btn-primary w-full !py-2 text-sm">Start Practice</button>
            </>
          ) : <p className="text-sm text-teal-900/45">All practices done for today 🌿</p>}
        </div>

        <div className="dash-card text-center flex flex-col justify-center">
          <p className="label !mb-2">Current Streak</p>
          <div className="flex items-center justify-center gap-2 text-gold-500">
            <Icon name="streak" className="w-7 h-7" />
            <span className="text-3xl font-serif">{streak}</span>
          </div>
          <p className="text-xs text-teal-900/45 mt-1">consecutive days</p>
        </div>
      </div>

      <div className="grid xl:grid-cols-5 gap-6 mb-10 items-stretch">
        <div className="xl:col-span-2"><PlanCredits summary={summary} compact /></div>
        <div className="xl:col-span-3"><MyTrainerSection profile={profile} /></div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <QuickAction icon="sessions" label="My Sessions" to="/dashboard/sessions" />
        <QuickAction icon="practices" label="Start Today's Practice" to="/dashboard/practices" />
        <QuickAction icon="journey" label="View Journey" to="/dashboard/journey" />
      </div>
      {loading && <p className="text-sm text-teal-900/40 mt-6">Loading your dashboard...</p>}
    </div>
  );
}

function QuickAction({ icon, label, to }) {
  return (
    <Link to={to} className="dash-card flex items-center gap-3 !p-4">
      <div className="w-10 h-10 rounded-full bg-sage-100 text-teal-800 flex items-center justify-center shrink-0">
        <Icon name={icon} className="w-5 h-5" />
      </div>
      <span className="text-sm font-medium text-teal-900">{label}</span>
    </Link>
  );
}
