import React, { useEffect, useMemo, useState } from "react";
import api from "../../api/axios.js";
import SearchBar, { matchesSearch } from "../../components/SearchBar.jsx";
import { PageHeader, Panel, SummaryCard, FilterChips, Toolbar, StatusPill, ResponsiveTable, Stack, Notice, fmtDate, inr } from "../../components/admin/AdminUI.jsx";

const METHOD = { upi: "UPI", credit_card: "Credit card", debit_card: "Debit card", net_banking: "Net banking" };

export default function Payments() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    api.get("/payments/all").then((res) => setPayments(res.data)).catch(() => setError("We couldn't load payments. Please try again.")).finally(() => setLoading(false));
  }, []);

  const stats = useMemo(() => {
    const ok = payments.filter((p) => p.status === "successful");
    return {
      collected: ok.reduce((a, p) => a + (p.amount || 0), 0),
      successful: ok.length,
      pending: payments.filter((p) => ["pending", "processing"].includes(p.status)).length,
      failed: payments.filter((p) => p.status === "failed").length,
    };
  }, [payments]);

  const options = [
    { key: "all", label: "All", count: payments.length },
    { key: "successful", label: "Successful", count: stats.successful },
    { key: "pending", label: "Pending", count: stats.pending },
    { key: "failed", label: "Failed", count: stats.failed },
  ];
  const shown = payments
    .filter((p) => filter === "all" || (filter === "pending" ? ["pending", "processing"].includes(p.status) : p.status === filter))
    .filter((p) => matchesSearch(search, p.userId?.fullName, p.userId?.email, p.planId?.name, p.transactionId));

  const columns = [
    { header: "User", primary: true, cell: (p) => <Stack main={p.userId?.fullName || "—"} sub={p.userId?.email} /> },
    { header: "Plan", cell: (p) => p.planId?.name || "—" },
    { header: "Amount", cell: (p) => <span className="font-medium">{inr(p.amount)}</span> },
    { header: "Method", cell: (p) => METHOD[p.paymentMethod] || "—" },
    { header: "Transaction ID", cell: (p) => <span className="text-xs font-mono text-teal-900/70 break-all">{p.transactionId || "—"}</span> },
    { header: "Status", cell: (p) => <StatusPill kind="payment" value={p.status} /> },
    { header: "Date", cell: (p) => fmtDate(p.paymentDate || p.createdAt) },
  ];

  return (
    <div>
      <PageHeader title="Payments" subtitle="Every plan purchase and its verified status. A payment only counts once it is confirmed as successful." />
      {error && <Notice>{error}</Notice>}
      <div className="grid sm:grid-cols-3 gap-5 mb-6">
        <SummaryCard label="Collected" value={inr(stats.collected)} accent="success" hint="From successful payments" />
        <SummaryCard label="Successful payments" value={stats.successful} />
        <SummaryCard label="Pending or failed" value={stats.pending + stats.failed} accent={stats.failed > 0 ? "danger" : stats.pending > 0 ? "warning" : "default"} hint={`${stats.pending} pending · ${stats.failed} failed`} />
      </div>
      <Toolbar>
        <FilterChips options={options} value={filter} onChange={setFilter} />
        <SearchBar value={search} onChange={setSearch} placeholder="Search user, plan or transaction..." className="lg:!w-80" />
      </Toolbar>
      <Panel flush>
        <ResponsiveTable columns={columns} rows={shown} loading={loading} minWidth={900}
          empty={payments.length === 0 ? "No payments yet." : "No results found."} />
      </Panel>
    </div>
  );
}
