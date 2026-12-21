import React, { useEffect, useMemo, useState } from "react";
import api from "../../api/axios.js";
import SearchBar, { matchesSearch } from "../../components/SearchBar.jsx";
import { MODALITIES } from "../../constants/modalities.js";
import { dateKey, fmt12, weeklySummary } from "../../utils/availability.js";

// Read-only admin view of trainer availability. Uses the same backend logic as booking/calendar.
export default function TrainerAvailability() {
  const [date, setDate] = useState(dateKey(new Date()));
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [modality, setModality] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    api.get("/sessions/availability-overview", { params: { date } })
      .then((res) => { setRows(res.data.trainers); setError(""); })
      .catch(() => setError("Could not load trainer availability."))
      .finally(() => setLoading(false));
  }, [date]);

  const shown = useMemo(
    () => rows.filter((r) => matchesSearch(search, r.fullName, r.trainerId) && (!modality || r.modality === modality)),
    [rows, search, modality]
  );

  const state = (d) =>
    d.blocked ? { label: "Blocked date", tone: "bg-red-100 text-red-700" }
    : d.windows.length === 0 ? { label: "Unavailable", tone: "bg-sage-100 text-teal-900/60" }
    : d.freeCount === 0 ? { label: "Fully booked", tone: "bg-gold-300/50 text-earth-700" }
    : { label: `${d.freeCount} free slot${d.freeCount === 1 ? "" : "s"}`, tone: "bg-sage-200 text-sage-700" };

  return (
    <div>
      <div className="flex flex-col lg:flex-row lg:items-end gap-3 mb-5">
        <div className="flex-1">
          <label className="label">Check date</label>
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="field sm:!w-48" />
        </div>
        <div>
          <label className="label">Modality</label>
          <select value={modality} onChange={(e) => setModality(e.target.value)} className="field lg:!w-64">
            <option value="">All modalities</option>
            {MODALITIES.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <SearchBar value={search} onChange={setSearch} placeholder="Search trainer name..." />
      </div>

      {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
      {loading && <p className="text-sm text-teal-900/50">Loading...</p>}

      <div className="grid xl:grid-cols-2 gap-5">
        {shown.map((r) => {
          const st = state(r.day);
          return (
            <div key={r._id} className="card !p-5 hover:!translate-y-0">
              <div className="flex justify-between items-start gap-3 mb-3">
                <div className="min-w-0">
                  <p className="font-medium text-teal-900 truncate">{r.fullName}</p>
                  <p className="text-xs text-teal-900/55">{r.modality} · {r.trainerId}</p>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className={`badge ${st.tone}`}>{st.label}</span>
                  {r.status !== "active" && <span className="badge bg-red-100 text-red-700">inactive</span>}
                </div>
              </div>

              <p className="label">Weekly availability</p>
              <ul className="text-sm space-y-1 mb-4">
                {weeklySummary(r.weekly.slots).map((d) => (
                  <li key={d.day} className="flex gap-3">
                    <span className="w-9 font-medium text-teal-900">{d.day}</span>
                    {d.slots.length ? <span className="text-teal-900/70">{d.slots.map((s) => `${fmt12(s.start)} – ${fmt12(s.end)}`).join(", ")}</span>
                      : <span className="text-teal-900/30">Unavailable</span>}
                  </li>
                ))}
              </ul>

              <div className="pt-3 border-t border-sage-100">
                <p className="label">On {date} ({r.day.dayKey})</p>
                {r.day.blocked && <p className="text-sm text-red-600">Trainer blocked this date.</p>}
                {!r.day.blocked && r.day.windows.length === 0 && <p className="text-sm text-teal-900/45">Not available on this day.</p>}
                {r.day.slots.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {r.day.slots.map((sl) => (
                      <span key={sl.time} className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                        sl.status === "free" ? "border-sage-300 text-sage-700 bg-sage-50" : "border-teal-800 bg-teal-800 text-cream"
                      }`}>{fmt12(sl.time)}{sl.status === "booked" ? " · booked" : ""}</span>
                    ))}
                  </div>
                )}
                {r.day.sessions.length > 0 && (
                  <p className="text-xs text-teal-900/60">
                    Sessions: {r.day.sessions.map((s) => `${fmt12(s.time)} ${s.client} (${s.status})`).join("; ")}
                  </p>
                )}
                {r.day.conflicts.map((c, i) => <p key={i} className="text-xs text-red-600 mt-1">⚠ {c.message}</p>)}
                {r.weekly.blockedDates?.length > 0 && (
                  <p className="text-[11px] text-teal-900/45 mt-2">Blocked dates: {r.weekly.blockedDates.slice(0, 6).join(", ")}{r.weekly.blockedDates.length > 6 ? "…" : ""}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {!loading && shown.length === 0 && (
        <p className="text-sm text-teal-900/50 text-center py-10">{rows.length === 0 ? "No trainers yet." : "No results found. Try a different name or modality."}</p>
      )}
    </div>
  );
}
