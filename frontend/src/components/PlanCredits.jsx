import React from "react";

const Stat = ({ label, value, tone = "text-teal-900" }) => (
  <div className="rounded-xl bg-sage-50 px-4 py-3">
    <p className="text-[11px] uppercase tracking-wide text-teal-900/45">{label}</p>
    <p className={`text-2xl font-serif ${tone}`}>{value}</p>
  </div>
);

// Plan + session-day balance. Every number comes from GET /users/me/plan-summary (live DB data).
export default function PlanCredits({ summary, compact = false }) {
  if (!summary) return <div className="dash-card text-sm text-teal-900/50">Loading plan details...</div>;
  const { plan, total, used, remaining, reserved, upcoming, completed } = summary;
  const pct = total ? Math.min(100, Math.round((used / total) * 100)) : 0;
  return (
    <div className="dash-card">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <p className="label !mb-1">Your Plan</p>
          <h4 className="text-xl text-teal-900">{plan?.name || "No plan purchased"}</h4>
          <p className="text-xs text-teal-900/55 mt-0.5">
            {summary.modality}{summary.trainer ? ` · Trainer: ${summary.trainer.fullName}` : ""}
          </p>
        </div>
        <div className="text-right">
          <p className="text-3xl font-serif text-teal-900 leading-none">{remaining}</p>
          <p className="text-[11px] uppercase tracking-wide text-teal-900/45 mt-1">session day{remaining === 1 ? "" : "s"} left</p>
        </div>
      </div>
      <div className="progress-track mb-1.5"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
      <p className="text-xs text-teal-900/55 mb-4">{used} of {total} session days completed</p>
      <div className={`grid gap-3 ${compact ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 lg:grid-cols-4"}`}>
        <Stat label="Total" value={total} />
        <Stat label="Used" value={used} />
        <Stat label="Remaining" value={remaining} tone="text-sage-600" />
        <Stat label="Upcoming" value={upcoming} tone="text-earth-500" />
      </div>
      <p className="text-xs text-teal-900/50 mt-3">
        {completed} completed · {reserved} booked and waiting · {summary.bookable} still free to book.
        Your session days never expire by date — use them whenever you like.
      </p>
      {summary.planValidTill && (
        <p className="text-xs text-earth-500 mt-1">This plan has an expiry date: {new Date(summary.planValidTill).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</p>
      )}
    </div>
  );
}
