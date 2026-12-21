import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import api from "../../api/axios.js";
import { PageHeader, Panel, InfoItem, Field, Notice, FormActions } from "../../components/ProfileUI.jsx";

const Msg = ({ m }) => <Notice type={m.type}>{m.text}</Notice>;

export default function Settings() {
  const { auth, login } = useAuth();
  const [info, setInfo] = useState(null);
  const [mobile, setMobile] = useState("");
  const [profMsg, setProfMsg] = useState({ type: "", text: "" });
  const [savingProf, setSavingProf] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwMsg, setPwMsg] = useState({ type: "", text: "" });
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    api.get(`/trainers/${auth.profile.id}`).then((r) => { setInfo(r.data); setMobile(r.data.mobile || ""); }).catch(() => {});
  }, [auth.profile.id]);

  const saveContact = async (e) => {
    e.preventDefault();
    if (savingProf) return;
    setProfMsg({ type: "", text: "" });
    if (!/^[+\d][\d\s-]{6,17}$/.test(mobile.trim())) return setProfMsg({ type: "error", text: "Enter a valid mobile number." });
    setSavingProf(true);
    try {
      const { data } = await api.put("/trainers/me/profile", { mobile: mobile.trim() });
      setInfo((i) => ({ ...i, mobile: data.mobile }));
      login(auth.token, "trainer", { ...auth.profile, mobile: data.mobile });
      setProfMsg({ type: "success", text: "Contact details updated." });
    } catch (err) {
      setProfMsg({ type: "error", text: err.response?.data?.message || "Could not update contact details." });
    } finally { setSavingProf(false); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (savingPw) return;
    setPwMsg({ type: "", text: "" });
    if (pw.next.length < 6) return setPwMsg({ type: "error", text: "New password must be at least 6 characters." });
    if (pw.next !== pw.confirm) return setPwMsg({ type: "error", text: "New passwords do not match." });
    if (!auth.profile.mustResetPassword && !pw.current) return setPwMsg({ type: "error", text: "Enter your current password." });
    setSavingPw(true);
    try {
      await api.post("/trainers/me/change-password", { currentPassword: pw.current, newPassword: pw.next });
      setPw({ current: "", next: "", confirm: "" });
      login(auth.token, "trainer", { ...auth.profile, mustResetPassword: false });
      setPwMsg({ type: "success", text: "Password updated successfully." });
    } catch (err) {
      setPwMsg({ type: "error", text: err.response?.data?.message || "Could not update password." });
    } finally { setSavingPw(false); }
  };

  return (
    <div>
      <PageHeader eyebrow="Preferences" title="Settings" subtitle="Manage your profile and account security." />

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <Panel icon="profile" title="Profile Settings" description="Name, email, modality and rate are managed by the admin."
          action={<Link to="/trainer/profile" className="text-xs font-medium text-teal-800 hover:underline whitespace-nowrap">Full profile →</Link>}>
          <div className="grid sm:grid-cols-2 gap-3">
            <InfoItem label="Full Name" value={info?.fullName || auth.profile.fullName} />
            <InfoItem label="Email" value={info?.email || auth.profile.email} />
            <InfoItem label="Trainer ID" value={info?.trainerId || auth.profile.trainerId} />
            <InfoItem label="Assigned Modality" value={info?.modality || auth.profile.modality} />
            <InfoItem label="Specialization" value={info?.specialization} />
            <InfoItem label="Status" value={info?.status && info.status[0].toUpperCase() + info.status.slice(1)} />
          </div>
          <form onSubmit={saveContact} className="pt-5 mt-5 border-t border-sage-100 space-y-4">
            <Field label="Mobile (editable)"><input className="input-pro" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="+91 98765 43210" /></Field>
            <Msg m={profMsg} />
            <button disabled={savingProf} className="btn-primary w-full sm:w-auto disabled:opacity-60">{savingProf ? "Saving..." : "Save Contact Details"}</button>
          </form>
        </Panel>

        <div className="space-y-6">
          <Panel icon={{ auth: "lock" }} title="Account & Security" description="Your password is never shown. Choose at least 6 characters.">
            <form onSubmit={changePassword} className="space-y-4" autoComplete="off">
              <Field label="Current Password"><input type="password" autoComplete="current-password" className="input-pro" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></Field>
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="New Password"><input type="password" autoComplete="new-password" className="input-pro" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></Field>
                <Field label="Confirm New Password"><input type="password" autoComplete="new-password" className="input-pro" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></Field>
              </div>
              <Msg m={pwMsg} />
              <button disabled={savingPw} className="btn-primary w-full sm:w-auto disabled:opacity-60">{savingPw ? "Updating..." : "Update Password"}</button>
            </form>
          </Panel>
        </div>
      </div>
    </div>
  );
}
