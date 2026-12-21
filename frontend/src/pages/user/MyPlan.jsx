import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api/axios.js";
import StatusBadge from "../../components/StatusBadge.jsx";
import PlanCredits from "../../components/PlanCredits.jsx";

const fmt = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "—");

export default function MyPlan() {
  const [summary, setSummary] = useState(null);
  const [payments, setPayments] = useState([]);
  const [plans, setPlans] = useState([]);
  const [showPlans, setShowPlans] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/users/me/plan-summary")
      .then(async (s) => {
        setSummary(s.data);
        const [p, pl] = await Promise.all([api.get("/payments/my"), api.get("/plans", { params: { modality: s.data.modality } })]);
        setPayments(p.data); setPlans(pl.data);
      })
      .catch(() => setError("We couldn't load your plan details. Please refresh and try again."));
  }, []);

  if (error) return <p className="text-red-600 text-sm">{error}</p>;
  if (!summary) return <p className="text-teal-900/60">Loading...</p>;

  const plan = summary.plan;
  const lastPayment = payments.find((p) => p.status === "successful" && String(p.planId?._id) === String(plan?._id));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl text-teal-900">My Plan</h2>
      </div>

      <PlanCredits summary={summary} />

      {plan && (
        <div className="dash-card grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div><p className="text-teal-900/50">Plan</p><p className="font-medium">{plan.name}</p></div>
          <div><p className="text-teal-900/50">Purchased On</p><p className="font-medium">{fmt(summary.planPurchaseDate)}</p></div>
          <div><p className="text-teal-900/50">Session Length</p><p className="font-medium">{plan.duration}</p></div>
          <div><p className="text-teal-900/50">Payment</p><StatusBadge status={summary.paymentStatus} /></div>
          <div><p className="text-teal-900/50">Amount Paid</p><p className="font-medium">{lastPayment ? `₹${lastPayment.amount}` : `₹${plan.price}`}</p></div>
          <div><p className="text-teal-900/50">Trainer</p><p className="font-medium">{summary.trainer?.fullName || "—"}</p></div>
          <div><p className="text-teal-900/50">Modality</p><p className="font-medium">{summary.modality}</p></div>
          <div><p className="text-teal-900/50">Expiry</p><p className="font-medium">{summary.planValidTill ? fmt(summary.planValidTill) : "None"}</p></div>
        </div>
      )}

      <section>
        <p className="label !mb-3">Need more session days?</p>
        <div className="dash-card space-y-4">
          <p className="text-sm text-teal-900/65">
            Extra session days are added to the days you have left — nothing is lost.
          </p>
          <button onClick={() => setShowPlans(!showPlans)} className="btn-primary">{showPlans ? "Hide Plans" : "View Plans"}</button>
          {showPlans && (
            <div className="grid md:grid-cols-3 gap-4 pt-2">
              {plans.map((p) => (
                <div key={p._id} className="border border-sage-200 rounded-xl p-4 flex flex-col">
                  <p className="font-medium text-teal-900">{p.name}</p>
                  <p className="text-xs text-teal-900/60 flex-1 my-2">{p.description}</p>
                  <p className="text-sm font-medium text-sage-600">{p.sessionCount} session day{p.sessionCount === 1 ? "" : "s"}</p>
                  <p className="text-2xl font-serif text-teal-900 my-2">₹{p.price}</p>
                  <button onClick={() => navigate(`/checkout/${p._id}`)} className="btn-outline !py-2 text-sm">Select Plan</button>
                </div>
              ))}
              {plans.length === 0 && <p className="text-sm text-teal-900/50">No plans are available right now.</p>}
            </div>
          )}
        </div>
      </section>

      {payments.length > 0 && (
        <section>
          <p className="label !mb-3">Payment History</p>
          <div className="dash-card !p-0 overflow-x-auto">
            <table className="w-full text-sm min-w-[520px]">
              <thead><tr className="border-b border-sage-100"><th className="th">Plan</th><th className="th">Amount</th><th className="th">Date</th><th className="th">Status</th></tr></thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p._id} className="border-b border-sage-50 last:border-0">
                    <td className="td">{p.planId?.name}</td>
                    <td className="td">₹{p.amount}</td>
                    <td className="td">{fmt(p.paymentDate || p.createdAt)}</td>
                    <td className="td"><StatusBadge status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
