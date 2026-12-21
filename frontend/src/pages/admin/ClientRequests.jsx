import React, { useEffect, useState } from "react";
import api from "../../api/axios.js";
import SearchBar, { matchesSearch } from "../../components/SearchBar.jsx";
import { PageHeader, Panel, FilterChips, Toolbar, StatusPill, ResponsiveTable, Stack, Notice, fmtDate } from "../../components/admin/AdminUI.jsx";

// Read-only view of the same request state the user and trainer see. The trainer decides; the admin monitors.
// A request never blocks payment, so "User payment" is shown next to it as separate information.
export default function ClientRequests() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("pending");

  const load = () => api.get("/admin/trainer-requests")
    .then((r) => { setRows(r.data); setError(""); })
    .catch(() => setError("We couldn't load trainer requests. Please try again."))
    .finally(() => setLoading(false));
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, []);

  const count = (s) => rows.filter((r) => r.status === s).length;
  const options = [
    { key: "pending", label: "Pending", count: count("pending") },
    { key: "accepted", label: "Accepted", count: count("accepted") },
    { key: "rejected", label: "Rejected", count: count("rejected") },
    { key: "cancelled", label: "Withdrawn", count: count("cancelled") },
    { key: "all", label: "All", count: rows.length },
  ];
  const visible = rows
    .filter((r) => tab === "all" || r.status === tab)
    .filter((r) => matchesSearch(search, r.userId?.fullName, r.userId?.email, r.trainerId?.fullName, r.modality));

  const columns = [
    { header: "User", primary: true, cell: (r) => <Stack main={r.userId?.fullName || "—"} sub={r.userId?.email} /> },
    { header: "Modality", cell: (r) => r.modality },
    { header: "Requested trainer", cell: (r) => <Stack main={r.trainerId?.fullName || "—"} sub={r.trainerId?.trainerId} /> },
    {
      header: "Request status",
      cell: (r) => (
        <div className="space-y-1">
          <StatusPill kind="request" value={r.status} />
          {r.status === "rejected" && r.reason && <p className="text-xs text-teal-900/55 max-w-[220px]">“{r.reason}”</p>}
        </div>
      ),
    },
    { header: "Requested", cell: (r) => fmtDate(r.requestedAt) },
    { header: "Responded", cell: (r) => fmtDate(r.respondedAt) },
    { header: "User payment", cell: (r) => <StatusPill kind="payment" value={r.userId?.paymentStatus || "none"} /> },
  ];

  return (
    <div>
      <PageHeader title="Trainer Requests" subtitle="Every request a user has sent to a trainer. Trainers accept or reject; users can pay at any time." />
      {error && <Notice>{error}</Notice>}
      <Toolbar>
        <FilterChips options={options} value={tab} onChange={setTab} />
        <SearchBar value={search} onChange={setSearch} placeholder="Search user, trainer or modality..." className="lg:!w-80" />
      </Toolbar>
      <Panel flush>
        <ResponsiveTable columns={columns} rows={visible} loading={loading} minWidth={980}
          empty={search.trim() ? "No results found." : "No requests in this view."} />
      </Panel>
    </div>
  );
}
