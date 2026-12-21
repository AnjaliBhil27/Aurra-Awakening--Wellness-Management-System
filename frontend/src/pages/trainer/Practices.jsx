import React, { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import api from "../../api/axios.js";
import Modal from "../../components/Modal.jsx";
import Icon from "../../components/Icon.jsx";

export default function Practices() {
  const { auth } = useAuth();
  const [practices, setPractices] = useState([]);
  const [clients, setClients] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [assignTarget, setAssignTarget] = useState(null);
  const [createForm, setCreateForm] = useState({ name: "", description: "", duration: "15 mins", difficulty: "Beginner", instructions: "" });
  const [assignForm, setAssignForm] = useState({ userId: "", frequency: "Daily", startDate: "", dueDate: "", instructions: "" });

  // The backend already scopes GET /practices to this trainer's own
  // modality — there's nothing else for them to switch between.
  const load = () => api.get("/practices").then((res) => setPractices(res.data));
  const loadAssignments = () => api.get("/practices/assignments/trainer").then((res) => setAssignments(res.data));
  useEffect(() => {
    load();
    loadAssignments();
    api.get(`/sessions/trainer/${auth.profile.id}/users`).then((res) => setClients(res.data));
  }, [auth.profile.id]);

  const modalityLabel = practices[0]?.category || auth.profile.modality || "your modality";

  const submitCreate = async (e) => {
    e.preventDefault();
    // category is forced server-side to this trainer's modality regardless
    // of anything sent here.
    await api.post("/practices", createForm);
    setCreateOpen(false);
    setCreateForm({ name: "", description: "", duration: "15 mins", difficulty: "Beginner", instructions: "" });
    load();
  };

  const submitAssign = async (e) => {
    e.preventDefault();
    await api.post("/practices/assign", { ...assignForm, practiceId: assignTarget._id });
    setAssignTarget(null);
    setAssignForm({ userId: "", frequency: "Daily", startDate: "", dueDate: "", instructions: "" });
    loadAssignments();
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-2xl text-teal-900"> Practices</h2>
        <button onClick={() => setCreateOpen(true)} className="btn-primary !py-2 !px-4 text-sm">
          <Icon name="plus" className="w-4 h-4" /> Add Practice
        </button>
      </div>
      <p className="text-sm text-teal-900/50 mb-6">Showing {modalityLabel} practices only.</p>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {practices.map((p) => (
          <div key={p._id} className="dash-card flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-medium text-teal-900">{p.name}</h4>
              {p.difficulty && <span className="badge bg-sage-100 text-sage-700">{p.difficulty}</span>}
            </div>
            <p className="text-sm text-teal-900/60 flex-1">{p.description}</p>
            <p className="text-xs text-teal-900/40 mt-3">Duration: {p.duration}</p>
            <button onClick={() => setAssignTarget(p)} className="btn-outline w-full mt-4 !py-2 text-sm">Assign to Client</button>
          </div>
        ))}
        {practices.length === 0 && <p className="dash-card text-sm text-teal-900/45 text-center py-8 sm:col-span-2 lg:col-span-3">No practices yet.</p>}
      </div>

      <AssignedPracticesTable assignments={assignments} />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={`Add Practice — ${modalityLabel}`}>
        <form onSubmit={submitCreate} className="space-y-4">
          <input required placeholder="Practice name" className="field" value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} />
          <textarea placeholder="Description" rows="2" className="field" value={createForm.description} onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Duration e.g. 15 mins" className="field" value={createForm.duration} onChange={(e) => setCreateForm({ ...createForm, duration: e.target.value })} />
            <select className="field" value={createForm.difficulty} onChange={(e) => setCreateForm({ ...createForm, difficulty: e.target.value })}>
              <option>Beginner</option><option>Intermediate</option><option>Advanced</option>
            </select>
          </div>
          <textarea placeholder="Instructions" rows="2" className="field" value={createForm.instructions} onChange={(e) => setCreateForm({ ...createForm, instructions: e.target.value })} />
          <button className="btn-primary w-full">Save Practice</button>
        </form>
      </Modal>

      <Modal open={!!assignTarget} onClose={() => setAssignTarget(null)} title={`Assign — ${assignTarget?.name || ""}`}>
        <form onSubmit={submitAssign} className="space-y-4">
          <select required className="field" value={assignForm.userId} onChange={(e) => setAssignForm({ ...assignForm, userId: e.target.value })}>
            <option value="">Select client...</option>
            {clients.map((c) => <option key={c._id} value={c._id}>{c.fullName}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <select className="field" value={assignForm.frequency} onChange={(e) => setAssignForm({ ...assignForm, frequency: e.target.value })}>
              <option>Daily</option><option>Alternate Days</option><option>Weekly</option>
            </select>
            <input type="date" required className="field" value={assignForm.startDate} onChange={(e) => setAssignForm({ ...assignForm, startDate: e.target.value })} />
            <input type="date" className="field" title="Due date (optional)" min={assignForm.startDate} value={assignForm.dueDate} onChange={(e) => setAssignForm({ ...assignForm, dueDate: e.target.value })} />
          </div>
          <textarea placeholder="Additional instructions for this client" rows="2" className="field" value={assignForm.instructions} onChange={(e) => setAssignForm({ ...assignForm, instructions: e.target.value })} />
          <button className="btn-primary w-full">Assign Practice</button>
        </form>
      </Modal>
    </div>
  );
}

const fmtDate = (d) => {
  if (!d) return "—";
  const dt = new Date(d);
  return isNaN(dt) ? d : dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};
const statusLabel = (s) => (s === "Not Started" ? "Assigned" : s);
const statusColor = {
  Assigned: "bg-gold-300/40 text-earth-700",
  "In Progress": "bg-sage-200 text-sage-700",
  Completed: "bg-teal-800 text-cream",
};

function AssignedPracticesTable({ assignments }) {
  return (
    <div className="dash-card !p-0 overflow-hidden mt-8">
      <div className="px-6 py-4 border-b border-sage-100 flex items-center justify-between">
        <h4 className="font-serif text-lg text-teal-900">Assigned Practices</h4>
      </div>
      {assignments.length === 0 ? (
        <p className="px-6 py-8 text-sm text-teal-900/45 text-center">No practices have been assigned to your clients yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[860px]">
            <thead>
              <tr className="text-left">
                {["Client", "Practice", "Category", "Assigned", "Due Date", "Frequency", "Status", ].map((h) => <th key={h} className="th">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-sage-50">
              {assignments.map((a) => {
                const st = statusLabel(a.status);
                return (
                  <tr key={a._id}>
                    <td className="px-4 py-3 font-medium text-teal-900">{a.userId?.fullName || "—"}</td>
                    <td className="px-4 py-3">{a.practiceId?.name || "—"}</td>
                    <td className="px-4 py-3">{a.practiceId?.category || "—"}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{fmtDate(a.startDate || a.createdAt)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{fmtDate(a.dueDate)}</td>
                    <td className="px-4 py-3">{a.frequency || "—"}</td>
                    <td className="px-4 py-3"><span className={`badge ${statusColor[st] || "bg-sage-100 text-sage-700"}`}>{st}</span></td>
                     
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
