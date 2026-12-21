import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import api from "../../api/axios.js";
import Modal from "../../components/Modal.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import MonthCalendar, { Legend, CELL_BASE, SELECTED_CELL, monthKey, longDate, daysOfMonth, withLeadingBlanks } from "../../components/MonthCalendar.jsx";
import { dateKey, fmt12, dayKeyFor } from "../../utils/availability.js";
import JoinButton from "../../components/JoinButton.jsx";
import AttendanceInfo from "../../components/AttendanceInfo.jsx";
import { isCancelled } from "../../utils/sessionStatus.js";

// Same layout as the User dashboard calendar (shared MonthCalendar). Only the data differs:
// here each date shows this trainer's own sessions and availability.
const DAY_STYLE = {
  available: "bg-sage-100 text-sage-700 hover:bg-sage-200 font-medium",
  blocked: "bg-gold-300/25 text-earth-500 hover:bg-gold-300/40 line-through",
  unavailable: "bg-sage-50/60 text-teal-900/35 hover:bg-sage-100/70",
  past: "text-teal-900/35 hover:bg-sage-50",
};
// session status -> dot colour on the date cell
const dotFor = (s) => (s.status === "Completed" ? "bg-sage-500" : isCancelled(s) ? "bg-red-400" : "bg-gold-500");

export default function Calendar() {
  const { auth } = useAuth();
  const todayStr = dateKey(new Date());
  const [sessions, setSessions] = useState([]);
  const [availability, setAvailability] = useState({ slots: [], blockedDates: [] });
  const [month, setMonth] = useState(monthKey(new Date()));
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [day, setDay] = useState(null);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");

  const [blockMsg, setBlockMsg] = useState({ type: "", text: "", conflicts: [] });
  const [blocking, setBlocking] = useState(false);

  const reload = () =>
    Promise.all([api.get(`/sessions/trainer/${auth.profile.id}`), api.get("/trainers/me/availability")])
      .then(([s, a]) => { setSessions(s.data); setAvailability(a.data); })
      .catch(() => setError("We couldn't load your calendar. Please try again."));
  useEffect(() => {
    reload();
    const t = setInterval(reload, 30000); // session statuses are decided by the server
    return () => clearInterval(t);
  }, [auth.profile.id]);

  // Blocking goes through its own endpoint: the server refuses a date that already holds booked sessions.
  const toggleBlock = async (block) => {
    if (blocking) return;
    setBlocking(true); setBlockMsg({ type: "", text: "", conflicts: [] });
    try {
      const { data } = block
        ? await api.post("/trainers/me/blocked-dates", { date: selectedDate })
        : await api.delete(`/trainers/me/blocked-dates/${selectedDate}`);
      setAvailability(data);
      setBlockMsg({ type: "success", text: block ? "Date blocked. Clients can no longer book it." : "Date unblocked. Only genuinely free slots are open for booking again.", conflicts: [] });
    } catch (e) {
      setBlockMsg({ type: "error", text: e.response?.data?.message || "Could not update this date.", conflicts: e.response?.data?.conflicts || [] });
    } finally { setBlocking(false); }
  };

  // Free/booked slots for the selected date come from the backend (same logic used for booking).
  useEffect(() => {
    api.get(`/sessions/trainer/${auth.profile.id}/slots`, { params: { date: selectedDate } })
      .then((res) => setDay(res.data)).catch(() => setDay(null));
  }, [selectedDate, auth.profile.id, sessions, availability]);

  const byDate = useMemo(() => {
    const map = {};
    sessions.forEach((s) => { (map[s.date] = map[s.date] || []).push(s); });
    Object.values(map).forEach((l) => l.sort((a, b) => a.time.localeCompare(b.time)));
    return map;
  }, [sessions]);

  const statusOf = (dStr) => {
    if (availability.blockedDates.includes(dStr)) return "blocked";
    if (!availability.slots.some((s) => s.day === dayKeyFor(dStr))) return "unavailable";
    return dStr < todayStr ? "past" : "available";
  };

  const cells = useMemo(() => withLeadingBlanks(daysOfMonth(month)), [month]);
  const goToday = () => { setMonth(monthKey(new Date())); setSelectedDate(todayStr); };
  const selectedSessions = byDate[selectedDate] || [];

  return (
    <div>
      <div className="mb-5">
        <h2 className="text-2xl text-teal-900">Calendar</h2>
        <p className="text-sm text-teal-900/55 mt-1">Your sessions and availability at a glance.</p>
      </div>
      {error && <p className="text-sm text-red-600 mb-3">{error}</p>}

      <div className="grid lg:grid-cols-5 gap-6">
        <MonthCalendar
          className="lg:col-span-3"
          month={month} onMonthChange={setMonth}
          cells={cells}
          renderCell={(c) => {
            const list = byDate[c.date] || [];
            const selected = c.date === selectedDate;
            const dots = [...new Set(list.map(dotFor))].slice(0, 3);
            return (
              <button
                key={c.date} onClick={() => setSelectedDate(c.date)} aria-label={c.date} aria-pressed={selected}
                title={list.length ? `${list.length} session${list.length === 1 ? "" : "s"}` : statusOf(c.date) === "blocked" ? "Unavailable - you blocked this date" : ""}
                className={`${CELL_BASE} cursor-pointer ${DAY_STYLE[statusOf(c.date)]} ${c.date === todayStr && !selected ? "ring-1 ring-gold-400" : ""} ${selected ? SELECTED_CELL : ""}`}
              >
                {Number(c.date.slice(8))}
                {dots.length > 0 && (
                  <span className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-0.5">
                    {dots.map((d) => <span key={d} className={`w-1.5 h-1.5 rounded-full ${d}`} />)}
                  </span>
                )}
                {list.length > 0 && !selected && <span className="absolute top-1 right-1.5 text-[9px] text-sage-600">{list.length}</span>}
              </button>
            );
          }}
          legend={<>
            <Legend cls="bg-sage-100" label="Available day" />
            <Legend cls="bg-gold-300/40" label="Unavailable (blocked)" />
            <Legend cls="bg-sage-50 border border-sage-100" label="Not a working day" />
            <Legend cls="bg-gold-500" label="Booked" dot />
            <Legend cls="bg-sage-500" label="Completed" dot />
            <Legend cls="bg-red-400" label="Cancelled" dot />
          </>}
          footer={<button onClick={goToday} className="text-teal-800 font-medium hover:underline">Jump to today</button>}
        />

        {/* SELECTED DATE (same position and card style as the User's time-slot panel) */}
        <div className="dash-card lg:col-span-2 flex flex-col">
          <p className="label">Selected date</p>
          <p className="font-medium text-teal-900 mb-4">{longDate(selectedDate)}</p>

          <p className="label">Sessions</p>
          {selectedSessions.length === 0 && <p className="text-sm text-teal-900/45 mb-4">No sessions on this date.</p>}
          <div className="space-y-2 mb-5">
            {selectedSessions.map((s) => (
              <button key={s._id} onClick={() => setDetail(s)}
                className="w-full text-left flex items-center gap-3 rounded-xl border border-sage-100 bg-white hover:bg-sage-50 p-3 transition-colors">
                <span className={`w-1.5 self-stretch rounded-full ${dotFor(s)}`} />
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm font-medium text-teal-900 truncate ${isCancelled(s) ? "line-through opacity-60" : ""}`}>{fmt12(s.time)} · {s.userId?.fullName}</span>
                  <span className="block text-xs text-teal-900/50 truncate">{s.modality}</span>
                </span>
                <StatusBadge status={s.status} />
              </button>
            ))}
          </div>

          <p className="label">Available time slots</p>
          {day?.blocked && <p className="text-sm text-earth-700 font-medium">Unavailable: you blocked this date. Clients cannot book it.</p>}
          {day && !day.blocked && day.slots.length === 0 && <p className="text-sm text-teal-900/45">Not available on this day.</p>}
          {day && day.slots.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {day.slots.map((sl) => (
                <span key={sl.time} className={`rounded-lg border px-2 py-2 text-xs font-medium text-center ${
                  sl.status === "free" ? "bg-white text-teal-900 border-sage-200" : "bg-sage-50 text-teal-900/30 border-sage-100"
                }`}>
                  {fmt12(sl.time)}
                  <span className="block text-[10px] font-normal opacity-70">{sl.status === "free" ? "Available" : "Booked"}</span>
                </span>
              ))}
            </div>
          )}
          {day?.conflicts?.length > 0 && (
            <ul className="mt-3 text-xs text-red-600 space-y-1">{day.conflicts.map((c, i) => <li key={i}>⚠ {c.message}</li>)}</ul>
          )}
          {blockMsg.text && (
            <div className={`mt-4 text-xs rounded-lg px-3 py-2 ${blockMsg.type === "error" ? "bg-red-50 text-red-700" : "bg-sage-100 text-sage-700"}`}>
              <p>{blockMsg.text}</p>
              {blockMsg.conflicts.length > 0 && (
                <ul className="mt-1.5 list-disc ml-4">
                  {blockMsg.conflicts.map((c) => <li key={c.sessionId}>{c.date} {fmt12(c.time)} · {c.client || "client"} · {c.status}</li>)}
                </ul>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-3 mt-auto pt-4 border-t border-sage-100 text-sm items-center">
            {day?.blocked ? (
              <button onClick={() => toggleBlock(false)} disabled={blocking} className="btn-outline !py-1.5 !px-4 text-xs disabled:opacity-60">Unblock this date</button>
            ) : selectedDate >= todayStr ? (
              <button onClick={() => toggleBlock(true)} disabled={blocking} className="btn-outline !py-1.5 !px-4 text-xs disabled:opacity-60">Block this date</button>
            ) : null}
            <Link to="/trainer/availability" className="text-teal-800 font-medium hover:underline">Edit availability</Link>
          </div>
        </div>
      </div>

      <Modal open={!!detail} onClose={() => setDetail(null)} title="Session Details">
        {detail && (
          <div className="space-y-2 text-sm">
            <p><span className="text-teal-900/50">Client:</span> <span className="font-medium">{detail.userId?.fullName}</span></p>
            <p><span className="text-teal-900/50">Modality:</span> {detail.modality}</p>
            <p><span className="text-teal-900/50">Date & Time:</span> {detail.date} · {fmt12(detail.time)}</p>
            <div className="pt-2"><StatusBadge status={detail.status} /></div>
            <div className="pt-2"><AttendanceInfo s={detail} viewer="trainer" /></div>
            {detail.cancellationReason && isCancelled(detail) && <p className="text-xs text-teal-900/70 pt-1">Reason: {detail.cancellationReason}</p>}
            <div className="pt-3"><JoinButton session={detail} role="trainer" onChanged={reload} className="btn-primary w-full !py-2 justify-center" /></div>
          </div>
        )}
      </Modal>
    </div>
  );
}
