import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/axios.js";
import { PageHeader, Panel, SummaryCard, StatusPill, ResponsiveTable, Stack, Notice, fmtDate, inr } from "../../components/admin/AdminUI.jsx";

// One API call (GET /admin/overview) feeds the whole page. Detail lives on the dedicated pages; this page only shows
// totals, what needs attention, and the latest activity, so nothing is repeated across sections.
export default function Overview() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    const load = () => api.get("/admin/overview")
      .then((res) => { if (alive) { setStats(res.data); setError(""); } })
      .catch(() => alive && setError("We couldn't load the overview. Please refresh and try again."));
    load();
    const t = setInterval(load, 30000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  if (error && !stats) return <Notice>{error}</Notice>;
  if (!stats) {
    return (
      <div aria-busy="true">
        <PageHeader title="Overview" />
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5">{[0, 1, 2, 3].map((i) => <div key={i} className="h-32 rounded-2xl bg-sage-100/70 animate-pulse" />)}</div>
      </div>
    );
  }

  const attention = [
    stats.usersNeedingTrainer > 0 && { to: "/admin/users?filter=rejected", text: `${stats.usersNeedingTrainer} user${stats.usersNeedingTrainer === 1 ? " was" : "s were"} rejected and still need a trainer` },
    stats.needsReview > 0 && { to: "/admin/sessions", text: `${stats.needsReview} session${stats.needsReview === 1 ? " needs" : "s need"} your review` },
    stats.failedPayments > 0 && { to: "/admin/payments", text: `${stats.failedPayments} failed payment${stats.failedPayments === 1 ? "" : "s"}` },
  ].filter(Boolean);

  const requestCols = [
    { header: "User", primary: true, cell: (r) => <Stack main={r.userId?.fullName || "—"} sub={r.userId?.email} /> },
    { header: "Requested trainer", cell: (r) => <Stack main={r.trainerId?.fullName || "—"} sub={r.modality} /> },
    { header: "Requested", cell: (r) => fmtDate(r.requestedAt) },
    { header: "Payment", cell: (r) => <StatusPill kind="payment" value={r.userId?.paymentStatus || "none"} /> },
  ];
  const paymentCols = [
    { header: "User", primary: true, cell: (p) => <Stack main={p.userId?.fullName || "—"} sub={p.userId?.email} /> },
    { header: "Plan", cell: (p) => p.planId?.name || "—" },
    { header: "Amount", cell: (p) => <span className="font-medium">{inr(p.amount)}</span> },
    { header: "Status", cell: (p) => <StatusPill kind="payment" value={p.status} /> },
    { header: "Date", cell: (p) => fmtDate(p.paymentDate || p.createdAt) },
  ];

  const glance = [
    ["Upcoming", stats.upcomingSessions],
    ["Completed", stats.completedSessions],
    ["Cancelled", stats.cancelledSessions],
    ["Trainer no-shows", stats.trainerNoShows],
    ["Client no-shows", stats.clientNoShows],
    ["Session days left", stats.remainingCredits],
  ];

  return (
    <div>
      <PageHeader title="Overview" subtitle="What needs your attention today, and how the platform is doing." />

      {attention.length > 0 && (
        <div className="mb-6 rounded-2xl border border-gold-400/60 bg-gold-300/20 px-5 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-earth-700 mb-2">Needs your attention</p>
          <ul className="flex flex-col sm:flex-row sm:flex-wrap gap-x-6 gap-y-1.5">
            {attention.map((a) => (
              <li key={a.to + a.text}><Link to={a.to} className="text-sm text-teal-900 hover:text-teal-800 underline underline-offset-4 decoration-teal-800/30">{a.text}</Link></li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-6">
        <SummaryCard label="Total Users" value={stats.totalUsers} hint={`${stats.usersAwaitingPayment} awaiting first payment`} to="/admin/users" />
        <SummaryCard label="Total Trainers" value={stats.totalTrainers} hint={`${stats.activePlans} active plan${stats.activePlans === 1 ? "" : "s"}`} to="/admin/trainers" />
        <SummaryCard label="Pending Trainer Requests" value={stats.pendingClientRequests} accent={stats.pendingClientRequests > 0 ? "warning" : "default"}
          hint={stats.pendingClientRequests > 0 ? "Waiting for a trainer's reply" : "All caught up"} to="/admin/requests" />
        <SummaryCard label="Revenue Collected" value={inr(stats.revenue)} accent="success" hint={`${stats.successfulPayments} successful payment${stats.successfulPayments === 1 ? "" : "s"}`} to="/admin/payments" />
      </div>

      <div className="grid xl:grid-cols-3 gap-6 mb-6">
        <Panel className="xl:col-span-2" flush title="Pending trainer requests" subtitle="Trainers accept or reject these from their own dashboard."
          action={<Link to="/admin/requests" className="text-teal-800 font-medium hover:underline">View all</Link>}>
          <ResponsiveTable columns={requestCols} rows={stats.pendingRequests} minWidth={640} empty="No pending requests. Every request has been answered." />
        </Panel>

        <Panel title="Sessions at a glance" subtitle="Across all trainers"
          action={<Link to="/admin/sessions" className="text-teal-800 font-medium hover:underline">Open</Link>}>
          <dl className="divide-y divide-sage-100">
            {glance.map(([label, value]) => (
              <div key={label} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                <dt className="text-sm text-teal-900/65">{label}</dt>
                <dd className="font-serif text-2xl text-teal-900">{value}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      <Panel flush title="Recent payments" action={<Link to="/admin/payments" className="text-teal-800 font-medium hover:underline">View all</Link>}>
        <ResponsiveTable columns={paymentCols} rows={stats.recentPayments} minWidth={640} empty="No payments yet." />
      </Panel>
    </div>
  );
}
