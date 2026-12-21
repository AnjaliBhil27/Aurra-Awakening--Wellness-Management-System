import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import api from "../../api/axios.js";
import StatusBadge from "../../components/StatusBadge.jsx";
import Tabs from "../../components/Tabs.jsx";
import Icon from "../../components/Icon.jsx";

const Empty = ({ children }) => (
  <p className="rounded-xl border border-dashed border-sage-200 bg-white/60 px-4 py-8 text-center text-sm text-teal-900/45">{children}</p>
);

const Stat = ({ label, value }) => (
  <div className="rounded-xl border border-sage-100 bg-white px-4 py-3 shadow-card min-w-0">
    <p className="text-[11px] uppercase tracking-wide text-teal-900/45">{label}</p>
    <p className="mt-0.5 text-xl font-serif text-teal-900 truncate">{value}</p>
  </div>
);

const Row = ({ label, value }) => (
  <div className="flex items-center justify-between gap-3 py-2 border-b border-sage-100 last:border-0 text-sm">
    <dt className="text-teal-900/50 shrink-0">{label}</dt>
    <dd className="text-teal-900 font-medium text-right truncate capitalize">{value || "—"}</dd>
  </div>
);

const Block = ({ label, value }) => (
  <div className="min-w-0">
    <p className="text-[11px] uppercase tracking-wide text-teal-900/40 mb-0.5">{label}</p>
    <p className="text-sm text-teal-900/75 break-words whitespace-pre-line">{value || "—"}</p>
  </div>
);

export default function ClientProfile() {
  const { id } = useParams();
  const { auth } = useAuth();
  const [client, setClient] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [tab, setTab] = useState("overview");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ objective: "", trainerNotes: "", followUpNote: "" });
  const [saving, setSaving] = useState(false);
  const [noteError, setNoteError] = useState("");

  const loadSessions = () =>
    api.get(`/sessions/trainer/${auth.profile.id}`).then((res) => setSessions(res.data.filter((s) => s.userId?._id === id)));

  useEffect(() => {
    api.get(`/users/client/${id}`).then((res) => setClient(res.data));
    loadSessions();
    api.get(`/practices/assignments/user/${id}`).then((res) => setAssignments(res.data));
  }, [id, auth.profile.id]);

  if (!client) return <p className="text-sm text-teal-900/50">Loading client profile...</p>;

  const completed = sessions.filter((s) => s.status === "Completed");
  const upcoming = sessions.filter((s) => ["Scheduled", "Confirmed", "Rescheduled", "Pending"].includes(s.status));
  const withNotes = sessions.filter((s) => s.objective || s.trainerNotes || s.followUpNote);

  const openEdit = (s) => {
    setEditingId(s._id);
    setNoteError("");
    setForm({ objective: s.objective || "", trainerNotes: s.trainerNotes || "", followUpNote: s.followUpNote || "" });
  };
  const saveNotes = async () => {
    if (saving) return;
    setSaving(true);
    setNoteError("");
    try {
      await api.patch(`/sessions/${editingId}/notes`, form);
      setEditingId(null);
      await loadSessions();
    } catch (e) {
      setNoteError(e.response?.data?.message || "Could not save notes");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-w-0">
      <Link to="/trainer/clients" className="text-xs text-sage-600 hover:underline">← Back to Clients</Link>

      {/* Header */}
      <div className="dash-card !p-4 mt-2 mb-4 flex items-center gap-4">
        <div className="w-12 h-12 shrink-0 rounded-full bg-teal-800 text-cream flex items-center justify-center text-lg font-semibold">
          {client.fullName?.charAt(0)}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl text-teal-900 font-serif truncate">{client.fullName}</h2>
          <p className="text-sm text-teal-900/50 truncate">{client.email} · {client.mobile}</p>
        </div>
        <span className="hidden sm:inline-block"><StatusBadge status={client.accountStatus?.replace("_", " ")} /></span>
      </div>

      <Tabs
        tabs={[
          { key: "overview", label: "Overview" },
          { key: "sessions", label: "Sessions", count: sessions.length },
          { key: "practices", label: "Assigned Practices", count: assignments.length },
          { key: "notes", label: "Notes" },
          { key: "reports", label: "Reports", count: completed.length },
          { key: "goals", label: "Goals" },
        ]}
        active={tab}
        onChange={setTab}
      />

      {/* OVERVIEW */}
      {tab === "overview" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label="Sessions Used" value={`${client.sessionsUsed ?? 0}/${client.sessionsIncluded ?? 0}`} />
            <Stat label="Completed" value={completed.length} />
            <Stat label="Upcoming" value={upcoming.length} />
            <Stat label="Practices" value={assignments.length} />
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="dash-card !p-5">
              <h4 className="font-serif text-lg text-teal-900 mb-1">Basic Information</h4>
              <dl>
                <Row label="Plan" value={client.activePlanId?.name} />
                <Row label="Sessions Used" value={`${client.sessionsUsed}/${client.sessionsIncluded}`} />
                <Row label="City" value={client.city} />
                <Row label="Account Status" value={client.accountStatus?.replace("_", " ")} />
              </dl>
            </div>
            <div className="dash-card !p-5">
              <h4 className="font-serif text-lg text-teal-900 mb-1">Contact</h4>
              <dl>
                <Row label="Email" value={client.email} />
                <Row label="Mobile" value={client.mobile} />
              </dl>
            </div>
          </div>
        </div>
      )}

      {/* SESSIONS */}
      {tab === "sessions" && (
        sessions.length === 0 ? <Empty>No session history yet.</Empty> : (
          <div className="dash-card !p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-sage-100 bg-sage-50/60">
                    <th className="th !px-4 !py-2.5">Modality</th>
                    <th className="th !px-4 !py-2.5">Date</th>
                    <th className="th !px-4 !py-2.5">Time</th>
                    <th className="th !px-4 !py-2.5 hidden md:table-cell">Objective</th>
                    <th className="th !px-4 !py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sage-100">
                  {sessions.map((s) => (
                    <tr key={s._id} className="hover:bg-sage-50/40">
                      <td className="td !px-4 !py-3 font-medium text-teal-900">{s.modality}</td>
                      <td className="td !px-4 !py-3 whitespace-nowrap text-teal-900/70">{s.date}</td>
                      <td className="td !px-4 !py-3 whitespace-nowrap text-teal-900/70">{s.time}</td>
                      <td className="td !px-4 !py-3 hidden md:table-cell text-teal-900/60 max-w-[260px] truncate">{s.objective || "—"}</td>
                      <td className="td !px-4 !py-3"><StatusBadge status={s.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {/* ASSIGNED PRACTICES */}
      {tab === "practices" && (
        assignments.length === 0 ? <Empty>No practices assigned yet. Assign one from My Practices.</Empty> : (
          <div className="grid md:grid-cols-2 gap-3">
            {assignments.map((a) => (
              <div key={a._id} className="dash-card !p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-teal-900 truncate">{a.practiceId?.name}</p>
                    <p className="text-xs text-teal-900/50">{a.practiceId?.category}</p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <Block label="Frequency" value={a.frequency} />
                  <Block label="Started" value={a.startDate} />
                  <Block label="Due" value={a.dueDate} />
                </div>
                {a.instructions && <Block label="Instructions" value={a.instructions} />}
                <div className="flex items-center justify-between gap-2 border-t border-sage-100 pt-2.5">
                  <span className="text-xs text-teal-900/50">{(a.completions || []).length} completion{(a.completions || []).length === 1 ? "" : "s"}</span>
                  <Link to="/trainer/practices" className="pill-btn border border-sage-200 text-teal-800 hover:bg-sage-100">Manage Practices</Link>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* NOTES */}
      {tab === "notes" && (
        <div className="space-y-3">
          {noteError && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{noteError}</p>}
          {sessions.length === 0 && <Empty>No sessions yet, so there are no notes to record.</Empty>}
          {sessions.map((s) => (
            <div key={s._id} className="dash-card !p-4">
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="min-w-0">
                  <p className="font-medium text-teal-900 text-sm truncate">{s.modality}</p>
                  <p className="text-xs text-teal-900/50">{s.date} · {s.time} · {s.status}</p>
                </div>
                {editingId !== s._id && (
                  <button onClick={() => openEdit(s)} className="pill-btn border border-sage-200 text-teal-800 hover:bg-sage-100 shrink-0">
                    <Icon name="edit" className="w-3.5 h-3.5" /> {withNotes.includes(s) ? "Edit" : "Add Notes"}
                  </button>
                )}
              </div>
              {editingId === s._id ? (
                <div className="space-y-3">
                  <div className="grid md:grid-cols-2 gap-3">
                    <div>
                      <label className="label">Session Objective</label>
                      <textarea rows="2" className="field" value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })} />
                    </div>
                    <div>
                      <label className="label">Follow-up Action</label>
                      <textarea rows="2" className="field" value={form.followUpNote} onChange={(e) => setForm({ ...form, followUpNote: e.target.value })} />
                    </div>
                  </div>
                  <div>
                    <label className="label">Trainer Notes / Observations</label>
                    <textarea rows="3" className="field" value={form.trainerNotes} onChange={(e) => setForm({ ...form, trainerNotes: e.target.value })} />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button onClick={() => setEditingId(null)} className="btn-outline !py-1.5 !px-4 text-sm">Cancel</button>
                    <button onClick={saveNotes} disabled={saving} className="btn-primary !py-1.5 !px-5 text-sm disabled:opacity-60">{saving ? "Saving..." : "Save"}</button>
                  </div>
                </div>
              ) : (
                <div className="grid sm:grid-cols-3 gap-3">
                  <Block label="Objective" value={s.objective} />
                  <Block label="Trainer Notes" value={s.trainerNotes} />
                  <Block label="Follow-up" value={s.followUpNote} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* REPORTS */}
      {tab === "reports" && (
        completed.length === 0 ? <Empty>No completed sessions yet, so no reports are available.</Empty> : (
          <div className="dash-card !p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[640px]">
                <thead>
                  <tr className="border-b border-sage-100 bg-sage-50/60">
                    <th className="th !px-4 !py-2.5">Session</th>
                    <th className="th !px-4 !py-2.5">Objective</th>
                    <th className="th !px-4 !py-2.5">Observations</th>
                    <th className="th !px-4 !py-2.5">Follow-up</th>
                    <th className="th !px-4 !py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sage-100">
                  {completed.map((s) => (
                    <tr key={s._id} className="align-top hover:bg-sage-50/40">
                      <td className="td !px-4 !py-3 whitespace-nowrap">
                        <p className="font-medium text-teal-900">{s.modality}</p>
                        <p className="text-xs text-teal-900/50">{s.date} · {s.time}</p>
                      </td>
                      <td className="td !px-4 !py-3 text-teal-900/70 max-w-[180px] break-words">{s.objective || "—"}</td>
                      <td className="td !px-4 !py-3 text-teal-900/70 max-w-[220px] break-words">{s.trainerNotes || "—"}</td>
                      <td className="td !px-4 !py-3 text-teal-900/70 max-w-[180px] break-words">{s.followUpNote || "—"}</td>
                      <td className="td !px-4 !py-3 text-right">
                        <button onClick={() => { setTab("notes"); openEdit(s); }} className="pill-btn border border-sage-200 text-teal-800 hover:bg-sage-100">
                          <Icon name="edit" className="w-3.5 h-3.5" /> Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {/* GOALS (unchanged behaviour) */}
      {tab === "goals" && (
        <div className="grid md:grid-cols-2 gap-3">
          {(client.goals || []).map((g) => (
            <div key={g._id} className="dash-card !p-4">
              <span className="font-medium text-teal-900 text-sm">{g.title}</span>
            </div>
          ))}
          {(!client.goals || client.goals.length === 0) && <div className="md:col-span-2"><Empty>This client hasn't set any goals yet.</Empty></div>}
        </div>
      )}
    </div>
  );
}
