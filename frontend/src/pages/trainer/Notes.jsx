import React, { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import api from "../../api/axios.js";
import Modal from "../../components/Modal.jsx";
import Icon from "../../components/Icon.jsx";

export default function Notes() {
  const { auth } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ objective: "", trainerNotes: "", followUpNote: "" });

  const load = () => api.get(`/sessions/trainer/${auth.profile.id}`).then((res) => setSessions(res.data));
  useEffect(() => { load(); }, [auth.profile.id]);

  const openEdit = (s) => {
    setEditing(s);
    setForm({ objective: s.objective || "", trainerNotes: s.trainerNotes || "", followUpNote: s.followUpNote || "" });
  };
  const save = async () => {
    await api.patch(`/sessions/${editing._id}/notes`, form);
    setEditing(null);
    load();
  };

  return (
    <div>
      <h2 className="text-2xl text-teal-900 mb-6">Notes & Reports</h2>
      <div className="space-y-4">
        {sessions.map((s) => (
          <div key={s._id} className="dash-card !p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="font-medium text-teal-900">{s.userId?.fullName} — {s.modality}</p>
                <p className="text-xs text-teal-900/50">{s.date} · {s.time} · {s.status}</p>
              </div>
              <button onClick={() => openEdit(s)} className="text-sage-600 text-xs font-medium hover:underline flex items-center gap-1">
                <Icon name="edit" className="w-3.5 h-3.5" /> Edit
              </button>
            </div>
            <div className="grid sm:grid-cols-3 gap-4 text-sm">
              <NoteBlock label="Objective" value={s.objective} />
              <NoteBlock label="Trainer Notes" value={s.trainerNotes} />
              <NoteBlock label="Follow-up" value={s.followUpNote} />
            </div>
          </div>
        ))}
        {sessions.length === 0 && <p className="dash-card text-center text-sm text-teal-900/45 py-8">No session records yet.</p>}
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit Notes & Report" wide>
        <div className="space-y-4">
          <div><label className="label">Session Objective</label>
            <textarea rows="2" className="field" value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })} /></div>
          <div><label className="label">Trainer Notes / Observations</label>
            <textarea rows="3" className="field" value={form.trainerNotes} onChange={(e) => setForm({ ...form, trainerNotes: e.target.value })} /></div>
          <div><label className="label">Follow-up Action</label>
            <textarea rows="2" className="field" value={form.followUpNote} onChange={(e) => setForm({ ...form, followUpNote: e.target.value })} /></div>
          <button onClick={save} className="btn-primary w-full">Save</button>
        </div>
      </Modal>
    </div>
  );
}

function NoteBlock({ label, value }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-teal-900/40 mb-1">{label}</p>
      <p className="text-teal-900/75">{value || "—"}</p>
    </div>
  );
}
