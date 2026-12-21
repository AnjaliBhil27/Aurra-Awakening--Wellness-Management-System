import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../api/axios.js";
import { fmt12 } from "../../utils/availability.js";
import StatusBadge from "../../components/StatusBadge.jsx";
import MonthCalendar, { Legend, CELL_BASE, SELECTED_CELL, monthKey, longDate, withLeadingBlanks } from "../../components/MonthCalendar.jsx";
import { isClosed } from "../../utils/sessionStatus.js";
import TrainerRequestBanner from "../../components/TrainerRequestBanner.jsx";

const DAY_STYLE = {
  available: "bg-sage-100 text-sage-700 hover:bg-sage-200 cursor-pointer font-medium",
  full: "bg-red-50 text-red-400 cursor-not-allowed",
  blocked: "bg-gold-300/25 text-earth-500 hover:bg-gold-300/40 cursor-pointer line-through",
  unavailable: "bg-sage-50/60 text-teal-900/25 cursor-not-allowed",
  past: "text-teal-900/20 cursor-not-allowed",
  beyond_plan: "text-teal-900/20 cursor-not-allowed",
};

export default function BookSession() {
  const navigate = useNavigate();
  const [month, setMonth] = useState(monthKey(new Date()));
  const [cal, setCal] = useState(null);
  const [calError, setCalError] = useState("");
  const [date, setDate] = useState("");
  const [slotData, setSlotData] = useState(null);
  const [slotLoading, setSlotLoading] = useState(false);
  const [time, setTime] = useState("");
  const [booking, setBooking] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [mySessions, setMySessions] = useState([]);

  const loadCalendar = useCallback(() =>
    api.get("/sessions/booking/availability", { params: { month } })
      .then((r) => { setCal(r.data); setCalError(""); })
      .catch((e) => setCalError(e.response?.data?.message || "We couldn't load the calendar. Please try again.")), [month]);
  const loadSlots = useCallback((d) => {
    if (!d) return Promise.resolve();
    setSlotLoading(true);
    return api.get("/sessions/booking/slots", { params: { date: d } })
      .then((r) => setSlotData(r.data))
      .catch(() => setSlotData(null))
      .finally(() => setSlotLoading(false));
  }, []);
  const loadMine = () => api.get("/sessions/my").then((r) => setMySessions(r.data)).catch(() => {});

  useEffect(() => { loadCalendar(); }, [loadCalendar]);
  // Re-sync when the user returns to the tab: a trainer may have blocked or unblocked a date meanwhile.
  useEffect(() => {
    const f = () => { loadCalendar(); if (date) loadSlots(date); };
    window.addEventListener("focus", f);
    return () => window.removeEventListener("focus", f);
  }, [loadCalendar, loadSlots, date]);
  useEffect(() => { loadMine(); }, []);
  useEffect(() => { setTime(""); loadSlots(date); }, [date, loadSlots]);

  const cells = useMemo(() => (cal ? withLeadingBlanks(cal.days) : []), [cal]);

  const credits = cal?.credits;
  const noCredits = credits && credits.bookable <= 0;
  const currentMonth = monthKey(new Date());

  // On success: go straight to My Sessions, which loads the fresh table and shows the success message.
  // On failure: stay here and show the reason.
  const confirm = async () => {
    if (booking || !date || !time) return;
    setBooking(true);
    setMsg({ type: "", text: "" });
    try {
      const { data } = await api.post("/sessions/book", { date, time });
      navigate("/dashboard/sessions", {
        replace: true,
        state: { booked: { sessionId: data.session?._id, date, time, trainer: cal?.trainer?.fullName, modality: cal?.trainer?.modality } },
      });
      return;
    } catch (e) {
      setMsg({ type: "error", text: e.response?.data?.message || "Booking failed. Please try again." });
      // Re-sync with the database so a slot taken by someone else disappears immediately.
      loadCalendar(); loadSlots(date); loadMine();
    }
    setBooking(false);
  };

  const upcoming = mySessions.filter((s) => !isClosed(s))
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  if (calError) {
    return (
      <div className="dash-card max-w-xl">
        <TrainerRequestBanner onChange={loadCalendar} />
        <p className="text-red-600 text-sm mb-3">{calError}</p>
        <Link to="/dashboard/sessions" className="btn-outline !py-2 text-sm">Back to My Sessions</Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5">
        <Link to="/dashboard/sessions" className="text-xs text-teal-800 hover:underline">‹ Back to My Sessions</Link>
        <h2 className="text-2xl text-teal-900 mt-1">Book a Session</h2>
        <p className="text-sm text-teal-900/55 mt-1">
          {cal ? <>With <span className="font-medium text-teal-900">{cal.trainer.fullName}</span> · {cal.trainer.modality}</> : "Loading your trainer's availability..."}
          {credits && <> · <span className="font-medium text-teal-900">{credits.bookable}</span> session day{credits.bookable === 1 ? "" : "s"} free to book ({credits.remaining} remaining in total)</>}
        </p>
      </div>

      {noCredits && (
        <div className="rounded-xl bg-gold-300/20 border border-gold-300 px-4 py-3 text-sm text-teal-900 mb-5 flex flex-wrap items-center justify-between gap-3">
          <span>{credits.remaining <= 0 ? "You've used all your session days." : "All your remaining session days are already booked."}</span>
          {credits.remaining <= 0 && <Link to="/dashboard/plan" className="btn-primary !py-1.5 !px-4 text-xs">Get more session days</Link>}
        </div>
      )}
      {msg.text && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 mb-5 text-sm text-red-700">
          <span className="mt-0.5 w-5 h-5 shrink-0 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-xs font-bold">!</span>
          <div><p className="font-medium">We couldn't book that session</p><p className="text-red-600/90">{msg.text}</p></div>
        </div>
      )}

      <div className="grid lg:grid-cols-5 gap-6">
        {/* CALENDAR (shared layout, identical to the Trainer calendar) */}
        <MonthCalendar
          className="lg:col-span-3"
          month={month} onMonthChange={setMonth} minMonth={currentMonth}
          loading={!cal} cells={cells}
          renderCell={(c) => {
            const selectable = c.status === "available" || c.status === "blocked"; // blocked days open the "unavailable" message
            const selected = c.date === date;
            return (
              <button
                key={c.date} disabled={!selectable}
                onClick={() => { setDate(c.date); setMsg({ type: "", text: "" }); }}
                title={c.mine ? "You have a session on this day" : c.status === "full" ? "Fully booked" : c.status === "blocked" ? "Unavailable - trainer unavailable on this date" : ""}
                className={`${CELL_BASE} ${DAY_STYLE[c.status]} ${selected ? SELECTED_CELL : ""}`}
              >
                {Number(c.date.slice(8))}
                {c.mine > 0 && <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-gold-500" />}
                {c.status === "available" && !selected && <span className="absolute top-1 right-1.5 text-[9px] text-sage-600">{c.freeCount}</span>}
              </button>
            );
          }}
          legend={<>
            <Legend cls="bg-sage-100" label="Available (free slots)" />
            <Legend cls="bg-red-50 border border-red-200" label="Fully booked" />
            <Legend cls="bg-gold-300/40" label="Unavailable (trainer blocked the date)" />
            <Legend cls="bg-sage-50 border border-sage-100" label="Not a working day" />
            <Legend cls="bg-gold-500" label="Your booked session" dot />
          </>}
        />

        {/* SLOTS */}
        <div className="dash-card lg:col-span-2 flex flex-col">
          <p className="label">Time slots</p>
          {!date && <p className="text-sm text-teal-900/50">Select an available date to see your trainer's open time slots.</p>}
          {date && (
            <>
              <p className="font-medium text-teal-900 mb-3">{longDate(date)}</p>
              {slotLoading && <p className="text-sm text-teal-900/50">Loading slots...</p>}
              {!slotLoading && slotData && slotData.slots.length === 0 && (
                <p className="text-sm text-teal-900/55">{slotData.blocked ? (slotData.message || "Trainer unavailable on this date") : "No slots on this date."}</p>
              )}
              {!slotLoading && slotData && slotData.slots.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {slotData.slots.map((sl) => {
                    const free = sl.status === "free";
                    const selected = time === sl.time;
                    return (
                      <button
                        key={sl.time} disabled={!free}
                        onClick={() => setTime(sl.time)}
                        className={`rounded-lg border px-2 py-2 text-xs font-medium transition-colors ${
                          selected ? "bg-teal-800 text-cream border-teal-800"
                          : free ? "bg-white text-teal-900 border-sage-200 hover:border-teal-800"
                          : sl.status === "mine" ? "bg-gold-300/25 text-earth-600 border-gold-300 cursor-not-allowed"
                          : "bg-sage-50 text-teal-900/30 border-sage-100 cursor-not-allowed"
                        }`}
                      >
                        {fmt12(sl.time)}
                        <span className="block text-[10px] font-normal opacity-70">
                          {free ? "Available" : sl.status === "mine" ? "Your session" : sl.status === "past" ? "Passed" : "Booked"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {time && (
                <div className="mt-5 pt-4 border-t border-sage-100 space-y-3">
                  <p className="text-sm text-teal-900/75">
                    {cal?.trainer.modality} session with <span className="font-medium">{cal?.trainer.fullName}</span><br />
                    {longDate(date)} · <span className="font-medium">{fmt12(time)}</span>
                  </p>
                  <button onClick={confirm} disabled={booking || noCredits} className="btn-primary w-full disabled:opacity-60">
                    {booking ? "Booking..." : "Confirm Booking"}
                  </button>
                  <p className="text-[11px] text-teal-900/45">A session day is only used once the session is completed.</p>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div className="mt-8">
        <p className="label !mb-3">Your upcoming sessions</p>
        <div className="dash-card !p-0 overflow-x-auto">
          <table className="w-full text-sm min-w-[520px]">
            <thead><tr className="border-b border-sage-100"><th className="th">Date</th><th className="th">Time</th><th className="th">Status</th></tr></thead>
            <tbody>
              {upcoming.map((s) => (
                <tr key={s._id} className="border-b border-sage-50 last:border-0">
                  <td className="td">{s.date}</td><td className="td">{fmt12(s.time)}</td><td className="td"><StatusBadge status={s.status} /></td>
                </tr>
              ))}
              {upcoming.length === 0 && <tr><td colSpan="3" className="td text-center text-teal-900/45 py-8">No upcoming sessions yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
