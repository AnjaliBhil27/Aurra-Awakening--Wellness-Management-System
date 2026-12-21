import React, { useEffect, useState } from "react";
import api from "../../api/axios.js";
import Icon from "../../components/Icon.jsx";
import { MODALITIES } from "../../constants/modalities.js";
import { PageHeader } from "../../components/admin/AdminUI.jsx";

const empty = { name: "", description: "", price: 0, features: "", sessionCount: 7, modality: "All", validityDays: "", duration: "45-60 mins" };

export default function Plans() {
  const [plans, setPlans] = useState([]);
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");

  const load = () => api.get("/plans/all").then((res) => setPlans(res.data));
  useEffect(() => { load(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = { ...form, features: form.features.split(",").map((f) => f.trim()).filter(Boolean), validityDays: form.validityDays === "" ? null : Number(form.validityDays) };
    setError("");
    try {
      if (editingId) {
        await api.put(`/plans/${editingId}`, payload);
      } else {
        await api.post("/plans", payload);
      }
      setForm(empty);
      setEditingId(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save the plan.");
    }
  };

  const edit = (p) => {
    setEditingId(p._id);
    setForm({ ...p, modality: p.modality || "All", validityDays: p.validityDays ?? "", features: (p.features || []).join(", ") });
    document.getElementById("plan-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(empty);
  };

  const toggleStatus = async (p) => {
    await api.patch(`/plans/${p._id}/status`, { status: p.status === "active" ? "inactive" : "active" });
    load();
  };

  const remove = async (id) => {
    await api.delete(`/plans/${id}`);
    load();
  };

  const box = "w-full border border-sage-100 rounded-xl px-4 py-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sage-300";

  return (
    <div>
      <PageHeader title="Plans" subtitle="Session-day packages offered to users. Editing a plan only affects future purchases." />

      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5 mb-6">
        {plans.map((p) => {
          const active = p.status === "active";
          return (
            <div key={p._id} className="adm-card p-5 md:p-6 flex flex-col">
              <div className="flex justify-between items-start gap-3 mb-3">
                <h4 className="font-medium text-teal-900 leading-snug">{p.name}</h4>
                <button
                  type="button"
                  onClick={() => toggleStatus(p)}
                  title={active ? "Click to deactivate" : "Click to activate"}
                  className={`adm-pill shrink-0 cursor-pointer transition-opacity hover:opacity-80 ${active ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-stone-100 text-stone-600 ring-1 ring-stone-200"}`}
                >
                  {p.status}
                </button>
              </div>
              <p className="text-sm text-teal-900/60 mb-1">₹{p.price} · {p.sessionCount}-day package</p>
              <p className="text-xs text-teal-900/45 mb-5">{p.modality || "All"} modalities · {p.validityDays ? `expires after ${p.validityDays} days` : "no expiry"}</p>
              <div className="flex flex-wrap gap-2 mt-auto">
                <button onClick={() => edit(p)} className="pill-btn !px-4 !py-2 text-sm bg-sage-50 border border-sage-100 text-teal-800 hover:bg-sage-100">
                  <Icon name="edit" className="w-4 h-4" /> Edit
                </button>
                <button onClick={() => toggleStatus(p)} className="pill-btn !px-4 !py-2 text-sm bg-sage-50 border border-sage-100 text-teal-800 hover:bg-sage-100">
                  {active ? "Deactivate" : "Activate"}
                </button>
                <button onClick={() => remove(p._id)} className="pill-btn !px-4 !py-2 text-sm bg-red-50 text-red-600 hover:bg-red-100">
                  <Icon name="trash" className="w-4 h-4" /> Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div id="plan-form" className="adm-card p-5 md:p-8">
        <h3 className="text-xl text-teal-900">{editingId ? "Edit Plan" : "Add New Plan"}</h3>
        <p className="text-sm text-teal-900/55 mt-1 mb-6">
          {editingId ? "Update the plan details and save your changes." : "Create a new plan and make it available for your users."}
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input required placeholder="Plan Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={box} />
          <textarea placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={box} rows="3" />
          <div className="grid md:grid-cols-2 gap-4">
            <input placeholder="Features (comma separated)" value={form.features} onChange={(e) => setForm({ ...form, features: e.target.value })} className={box} />
            <input required type="number" min="0" placeholder="Price (₹)" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} className={box} />
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            <div><label className="label">Session days included</label>
              <input required type="number" min="1" step="1" placeholder="e.g. 7" value={form.sessionCount} onChange={(e) => setForm({ ...form, sessionCount: Number(e.target.value) })} className={box} /></div>
            <div><label className="label">Modality</label>
              <select value={form.modality} onChange={(e) => setForm({ ...form, modality: e.target.value })} className={box}>
                <option value="All">All modalities</option>
                {MODALITIES.map((m) => <option key={m} value={m}>{m}</option>)}
              </select></div>
            <div><label className="label">Session duration</label>
              <input placeholder="e.g. 45-60 mins" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} className={box} /></div>
          </div>
          <div>
            <label className="label">Optional expiry (days) — leave empty for no expiry</label>
            <input type="number" min="1" step="1" placeholder="No expiry" value={form.validityDays} onChange={(e) => setForm({ ...form, validityDays: e.target.value })} className={box} />
            <p className="text-[11px] text-teal-900/45 mt-1">Session days can be used on any dates. The package length is never treated as a validity period.</p>
          </div>
          {error && <p className="text-red-600 text-sm">{error}</p>}
          <div className="flex flex-wrap gap-3 pt-2">
            <button className="btn-primary !px-8 !py-3 !rounded-xl">{editingId ? "Update Plan" : "Save Plan"}</button>
            {editingId && (
              <button type="button" onClick={cancelEdit} className="btn-outline !px-8 !py-3 !rounded-xl">Cancel</button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
