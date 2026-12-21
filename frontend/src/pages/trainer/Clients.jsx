import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import api from "../../api/axios.js";
import Tabs from "../../components/Tabs.jsx";
import Modal from "../../components/Modal.jsx";
import SearchBar, { matchesSearch } from "../../components/SearchBar.jsx";

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "—");
const Avatar = ({ name }) => (
  <div className="w-8 h-8 rounded-full bg-teal-800 text-cream flex items-center justify-center text-xs font-semibold">{name?.charAt(0)}</div>
);

// All Clients      = requests this trainer has ACCEPTED
// Active Clients   = accepted clients who have also paid (dashboard unlocked)
// Client Requests  = users who chose this trainer and are waiting for Accept / Reject
// A rejected request is released back to the user and never appears here as a client.
export default function Clients() {
  const { auth } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [assigned, setAssigned] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busyId, setBusyId] = useState("");
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");
  const [params, setParams] = useSearchParams();
  const tab = params.get("filter") || "all";

  const load = () =>
    Promise.all([api.get("/users/my-clients"), api.get("/users/my-requests"), api.get(`/sessions/trainer/${auth.profile.id}`)])
      .then(([c, r, s]) => { setAssigned(c.data); setRequests(r.data); setSessions(s.data); })
      .catch(() => setMsg({ type: "error", text: "We couldn't load your clients. Please try again." }))
      .finally(() => setLoading(false));
  useEffect(() => {
    load();
    const t = setInterval(load, 30000); // new requests arrive while the trainer is on this page
    return () => clearInterval(t);
  }, [auth.profile.id]);

  const accept = async (c) => {
    if (busyId) return;
    setBusyId(c._id); setMsg({ type: "", text: "" });
    try {
      await api.patch(`/users/client/${c._id}/accept`);
      setMsg({ type: "success", text: `${c.fullName} accepted. They are now in All Clients.` });
      await load();
    } catch (e) {
      setMsg({ type: "error", text: e.response?.data?.message || "Could not accept this request. Please try again." });
      load();
    } finally { setBusyId(""); }
  };

  const reject = async () => {
    if (!rejecting || busyId) return;
    setBusyId(rejecting._id); setMsg({ type: "", text: "" });
    try {
      await api.patch(`/users/client/${rejecting._id}/reject`, { reason });
      setMsg({ type: "success", text: `Request from ${rejecting.fullName} rejected. They can choose another trainer.` });
      setRejecting(null); setReason("");
      await load();
    } catch (e) {
      setMsg({ type: "error", text: e.response?.data?.message || "Could not reject this request. Please try again." });
      setRejecting(null);
      load();
    } finally { setBusyId(""); }
  };

  const clients = useMemo(() => {
    const today = new Date().toISOString().split("T")[0];
    return assigned.map((u) => {
      const mine = sessions.filter((s) => s.userId?._id === u._id);
      const nextSession = mine
        .filter((s) => ["Scheduled", "Confirmed", "Rescheduled", "Pending"].includes(s.status) && s.date >= today)
        .sort((a, b) => (a.date < b.date ? -1 : 1))[0] || null;
      return { ...u, nextSession, isPaid: u.accountStatus === "active" };
    });
  }, [assigned, sessions]);

  const tabs = [
    { key: "all", label: "All Clients", count: clients.length },
    { key: "active", label: "Active Clients", count: clients.filter((c) => c.isPaid).length },
    { key: "requests", label: "Client Requests", count: requests.length },
  ];
  const rows = (tab === "requests" ? requests : tab === "active" ? clients.filter((c) => c.isPaid) : clients)
    .filter((c) => matchesSearch(search, c.fullName, c.email, c.modality));

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
        <h2 className="text-2xl text-teal-900">My Clients</h2>
        <SearchBar value={search} onChange={setSearch} placeholder="Search by name, email or modality..." className="sm:!w-80" />
      </div>
      {msg.text && <p className={`text-sm mb-3 ${msg.type === "error" ? "text-red-600" : "text-sage-600"}`}>{msg.text}</p>}
      <Tabs tabs={tabs} active={tab} onChange={(k) => setParams({ filter: k })} />

      {tab === "requests" ? (
        <div className="dash-card !p-0 overflow-x-auto">
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr className="border-b border-sage-100">
                <th className="th">Client</th><th className="th">Email</th><th className="th">Modality</th><th className="th">Requested On</th><th className="th"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c._id} className="border-b border-sage-50 last:border-0">
                  <td className="td"><div className="flex items-center gap-3"><Avatar name={c.fullName} /><span className="font-medium text-teal-900">{c.fullName}</span></div></td>
                  <td className="td text-teal-900/70">{c.email}</td>
                  <td className="td text-teal-900/70">{c.modality}</td>
                  <td className="td text-teal-900/70">{fmtDate(c.trainerAssignedAt)}</td>
                  <td className="td whitespace-nowrap">
                    <button onClick={() => accept(c)} disabled={!!busyId} className="btn-primary !py-1.5 !px-4 text-xs mr-2 disabled:opacity-60">{busyId === c._id ? "Please wait..." : "Accept"}</button>
                    <button onClick={() => { setRejecting(c); setReason(""); }} disabled={!!busyId} className="inline-flex items-center justify-center rounded-full border border-red-200 text-red-600 hover:bg-red-50 px-4 py-1.5 text-xs font-medium mr-3 disabled:opacity-60">Reject</button>
                    <Link to={`/trainer/clients/${c._id}`} className="text-sage-600 font-medium hover:underline text-xs">View Profile</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && rows.length === 0 && <p className="p-8 text-sm text-teal-900/45 text-center">{search.trim() ? "No results found." : "No pending client requests."}</p>}
        </div>
      ) : (
        <div className="dash-card !p-0 overflow-x-auto">
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr className="border-b border-sage-100">
                <th className="th">Client</th><th className="th">Email</th><th className="th">Primary Modality</th><th className="th">Next Session</th><th className="th">Status</th><th className="th"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c._id} className="border-b border-sage-50 last:border-0">
                  <td className="td"><div className="flex items-center gap-3"><Avatar name={c.fullName} /><span className="font-medium text-teal-900">{c.fullName}</span></div></td>
                  <td className="td text-teal-900/70">{c.email}</td>
                  <td className="td text-teal-900/70">{c.modality}</td>
                  <td className="td text-teal-900/70">{c.nextSession ? `${c.nextSession.date} · ${c.nextSession.time}` : "—"}</td>
                  <td className="td">
                    <span className={`badge ${c.isPaid ? "bg-sage-200 text-sage-700" : "bg-gold-300/40 text-earth-700"}`}>{c.isPaid ? "Active" : "Awaiting payment"}</span>
                  </td>
                  <td className="td whitespace-nowrap"><Link to={`/trainer/clients/${c._id}`} className="text-sage-600 font-medium hover:underline text-xs">View Profile</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && rows.length === 0 && <p className="p-8 text-sm text-teal-900/45 text-center">{search.trim() ? "No results found. Try a different name, email or modality." : tab === "all" && requests.length > 0 ? "No accepted clients yet. Accept a request to add your first client." : "No clients found."}</p>}
        </div>
      )}

      <Modal open={!!rejecting} onClose={() => !busyId && setRejecting(null)} title="Reject this request?">
        {rejecting && (
          <div className="space-y-4">
            <p className="text-sm text-teal-900/75"><span className="font-medium text-teal-900">{rejecting.fullName}</span> will be told you can't take them on right now and can choose another trainer. They won't appear in your clients.</p>
            <textarea className="field" rows="2" maxLength={300} placeholder="Reason (optional, kept for admin records)" value={reason} onChange={(e) => setReason(e.target.value)} />
            <div className="flex gap-2">
              <button onClick={reject} disabled={!!busyId} className="flex-1 inline-flex items-center justify-center rounded-full bg-red-600 hover:bg-red-700 text-white py-2.5 text-sm font-medium disabled:opacity-60">{busyId ? "Rejecting..." : "Reject Request"}</button>
              <button onClick={() => setRejecting(null)} disabled={!!busyId} className="btn-outline !py-2.5">Keep</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
