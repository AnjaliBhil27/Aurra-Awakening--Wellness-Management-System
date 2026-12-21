import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/axios.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { PageHeader, Panel, InfoItem, Field, Notice, FormActions } from "../../components/ProfileUI.jsx";

export default function Settings() {
  const { updateProfile } = useAuth();
  const [form, setForm] = useState({ fullName: "", mobile: "", gender: "", dob: "", city: "" });
  const [readOnly, setReadOnly] = useState({});
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get("/users/me").then((r) => {
      const u = r.data;
      setForm({
        fullName: u.fullName || "", mobile: u.mobile || "", gender: u.gender || "",
        dob: u.dob ? u.dob.slice(0, 10) : "", city: u.city || "",
      });
      setReadOnly({ email: u.email, plan: u.activePlanId?.name, trainer: u.assignedTrainerId?.fullName });
    }).catch(() => setMsg({ type: "error", text: "We couldn't load your settings. Please try again." }));
  }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setMsg({ type: "", text: "" });
    if (form.fullName.trim().length < 2) return setMsg({ type: "error", text: "Please enter your full name." });
    if (!/^[+\d][\d\s-]{6,17}$/.test(form.mobile.trim())) return setMsg({ type: "error", text: "Please enter a valid mobile number." });
    setSaving(true);
    try {
      const { data } = await api.put("/users/me", form);
      updateProfile({ fullName: data.fullName });
      setMsg({ type: "success", text: "Your settings were updated successfully." });
    } catch (err) {
      const m = err.response?.status === 400 ? err.response.data?.message : "";
      setMsg({ type: "error", text: m || "Could not update your settings. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader eyebrow="Preferences" title="Settings" subtitle="Keep your personal details up to date." />
      <div className="grid lg:grid-cols-3 gap-6 items-start">
        <form onSubmit={save} className="lg:col-span-2">
          <Panel icon="settings" title="Personal Details" description="These details are used across your AURRA account.">
            <div className="space-y-5">
              <Notice type={msg.type}>{msg.text}</Notice>
              <Field label="Full Name"><input className="input-pro" value={form.fullName} onChange={set("fullName")} /></Field>
              <div className="grid sm:grid-cols-2 gap-5">
                <Field label="Mobile Number"><input className="input-pro" value={form.mobile} onChange={set("mobile")} /></Field>
                <Field label="Gender">
                  <select className="input-pro" value={form.gender} onChange={set("gender")}>
                    <option value="">Prefer not to say</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
                  </select>
                </Field>
              </div>
              <div className="grid sm:grid-cols-2 gap-5">
                <Field label="Date of Birth"><input type="date" className="input-pro" max={new Date().toISOString().slice(0, 10)} value={form.dob} onChange={set("dob")} /></Field>
                <Field label="City"><input className="input-pro" value={form.city} onChange={set("city")} /></Field>
              </div>
            </div>
            <FormActions>
              <button disabled={saving} className="btn-primary w-full sm:w-auto disabled:opacity-60">{saving ? "Saving..." : "Save Changes"}</button>
            </FormActions>
          </Panel>
        </form>

        <Panel icon={{ auth: "lock" }} title="Managed by AURRA" description="These details can't be edited here.">
          <div className="space-y-3">
            <InfoItem label="Email" value={readOnly.email} />
            <InfoItem label="Current Plan" value={readOnly.plan} />
            <InfoItem label="Assigned Trainer" value={readOnly.trainer || "Trainer not assigned yet."} />
          </div>
          <div className="pt-4 mt-5 border-t border-sage-100 flex flex-col gap-2 text-sm">
            <Link to="/dashboard/plan" className="text-sage-600 hover:underline">Plan & Billing →</Link>
            <Link to="/dashboard/notifications" className="text-sage-600 hover:underline">Notifications →</Link>
          </div>
        </Panel>
      </div>
    </div>
  );
}
