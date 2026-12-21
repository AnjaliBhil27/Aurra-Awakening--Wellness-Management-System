import React, { useEffect, useMemo, useState } from "react";
import api from "../../api/axios.js";
import { DAYS, DAY_NAMES, fmt12, validateDaySlots, weeklySummary } from "../../utils/availability.js";

const DEFAULT_SLOT = { start: "09:00", end: "17:00" };

export default function Availability() {
  const [slots, setSlots] = useState([]); // [{day,start,end}]
  const [blocked, setBlocked] = useState([]);
  const [newBlocked, setNewBlocked] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  useEffect(() => {
    api.get("/trainers/me/availability")
      .then((res) => { setSlots(res.data.slots || []); setBlocked(res.data.blockedDates || []); })
      .catch(() => setMsg({ type: "error", text: "Could not load your availability." }))
      .finally(() => setLoading(false));
  }, []);

  const byDay = (d) => slots.map((s, i) => ({ ...s, i })).filter((s) => s.day === d);
  const dayErrors = useMemo(() => {
    const e = {};
    DAYS.forEach((d) => { const err = validateDaySlots(slots.filter((s) => s.day === d)); if (err) e[d] = err; });
    return e;
  }, [slots]);
  const hasErrors = Object.keys(dayErrors).length > 0;

  const toggleDay = (d) => {
    setMsg({ type: "", text: "" });
    setSlots((prev) => (prev.some((s) => s.day === d) ? prev.filter((s) => s.day !== d) : [...prev, { day: d, ...DEFAULT_SLOT }]));
  };
  const addSlot = (d) => {
    const last = byDay(d).sort((a, b) => a.end.localeCompare(b.end)).pop();
    const start = last ? last.end : DEFAULT_SLOT.start;
    const [h, m] = start.split(":").map(Number);
    const endH = Math.min(h + 2, 23);
    setSlots((prev) => [...prev, { day: d, start, end: `${String(endH).padStart(2, "0")}:${String(m).padStart(2, "0")}` }]);
  };
  const editSlot = (i, key, val) => setSlots((prev) => prev.map((s, idx) => (idx === i ? { ...s, [key]: val } : s)));
  const removeSlot = (i) => setSlots((prev) => prev.filter((_, idx) => idx !== i));

  const [conflicts, setConflicts] = useState([]);
  const applyBlock = async (fn, okText) => {
    setConflicts([]); setMsg({ type: "", text: "" });
    try {
      const { data } = await fn();
      setBlocked(data.blockedDates || []);
      setMsg({ type: "success", text: okText });
    } catch (err) {
      setMsg({ type: "error", text: err.response?.data?.message || "Could not update blocked dates." });
      setConflicts(err.response?.data?.conflicts || []);
    }
  };
  // Blocked dates are saved immediately through their own endpoints; the server refuses dates with booked sessions.
  const addBlocked = () => {
    if (!newBlocked || blocked.includes(newBlocked)) return;
    applyBlock(() => api.post("/trainers/me/blocked-dates", { date: newBlocked }), "Date blocked. Clients can no longer book it.");
    setNewBlocked("");
  };
  const removeBlocked = (d) => applyBlock(() => api.delete(`/trainers/me/blocked-dates/${d}`), "Date unblocked.");

  const save = async () => {
    if (saving || hasErrors) return;
    setSaving(true);
    setMsg({ type: "", text: "" });
    try {
      const { data } = await api.put("/trainers/me/availability", { slots });
      setSlots(data.slots || []);
      setMsg({ type: "success", text: "Availability saved successfully." });
    } catch (err) {
      setMsg({ type: "error", text: err.response?.data?.message || "Could not save availability. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-sm text-teal-900/50">Loading...</p>;
  const summary = weeklySummary(slots);
  const activeDays = summary.filter((d) => d.slots.length).length;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
        <div>
          <h2 className="text-2xl text-teal-900">Availability</h2>
          <p className="text-sm text-teal-900/55 mt-0.5 max-w-2xl">
            Set when you can take sessions. Clients can only be booked inside these slots. Availability is not a booking — it only shows when you <em>could</em> conduct sessions.
          </p>
        </div>
        <span className="text-xs text-teal-900/50">{activeDays} day{activeDays === 1 ? "" : "s"} available per week</span>
      </div>

      {msg.text && (
        <p className={`text-sm mb-4 rounded-lg px-3 py-2 ${msg.type === "error" ? "bg-red-50 text-red-700" : "bg-sage-100 text-sage-700"}`}>{msg.text}</p>
      )}

      <div className="grid xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 dash-card !p-4 md:!p-5 space-y-3">
          <h4 className="font-serif text-lg text-teal-900">Weekly Schedule</h4>
          {DAYS.map((d) => {
            const list = byDay(d);
            const on = list.length > 0;
            return (
              <div key={d} className={`rounded-xl border p-3 ${on ? "border-sage-200 bg-white" : "border-sage-100 bg-sage-50/60"}`}>
                <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                  <div className="flex items-center gap-3 sm:w-44 shrink-0">
                    <button
                      type="button" role="switch" aria-checked={on} aria-label={`Toggle ${DAY_NAMES[d]}`}
                      onClick={() => toggleDay(d)}
                      className={`relative w-10 h-6 rounded-full transition-colors shrink-0 ${on ? "bg-teal-800" : "bg-sage-200"}`}
                    >
                      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-4" : ""}`} />
                    </button>
                    <div>
                      <p className="text-sm font-medium text-teal-900">{DAY_NAMES[d]}</p>
                      <p className={`text-[11px] ${on ? "text-sage-600" : "text-teal-900/40"}`}>{on ? "Available" : "Unavailable"}</p>
                    </div>
                  </div>
                  <div className="flex-1 space-y-2 min-w-0">
                    {list.map((s) => (
                      <div key={s.i} className="flex flex-wrap items-center gap-2">
                        <input type="time" aria-label={`${d} start`} className="field !w-auto !py-1.5" value={s.start} onChange={(e) => editSlot(s.i, "start", e.target.value)} />
                        <span className="text-teal-900/40 text-sm">to</span>
                        <input type="time" aria-label={`${d} end`} className="field !w-auto !py-1.5" value={s.end} onChange={(e) => editSlot(s.i, "end", e.target.value)} />
                        <button type="button" onClick={() => removeSlot(s.i)} className="text-xs text-red-500 hover:underline" aria-label="Remove slot">Remove</button>
                      </div>
                    ))}
                    {!on && <p className="text-xs text-teal-900/40 py-1.5">Toggle on to add time slots.</p>}
                    {on && <button type="button" onClick={() => addSlot(d)} className="text-xs font-medium text-teal-800 hover:underline">+ Add another slot</button>}
                    {dayErrors[d] && <p className="text-xs text-red-600">{dayErrors[d]}</p>}
                  </div>
                </div>
              </div>
            );
          })}
          <button onClick={save} disabled={saving || hasErrors} className="btn-primary w-full sm:w-auto sm:min-w-[220px] disabled:opacity-60">
            {saving ? "Saving..." : "Save Availability"}
          </button>
          {hasErrors && <p className="text-xs text-red-600">Fix the highlighted time slots before saving.</p>}
        </div>

        <div className="space-y-6">
          <div className="dash-card">
            <h4 className="font-serif text-lg text-teal-900 mb-3">Weekly Summary</h4>
            <ul className="space-y-1.5 text-sm">
              {summary.map((d) => (
                <li key={d.day} className="flex gap-3">
                  <span className="w-10 font-medium text-teal-900">{d.day}</span>
                  {d.slots.length ? (
                    <span className="text-teal-900/70">{d.slots.map((s) => `${fmt12(s.start)} – ${fmt12(s.end)}`).join(", ")}</span>
                  ) : <span className="text-teal-900/35">Unavailable</span>}
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-teal-900/40 mt-3">Shows saved + unsaved changes. Remember to save.</p>
          </div>

          <div className="dash-card">
            <h4 className="font-serif text-lg text-teal-900 mb-3">Blocked Dates & Holidays</h4>
            <div className="flex gap-2 mb-3">
              <input type="date" className="field" min={new Date().toISOString().slice(0, 10)} value={newBlocked} onChange={(e) => setNewBlocked(e.target.value)} />
              <button type="button" onClick={addBlocked} className="btn-outline !px-4 shrink-0">Add</button>
            </div>
            {conflicts.length > 0 && (
              <ul className="mb-3 text-xs text-red-700 list-disc ml-4">
                {conflicts.map((c) => <li key={c.sessionId}>{c.date} {fmt12(c.time)} · {c.client || "client"} · {c.status}</li>)}
              </ul>
            )}
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {blocked.map((d) => (
                <div key={d} className="flex items-center justify-between bg-sage-50 rounded-lg px-4 py-2 text-sm">
                  <span>{d}</span>
                  <button type="button" onClick={() => removeBlocked(d)} className="text-red-500 text-xs hover:underline">Remove</button>
                </div>
              ))}
              {blocked.length === 0 && <p className="text-sm text-teal-900/45">No blocked dates added.</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
