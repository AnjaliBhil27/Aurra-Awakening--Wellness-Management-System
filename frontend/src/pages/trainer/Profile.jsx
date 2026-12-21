import React, { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import api from "../../api/axios.js";
import { PageHeader, ProfileHero, Panel, InfoItem, Field, Notice, FormActions } from "../../components/ProfileUI.jsx";

export default function Profile() {
  const { auth, login } = useAuth();
  const [form, setForm] = useState({ bio: "", experience: "", qualifications: "", certifications: "", languages: "", mobile: "" });
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [saving, setSaving] = useState(false);
  const [info, setInfo] = useState({});

  useEffect(() => {
    api.get(`/trainers/${auth.profile.id}`).then((res) => {
      const t = res.data;
      setInfo(t);
      setForm({
        bio: t.bio || "", experience: t.experience || "", qualifications: t.qualifications || "",
        certifications: t.certifications || "", languages: t.languages || "", mobile: t.mobile || "",
      });
    }).catch(() => setMsg({ type: "error", text: "We couldn't load your profile. Please try again." }));
  }, [auth.profile.id]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    if (saving) return;
    setMsg({ type: "", text: "" });
    setSaving(true);
    try {
      const res = await api.put("/trainers/me/profile", form);
      login(auth.token, "trainer", { ...auth.profile, ...res.data });
      setInfo((i) => ({ ...i, ...form }));
      setMsg({ type: "success", text: "Profile updated." });
    } catch (err) {
      setMsg({ type: "error", text: err.response?.data?.message || "Could not update your profile." });
    } finally { setSaving(false); }
  };

  return (
    <div>
      <PageHeader eyebrow="Your space" title="My Profile" subtitle="This introduction is what clients see when they choose a trainer." />
      <ProfileHero
        name={auth.profile.fullName} subtitle={auth.profile.email} photo={info.profilePhoto}
        chips={[info.modality, auth.profile.trainerId && `ID ${auth.profile.trainerId}`]}
      />
      <div className="grid lg:grid-cols-3 gap-6 items-start">
        <form onSubmit={save} className="lg:col-span-2">
          <Panel icon="profile" title="Professional Profile" description="Keep your introduction and credentials current.">
            <div className="space-y-5">
              <Notice type={msg.type}>{msg.text}</Notice>
              <Field label="Mobile"><input className="input-pro" value={form.mobile} onChange={set("mobile")} /></Field>
              <Field label="Bio" hint="A short professional introduction shown to clients."><textarea rows="4" className="input-pro" value={form.bio} onChange={set("bio")} /></Field>
              <Field label="Experience"><input className="input-pro" value={form.experience} onChange={set("experience")} /></Field>
              <div className="grid sm:grid-cols-2 gap-5">
                <Field label="Qualifications"><input className="input-pro" value={form.qualifications} onChange={set("qualifications")} /></Field>
                <Field label="Certifications"><input className="input-pro" value={form.certifications} onChange={set("certifications")} /></Field>
              </div>
              <Field label="Languages"><input className="input-pro" value={form.languages} onChange={set("languages")} /></Field>
            </div>
            <FormActions>
              <button disabled={saving} className="btn-primary w-full sm:w-auto disabled:opacity-60">{saving ? "Saving..." : "Save Profile"}</button>
            </FormActions>
          </Panel>
        </form>
        <Panel icon="clients" title="Snapshot" description="Managed by the admin.">
          <div className="space-y-3">
            <InfoItem label="Mobile" value={info.mobile} />
            <InfoItem label="Gender" value={info.gender && info.gender[0].toUpperCase() + info.gender.slice(1)} />
            <InfoItem label="Modality" value={info.modality} />
            <InfoItem label="Specialization" value={info.specialization} />
            <InfoItem label="Experience" value={info.experience} />
          </div>
        </Panel>
      </div>
    </div>
  );
}
