import React, { useEffect, useState } from "react";
import api from "../../api/axios.js";
import StatCard from "../../components/StatCard.jsx";
import { inr as inrFmt } from "../../utils/sessionStatus.js";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const fmt = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—");
const monthLabel = (m) => new Date(`${m}-01T00:00:00`).toLocaleString("default", { month: "long", year: "numeric" });
const badge = (s) => `badge ${s === "PAID" ? "bg-sage-200 text-sage-700" : s === "APPROVED" ? "bg-teal-100 text-teal-900" : "bg-gold-300/40 text-earth-700"}`;
const label = (s) => s.charAt(0) + s.slice(1).toLowerCase();

export default function Salary() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = () =>
    api.get("/trainers/me/salary").then((r) => { setData(r.data); setError(""); }).catch(() => setError("Could not load earnings."));

  // Real-time: refresh every 10s and whenever the tab regains focus
  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    window.addEventListener("focus", load);
    return () => { clearInterval(t); window.removeEventListener("focus", load); };
  }, []);

  return (
    <div>
      <h2 className="text-2xl text-teal-900 mb-6">Earnings</h2>
      {error && <p className="text-red-600 text-sm">{error}</p>}
      {!data && !error && <p className="text-sm text-teal-900/40">Loading...</p>}
      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
            <StatCard label="Completed Sessions This Month" value={data.completedThisMonth} />
            <StatCard label="Per Session Rate" value={inr(data.sessionRate)} />
            <StatCard label="Current Month Earnings" value={inr(data.currentMonthEarnings)} accent />
            <StatCard label="Pending Payout" value={inr(data.pendingPayout)} />
            <StatCard label="Total Paid Amount" value={inr(data.totalPaid)} />
            <StatCard label="Attendance Deductions (This Month)" value={inr(data.currentMonthAttendanceDeductions)} />
            <StatCard label="Paid Client No-Shows (This Month)" value={data.currentMonthClientNoShows || 0} />
            <StatCard
              label="Last Payment"
              value={data.lastPayment ? inr(data.lastPayment.amount) : "—"}
            />
          </div>
          {data.lastPayment && (
            <p className="text-xs text-teal-900/50 -mt-5 mb-8">
              Last payment: {monthLabel(data.lastPayment.month)} · paid on {fmt(data.lastPayment.date)}
            </p>
          )}

          <h3 className="text-lg text-teal-900 mb-3">Payment History</h3>
          <div className="card !p-0 overflow-x-auto mb-8">
            <table className="w-full text-sm min-w-[700px]">
              <thead>
                <tr className="text-left text-teal-900/50 border-b border-sage-100">
                  {["Month", "Sessions", "Earnings", "Bonus", "Deduction", "Net Payable", "Status"].map((h) => (
                    <th key={h} className="px-6 py-4">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.months.map((m) => (
                  <tr key={m.month} className="border-b border-sage-50 last:border-0">
                    <td className="px-6 py-4">{monthLabel(m.month)}</td>
                    <td className="px-6 py-4">{m.completedSessions}</td>
                    <td className="px-6 py-4">{inr(m.earnedSalary)}</td>
                    <td className="px-6 py-4">{inr(m.bonus)}</td>
                    <td className="px-6 py-4">{inr(m.deduction)}</td>
                    <td className="px-6 py-4 font-medium">{inr(m.netSalary)}</td>
                    <td className="px-6 py-4"><span className={badge(m.paymentStatus)}>{label(m.paymentStatus)}</span></td>
                  </tr>
                ))}
                {data.months.length === 0 && <tr><td colSpan="7" className="px-6 py-8 text-center text-teal-900/45">No earnings yet.</td></tr>}
              </tbody>
            </table>
          </div>

          <h3 className="text-lg text-teal-900 mb-3">Recent Session Earnings</h3>
          <div className="card !p-0 overflow-x-auto">
            <table className="w-full text-sm min-w-[600px]">
              <thead>
                <tr className="text-left text-teal-900/50 border-b border-sage-100">
                  {["Date", "Client", "Rate", "Earning"].map((h) => <th key={h} className="px-6 py-4">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {data.recentEarnings.map((e) => (
                  <tr key={e._id} className="border-b border-sage-50 last:border-0">
                    <td className="px-6 py-3">{e.sessionDate} {e.time}{e.earningType === "client_no_show" && <span className="ml-2 badge bg-orange-200 text-orange-800">Client no-show (paid)</span>}</td>
                    <td className="px-6 py-3">{e.clientName || "—"}</td>
                    <td className="px-6 py-3">{inr(e.sessionRate)}</td>
                    <td className="px-6 py-3 font-medium">{inr(e.earning)}</td>
                  </tr>
                ))}
                {data.recentEarnings.length === 0 && <tr><td colSpan="4" className="px-6 py-8 text-center text-teal-900/45">No completed sessions yet.</td></tr>}
              </tbody>
            </table>
          </div>

          <h3 className="text-lg text-teal-900 mt-8 mb-3">Attendance Deductions</h3>
          <div className="card !p-0 overflow-x-auto">
            <table className="w-full text-sm min-w-[600px]">
              <thead>
                <tr className="text-left text-teal-900/50 border-b border-sage-100">
                  {["Session", "Client", "Original amount", "Deducted", "Reason", "Status"].map((h) => <th key={h} className="px-6 py-4">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {(data.recentAdjustments || []).map((a) => (
                  <tr key={a._id} className="border-b border-sage-50 last:border-0">
                    <td className="px-6 py-3">{a.sessionDate} {a.time}</td>
                    <td className="px-6 py-3">{a.clientName || "—"}</td>
                    <td className="px-6 py-3">{inrFmt(a.originalAmount)}</td>
                    <td className={`px-6 py-3 font-medium ${a.status === "waived" ? "line-through text-teal-900/40" : "text-red-600"}`}>-{inrFmt(a.amount)}</td>
                    <td className="px-6 py-3 text-xs max-w-[260px]">{a.reason}</td>
                    <td className="px-6 py-3">{a.status === "waived" ? "Waived by Admin" : "Applied"}</td>
                  </tr>
                ))}
                {(data.recentAdjustments || []).length === 0 && <tr><td colSpan="6" className="px-6 py-8 text-center text-teal-900/45">No attendance deductions.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
