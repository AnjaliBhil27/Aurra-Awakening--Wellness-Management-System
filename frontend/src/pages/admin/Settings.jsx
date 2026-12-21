import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import api from "../../api/axios.js";
import { PageHeader, Panel, InfoItem, Field, Notice, FormActions } from "../../components/ProfileUI.jsx";

export default function Settings() {
  const { auth } = useAuth();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setMsg({ type: "", text: "" });
    if (form.newPassword !== form.confirm) return setMsg({ type: "error", text: "Passwords do not match." });
    if (form.newPassword.length < 6) return setMsg({ type: "error", text: "Password must be at least 6 characters." });
    setSaving(true);
    try {
      await api.post("/admin/me/change-password", { currentPassword: form.currentPassword, newPassword: form.newPassword });
      setMsg({ type: "success", text: "Password updated successfully." });
      setForm({ currentPassword: "", newPassword: "", confirm: "" });
    } catch (err) {
      setMsg({ type: "error", text: err.response?.data?.message || "Could not update password." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader eyebrow="Preferences" title="Settings" subtitle="Account security for the administrator login." />
      <div className="grid lg:grid-cols-3 gap-6 items-start">
        <form onSubmit={submit} className="lg:col-span-2">
          <Panel icon={{ auth: "lock" }} title="Change Password" description="Use at least 6 characters.">
            <div className="space-y-5">
              <Notice type={msg.type}>{msg.text}</Notice>
              <Field label="Current Password"><input type="password" required className="input-pro" value={form.currentPassword} onChange={set("currentPassword")} /></Field>
              <div className="grid sm:grid-cols-2 gap-5">
                <Field label="New Password"><input type="password" required className="input-pro" value={form.newPassword} onChange={set("newPassword")} /></Field>
                <Field label="Confirm New Password"><input type="password" required className="input-pro" value={form.confirm} onChange={set("confirm")} /></Field>
              </div>
            </div>
            <FormActions>
              <button disabled={saving} className="btn-primary w-full sm:w-auto disabled:opacity-60">{saving ? "Updating..." : "Update Password"}</button>
            </FormActions>
          </Panel>
        </form>
        <Panel icon="settings" title="Account" description="Your login details.">
          <div className="space-y-3">
            <InfoItem label="Login Email" value={auth?.profile?.email} />
            <InfoItem label="Role" value="Administrator" />
          </div>
          <Link to="/admin/profile" className="text-sm text-sage-600 hover:underline block mt-5">Edit Profile →</Link>
        </Panel>
      </div>
    </div>
  );
}
