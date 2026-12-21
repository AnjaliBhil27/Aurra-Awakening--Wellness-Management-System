import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../../api/axios.js";
import Modal from "../../components/Modal.jsx";
import SearchBar, { matchesSearch } from "../../components/SearchBar.jsx";
import { PageHeader, Panel, FilterChips, Toolbar, StatusPill, ResponsiveTable, Stack, Notice, fmtDate } from "../../components/admin/AdminUI.jsx";

// trainerRequestStatus, registrationStatus and paymentStatus are three independent statuses: a user can be
// registered and paid while their trainer request is still pending or was rejected.
export default function Users() {
  const [params, setParams] = useSearchParams();
  const filter = params.get("filter") || "all";
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [loadError, setLoadError] = useState("");
  const [assignTarget, setAssignTarget] = useState(null);
  const [eligibleTrainers, setEligibleTrainers] = useState([]);
  const [selectedTrainer, setSelectedTrainer] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => api.get("/admin/users")
    .then((res) => { setUsers(res.data); setLoadError(""); })
    .catch(() => setLoadError("We couldn't load users. Please try again."))
    .finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const counts = useMemo(() => ({
    all: users.length,
    pending: users.filter((u) => u.trainerRequestStatus === "pending").length,
    rejected: users.filter((u) => u.trainerRequestStatus === "rejected").length,
    unpaid: users.filter((u) => u.paymentStatus !== "successful").length,
  }), [users]);
  const options = [
    { key: "all", label: "All users", count: counts.all },
    { key: "pending", label: "Trainer pending", count: counts.pending },
    { key: "rejected", label: "Trainer rejected", count: counts.rejected },
    { key: "unpaid", label: "Awaiting payment", count: counts.unpaid },
  ];
  const setFilter = (k) => setParams(k === "all" ? {} : { filter: k });

  const filtered = users
    .filter((u) => filter === "all" || (filter === "unpaid" ? u.paymentStatus !== "successful" : u.trainerRequestStatus === filter))
    .filter((u) => matchesSearch(search, u.fullName, u.email, u.modality, u.assignedTrainerId?.fullName));

  const openAssign = async (user) => {
    setError("");
    setSelectedTrainer("");
    setEligibleTrainers([]);
    setAssignTarget(user);
    try {
      // Only trainers matching this user's modality (and not one who already declined them) are returned - server-side.
      const { data } = await api.get(`/admin/users/${user._id}/eligible-trainers`);
      setEligibleTrainers(data.trainers);
    } catch {
      setError("Could not load trainers. Please try again.");
    }
  };

  const submitAssign = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError("");
    setSaving(true);
    try {
      await api.patch(`/admin/users/${assignTarget._id}/assign-trainer`, { trainerId: selectedTrainer });
      setAssignTarget(null);
      load();
    } catch (err) {
      setError(err.response?.status && err.response.status < 500 && err.response.data?.message ? err.response.data.message : "Could not assign trainer. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { header: "User", primary: true, cell: (u) => <Stack main={u.fullName} sub={u.email} /> },
    { header: "Modality", cell: (u) => u.modality },
    {
      header: "Selected trainer",
      cell: (u) => (
        <div className="space-y-1.5">
          {u.assignedTrainerId ? <span className="font-medium">{u.assignedTrainerId.fullName}</span> : <span className="text-teal-900/45">{u.trainerRequestStatus === "rejected" ? "None (rejected)" : "Not chosen yet"}</span>}
          <div><StatusPill kind="request" value={u.trainerRequestStatus} /></div>
          {u.trainerRequestStatus === "rejected" && u.lastRejection && (
            <p className="text-xs text-rose-700/80">Declined by {u.lastRejection.trainerName}{u.lastRejection.reason ? ` — “${u.lastRejection.reason}”` : ""}</p>
          )}
        </div>
      ),
    },
    {
      header: "Plan & session days",
      cell: (u) => (
        <Stack
          main={u.activePlanId?.name || <span className="text-teal-900/45 font-normal">No plan yet</span>}
          sub={u.activePlanId ? `${u.credits?.remaining ?? 0} left · ${u.credits?.used ?? 0} used of ${u.credits?.total ?? 0} · ${u.credits?.upcoming ?? 0} upcoming` : null}
        />
      ),
    },
    { header: "Payment", cell: (u) => <StatusPill kind="payment" value={u.paymentStatus} /> },
    { header: "Account", cell: (u) => <StatusPill kind="account" value={u.registrationStatus} /> },
    { header: "Registered", hideOnMobile: true, cell: (u) => fmtDate(u.registrationDate || u.createdAt) },
    {
      header: "", actions: true, className: "text-right",
      // Admin fallback only: a user with no live request (never chose, withdrew, or was rejected) can be given a request.
      cell: (u) => (u.trainerRequestStatus === "none" || u.trainerRequestStatus === "rejected") ? (
        <button onClick={() => openAssign(u)} className="btn-outline !py-1.5 !px-4 text-xs whitespace-nowrap">Assign trainer</button>
      ) : null,
    },
  ];

  return (
    <div>
      <PageHeader title="Users" subtitle="Registration, selected trainer, plan and payment for every user." />
      {loadError && <Notice>{loadError}</Notice>}
      <Toolbar>
        <FilterChips options={options} value={filter} onChange={setFilter} />
        <SearchBar value={search} onChange={setSearch} placeholder="Search name, email, modality or trainer..." className="lg:!w-80" />
      </Toolbar>
      <Panel flush>
        <ResponsiveTable columns={columns} rows={filtered} loading={loading} minWidth={1080}
          empty={users.length === 0 ? "No users yet." : "No results found. Try a different filter or search."} />
      </Panel>

      <Modal open={!!assignTarget} onClose={() => !saving && setAssignTarget(null)} title={`Assign trainer — ${assignTarget?.fullName || ""}`}>
        <form onSubmit={submitAssign} className="space-y-4">
          {error && <p className="text-rose-700 text-sm">{error}</p>}
          <p className="text-sm text-teal-900/60">
            Modality: <span className="font-medium text-teal-900">{assignTarget?.modality}</span>. Only available trainers in this modality are listed. The trainer still has to accept, and the user's payment is not affected.
          </p>
          <select required className="field" value={selectedTrainer} onChange={(e) => setSelectedTrainer(e.target.value)}>
            <option value="">Select trainer...</option>
            {eligibleTrainers.map((t) => <option key={t._id} value={t._id}>{t.fullName}</option>)}
          </select>
          {eligibleTrainers.length === 0 && !error && <p className="text-xs text-teal-900/45">No available trainers found for this modality.</p>}
          <button disabled={saving || !selectedTrainer} className="btn-primary w-full disabled:opacity-60">{saving ? "Sending request..." : "Send request"}</button>
        </form>
      </Modal>
    </div>
  );
}
