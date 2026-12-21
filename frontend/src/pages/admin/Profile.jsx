import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import api from "../../api/axios.js";
import { PageHeader, ProfileHero, Panel, InfoItem, Field, Notice, FormActions } from "../../components/ProfileUI.jsx";

export default function Profile() {
  const { auth, login } = useAuth();
  const [me, setMe] = useState(null);
  const [form, setForm] = useState({ fullName: "", mobile: "", city: "" });
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get("/admin/me")
      .then((r) => {
        setMe(r.data);
        setForm({ fullName: r.data.fullName || "", mobile: r.data.mobile || "", city: r.data.city || "" });
      })
      .catch(() => setMsg({ type: "error", text: "We couldn't load your profile. Please try again." }));
  }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setMsg({ type: "", text: "" });
    if (form.fullName.trim().length < 2) return setMsg({ type: "error", text: "Please enter your full name." });
    if (form.mobile.trim() && !/^[+\d][\d\s-]{6,17}$/.test(form.mobile.trim())) return setMsg({ type: "error", text: "Please enter a valid mobile number." });
    setSaving(true);
    try {
      const { data } = await api.put("/admin/me", form);
      setMe(data);
      login(auth.token, "admin", { ...auth.profile, fullName: data.fullName });
      setMsg({ type: "success", text: "Profile updated successfully." });
    } catch (err) {
      setMsg({ type: "error", text: err.response?.data?.message || "Could not update your profile. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  if (!me) return msg.text ? <p className="text-red-600 text-sm">{msg.text}</p> : <p className="text-teal-900/60">Loading...</p>;

  return (
    <div>
      <PageHeader eyebrow="Your space" title="My Profile" subtitle="Your administrator details." />
      <ProfileHero name={me.fullName} subtitle={me.email} chips={["Administrator"]}>
        <Link to="/admin/settings" className="btn-outline !border-cream/40 !text-cream hover:!bg-cream hover:!text-teal-900 !py-2 !px-5 text-sm">Account & Security</Link>
      </ProfileHero>
      <div className="grid lg:grid-cols-3 gap-6 items-start">
        <form onSubmit={save} className="lg:col-span-2">
          <Panel icon="profile" title="Profile Details" description="Update how you appear across the admin dashboard.">
            <div className="space-y-5">
              <Notice type={msg.type}>{msg.text}</Notice>
              <Field label="Full Name"><input className="input-pro" value={form.fullName} onChange={set("fullName")} /></Field>
              <div className="grid sm:grid-cols-2 gap-5">
                <Field label="Mobile Number"><input className="input-pro" value={form.mobile} onChange={set("mobile")} /></Field>
                <Field label="City"><input className="input-pro" value={form.city} onChange={set("city")} /></Field>
              </div>
            </div>
            <FormActions>
              <button disabled={saving} className="btn-primary w-full sm:w-auto disabled:opacity-60">{saving ? "Saving..." : "Save Profile"}</button>
            </FormActions>
          </Panel>
        </form>
        <Panel icon={{ auth: "lock" }} title="Managed by AURRA" description="Not editable here.">
          <div className="space-y-3">
            <InfoItem label="Email" value={me.email} />
            <InfoItem label="Role" value="Administrator" />
          </div>
        </Panel>
      </div>
    </div>
  );
}
