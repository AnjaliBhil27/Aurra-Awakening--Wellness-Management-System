import React, { useEffect, useState } from "react";
import api from "../../api/axios.js";
import StatusBadge from "../../components/StatusBadge.jsx";
import SearchBar, { matchesSearch } from "../../components/SearchBar.jsx";
import AttendanceInfo from "../../components/AttendanceInfo.jsx";
import { fmtStamp, inr, isCancelled, TRAINER_NO_SHOW } from "../../utils/sessionStatus.js";
import { PageHeader, Panel, Toolbar, ResponsiveTable, Stack, Notice } from "../../components/admin/AdminUI.jsx";

const FILTERS = ["All", "Pending", "Confirmed", "Scheduled", "Completed", "Cancelled", "Cancelled - Trainer No Show", "Cancelled - Client No Show", "Needs review"];

const salaryText = (s) => {
  const a = s.salaryAdjustment;
  if (!a || a.action === "none") return "—";
  if (a.action === "paid") return `Paid ${inr(a.amount)}`;
  if (a.action === "deducted") return `Deducted -${inr(a.amount)} (original ${inr(a.originalAmount)})`;
  return `Deduction waived (original ${inr(a.originalAmount)})`;
};
const creditText = (s) => (s.creditAdjustment?.action === "deducted" ? "1 session day deducted" : isCancelled(s) || s.status === "Completed" ? "No deduction" : "—");

export default function Sessions() {
  const [sessions, setSessions] = useState([]);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(null);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);

  const load = () => api.get("/sessions/all").then((res) => setSessions(res.data)).catch(() => {}).finally(() => setLoading(false));
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, []);

  const review = async (id, action) => {
    const note = window.prompt(action === "waive_deduction" ? "Reason for waiving the trainer's deduction:" : "Review note (optional):") ;
    if (note === null) return;
    try { await api.patch(`/sessions/${id}/review`, { action, note }); setMsg("Updated."); load(); }
    catch (e) { setMsg(e.response?.data?.message || "Could not update"); }
  };

  const rows = (filter === "All" ? sessions : filter === "Needs review" ? sessions.filter((s) => s.needsAdminReview) : sessions.filter((s) => s.status === filter))
    .filter((s) => matchesSearch(search, s.userId?.fullName, s.trainerId?.fullName, s.modality));

  const columns = [
    { header: "User", primary: true, cell: (s) => s.userId?.fullName || "—" },
    { header: "Trainer", cell: (s) => s.trainerId?.fullName || "Unassigned" },
    { header: "Modality", cell: (s) => s.modality },
    { header: "When", cell: (s) => <Stack main={s.date} sub={s.time} /> },
    {
      header: "Outcome",
      cell: (s) => (
        <div className="space-y-1">
          <StatusBadge status={s.status} />
          {s.needsAdminReview && <p className="text-[11px] text-amber-700 font-semibold">Needs review</p>}
        </div>
      ),
    },
    { header: "Attendance", cell: (s) => <AttendanceInfo s={s} viewer="admin" /> },
    {
      header: "", actions: true, className: "text-right",
      cell: (s) => <button onClick={() => setOpen(open === s._id ? null : s._id)} className="text-teal-800 font-medium text-xs hover:underline">{open === s._id ? "Hide details" : "Details"}</button>,
    },
  ];

  const details = (s) => (
    <>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3 text-xs">
        <Info l="Scheduled" v={`${s.date} ${s.time} (${s.durationMinutes || 45} min, ${s.timezone || "default tz"})`} />
        <Info l="Trainer join deadline" v={fmtStamp(s.trainerDeadlineAt, s.timezone)} />
        <Info l="Trainer joined at" v={fmtStamp(s.trainerJoinedAt, s.timezone)} />
        <Info l="Client joined at" v={fmtStamp(s.clientJoinedAt, s.timezone)} />
        <Info l="Trainer attendance" v={s.trainerAttendance} />
        <Info l="Client attendance" v={s.clientAttendance} />
        <Info l="Cancellation reason" v={s.cancellationReason || "—"} />
        <Info l="Client credit adjustment" v={creditText(s)} />
        <Info l="Trainer salary adjustment" v={salaryText(s)} />
        {s.trainerLateJoinAttemptAt && <Info l="Trainer late join attempt" v={fmtStamp(s.trainerLateJoinAttemptAt, s.timezone)} />}
        {s.reviewReason && <Info l="Review flag" v={`${s.reviewReason}${s.reviewNote ? ` — ${s.reviewNote}` : ""}`} />}
      </div>
      {(s.needsAdminReview || s.status === TRAINER_NO_SHOW) && (
        <div className="flex flex-wrap gap-3 mt-4">
          {s.status === TRAINER_NO_SHOW && s.salaryAdjustment?.action === "deducted" && (
            <button onClick={() => review(s._id, "waive_deduction")} className="btn-outline !py-1.5 !px-4 text-xs">Waive trainer deduction</button>
          )}
          {s.needsAdminReview && <button onClick={() => review(s._id, "dismiss")} className="btn-outline !py-1.5 !px-4 text-xs">Mark reviewed</button>}
        </div>
      )}
    </>
  );

  return (
    <div>
      <PageHeader title="Sessions" subtitle="Every booked session with its attendance and outcome. Open Details for the full audit trail." />
      <Toolbar>
        <SearchBar value={search} onChange={setSearch} placeholder="Search user or trainer name..." className="lg:!w-80" />
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by outcome" className="field !w-full sm:!w-auto !py-2 text-sm">
          {FILTERS.map((f) => <option key={f}>{f}</option>)}
        </select>
      </Toolbar>
      {msg && <Notice tone={msg === "Updated." ? "success" : "danger"}>{msg}</Notice>}
      <Panel flush>
        <ResponsiveTable columns={columns} rows={rows} loading={loading} minWidth={980} empty="No sessions found."
          expandedKey={open} renderExpanded={details} />
      </Panel>
    </div>
  );
}

const Info = ({ l, v }) => (
  <div><p className="uppercase text-teal-900/45 text-[10px]">{l}</p><p className="text-teal-900 font-medium break-words">{v}</p></div>
);
