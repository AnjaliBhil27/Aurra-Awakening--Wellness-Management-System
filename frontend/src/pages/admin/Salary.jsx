import React, { useEffect, useState } from "react";
import api from "../../api/axios.js";
import Modal from "../../components/Modal.jsx";
import { PageHeader } from "../../components/admin/AdminUI.jsx";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const fmt = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—");
const monthLabel = (m) => new Date(`${m}-01T00:00:00`).toLocaleString("default", { month: "long", year: "numeric" });
const badge = (s) => `adm-pill ${s === "PAID" ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : s === "APPROVED" ? "bg-sage-100 text-teal-800 ring-1 ring-sage-200" : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"}`;
const label = (s) => s.charAt(0) + s.slice(1).toLowerCase();
const rateText = (r) => (r.sessionRate == null ? "Mixed" : inr(r.sessionRate));
const METHODS = ["Bank Transfer", "UPI", "Cash", "Cheque", "Other"];

export default function Salary() {
  const [rows, setRows] = useState([]);
  const [month, setMonth] = useState("");
  const [error, setError] = useState("");
  const [sel, setSel] = useState(null);

  const load = () =>
    api.get("/admin/salary").then((r) => setRows(r.data)).catch(() => setError("Could not load payroll data."));
  useEffect(() => { load(); }, []);

  const months = [...new Set(rows.map((r) => r.month))];
  const shown = month ? rows.filter((r) => r.month === month) : rows;

  return (
    <div>
      <PageHeader title="Payroll" subtitle="Monthly trainer earnings, bonuses, deductions and payment status."
        actions={
          <select className="field !w-auto" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Filter by month">
            <option value="">All months</option>
            {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </select>
        } />
      {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
      <div className="adm-card overflow-x-auto">
        <table className="w-full text-sm min-w-[1100px]">
          <thead>
            <tr>
              {["Trainer", "Month", "Completed Sessions", "Session Rate", "Earnings", "Bonus", "Deduction", "Net Payable", "Status", "Action"].map((h) => (
                <th key={h} className="adm-th">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.trainerId + r.month} className="adm-row">
                <td className="adm-td">{r.trainerName}</td>
                <td className="adm-td">{monthLabel(r.month)}</td>
                <td className="adm-td">{r.completedSessions}</td>
                <td className="adm-td">{rateText(r)}</td>
                <td className="adm-td">{inr(r.earnedSalary)}</td>
                <td className="adm-td">{inr(r.bonus)}</td>
                <td className="adm-td">{inr(r.deduction)}</td>
                <td className="adm-td font-medium">{inr(r.netSalary)}</td>
                <td className="adm-td"><span className={badge(r.paymentStatus)}>{label(r.paymentStatus)}</span></td>
                <td className="adm-td"><button onClick={() => setSel(r)} className="text-sage-600 hover:underline text-xs">View</button></td>
              </tr>
            ))}
            {shown.length === 0 && <tr><td colSpan="10" className="px-6 py-10 text-center text-teal-900/45">No payroll records found.</td></tr>}
          </tbody>
        </table>
      </div>
      {sel && <DetailModal row={sel} onClose={() => setSel(null)} onSaved={(r) => { setSel(r); load(); }} />}
    </div>
  );
}

function DetailModal({ row, onClose, onSaved }) {
  const [f, setF] = useState({
    bonus: row.bonus || 0,
    deduction: row.manualDeduction || 0, // manual only: automatic attendance deductions are shown separately and must not be re-saved
    paymentDate: row.paymentDate ? row.paymentDate.slice(0, 10) : new Date().toISOString().slice(0, 10),
    paymentMethod: row.paymentMethod || "Bank Transfer",
    transactionId: row.transactionId || "",
    remarks: row.remarks || "",
  });
  const [rate, setRate] = useState(row.sessionRate ?? "");
  const [sessions, setSessions] = useState([]);
  const [adjustments, setAdjustments] = useState([]);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const st = row.paymentStatus;

  useEffect(() => {
    api.get(`/admin/salary/${row.trainerId}/${row.month}/sessions`).then((r) => setSessions(r.data)).catch(() => {});
    api.get(`/admin/salary/${row.trainerId}/${row.month}/adjustments`).then((r) => setAdjustments(r.data)).catch(() => {});
  }, [row.trainerId, row.month, row.completedSessions, row.attendanceDeduction]);

  const saveRate = async () => {
    setErr(""); setMsg("");
    try {
      await api.patch(`/admin/salary/${row.trainerId}/rate`, { sessionRate: rate });
      setMsg("Rate updated — applies to future completed sessions only.");
    } catch (e) { setErr(e.response?.data?.message || "Could not update rate"); }
  };
  const save = async (status) => {
    setErr(""); setMsg("");
    try {
      const r = await api.put(`/admin/salary/${row.trainerId}/${row.month}`, { ...f, status });
      onSaved(r.data); setMsg("Saved.");
    } catch (e) { setErr(e.response?.data?.message || "Could not save"); }
  };

  const items = [
    ["Trainer", `${row.trainerName} (${row.trainerCode})`], ["Month", monthLabel(row.month)],
    ["Completed Sessions", row.completedSessions], ["Session Rate", rateText(row)],
    ["Session Earnings", inr(row.earnedSalary)], ["Bonus", inr(row.bonus)],
    ["Manual Deduction", inr(row.manualDeduction)], ["Attendance Deductions (auto)", inr(row.attendanceDeduction)],
    ["Paid Client No-Shows", row.clientNoShowSessions || 0], ["Total Deduction", inr(row.deduction)], ["Net Payable", inr(row.netSalary)],
    ["Status", label(st)], ["Approved On", fmt(row.approvedAt)],
    ["Payment Date", fmt(row.paymentDate)], ["Payment Method", row.paymentMethod || "—"],
    ["Transaction ID", row.transactionId || "—"], ["Remarks", row.remarks || "—"],
  ];

  return (
    <Modal open wide onClose={onClose} title="Payroll Details">
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
        {items.map(([l, v]) => (
          <div key={l}>
            <p className="text-xs uppercase text-teal-900/45">{l}</p>
            <p className="text-teal-900 font-medium">{v}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 pt-4 border-t border-sage-100">
        <p className="text-xs uppercase tracking-wide text-teal-900/50 mb-2">Attendance Deductions ({adjustments.length})</p>
        <div className="max-h-44 overflow-y-auto text-xs">
          <table className="w-full">
            <thead><tr className="text-left text-teal-900/50"><th className="py-1">Session</th><th>Client</th><th>Outcome</th><th>Original</th><th>Deducted</th><th>Reason</th></tr></thead>
            <tbody>
              {adjustments.map((a) => (
                <tr key={a._id} className="border-t border-sage-50 align-top">
                  <td className="py-1">{a.sessionDate} {a.time}</td><td>{a.clientName || "—"}</td><td>{a.outcome}</td><td>{inr(a.originalAmount)}</td>
                  <td className={a.status === "waived" ? "line-through text-teal-900/40" : "text-red-600"}>-{inr(a.amount)}{a.status === "waived" ? " (waived)" : ""}</td><td>{a.reason}</td>
                </tr>
              ))}
              {adjustments.length === 0 && <tr><td colSpan="6" className="py-2 text-teal-900/45">No attendance deductions.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-5 pt-4 border-t border-sage-100">
        <p className="text-xs uppercase tracking-wide text-teal-900/50 mb-2">Completed Sessions ({sessions.length})</p>
        <div className="max-h-44 overflow-y-auto text-xs">
          <table className="w-full">
            <thead><tr className="text-left text-teal-900/50"><th className="py-1">Date</th><th>Client</th><th>Rate</th><th>Earning</th></tr></thead>
            <tbody>
              {sessions.map((e) => (
                <tr key={e._id} className="border-t border-sage-50">
                  <td className="py-1">{e.sessionDate} {e.time}</td><td>{e.clientName || "—"}</td><td>{inr(e.sessionRate)}</td><td>{inr(e.earning)}{e.earningType === "client_no_show" ? " (client no-show)" : ""}</td>
                </tr>
              ))}
              {sessions.length === 0 && <tr><td colSpan="4" className="py-2 text-teal-900/45">No completed sessions.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-5 pt-4 border-t border-sage-100">
        <p className="text-xs uppercase tracking-wide text-teal-900/50 mb-3">Update Payroll</p>
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="text-xs text-teal-900/50">Trainer Per Session Rate (₹) — future sessions only</label>
            <div className="flex gap-2">
              <input type="number" min="0" className="field" value={rate} onChange={(e) => setRate(e.target.value)} />
              <button onClick={saveRate} className="text-xs text-sage-600 hover:underline">Save</button>
            </div>
          </div>
          <div>
            <label className="text-xs text-teal-900/50">Bonus (₹)</label>
            <input type="number" min="0" disabled={st !== "PENDING"} className="field" value={f.bonus} onChange={set("bonus")} />
          </div>
          <div>
            <label className="text-xs text-teal-900/50">Deduction (₹)</label>
            <input type="number" min="0" disabled={st !== "PENDING"} className="field" value={f.deduction} onChange={set("deduction")} />
          </div>
          {st === "APPROVED" && (
            <>
              <div>
                <label className="text-xs text-teal-900/50">Payment Date</label>
                <input type="date" className="field" value={f.paymentDate} onChange={set("paymentDate")} />
              </div>
              <div>
                <label className="text-xs text-teal-900/50">Payment Method</label>
                <select className="field" value={f.paymentMethod} onChange={set("paymentMethod")}>
                  {METHODS.map((m) => <option key={m}>{m}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs text-teal-900/50">Transaction / Reference ID</label>
                <input className="field" value={f.transactionId} onChange={set("transactionId")} />
              </div>
            </>
          )}
          {st !== "PAID" && (
            <div className="sm:col-span-2">
              <label className="text-xs text-teal-900/50">Payment Remarks (optional)</label>
              <input className="field" value={f.remarks} onChange={set("remarks")} />
            </div>
          )}
        </div>
        {err && <p className="text-red-600 text-xs mt-3">{err}</p>}
        {msg && <p className="text-sage-700 text-xs mt-3">{msg}</p>}
        <div className="flex justify-end gap-3 mt-4">
          <button onClick={onClose} className="text-sm text-teal-900/60">Close</button>
          {st === "PENDING" && (
            <>
              <button onClick={() => save("PENDING")} className="text-sm text-sage-600 hover:underline">Save Adjustments</button>
              <button onClick={() => save("APPROVED")} className="btn-primary !py-2 !px-4 text-sm">Approve Payroll</button>
            </>
          )}
          {st === "APPROVED" && <button onClick={() => save("PAID")} className="btn-primary !py-2 !px-4 text-sm">Mark as Paid</button>}
        </div>
      </div>
    </Modal>
  );
}
