import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api/axios.js";
import { MODALITIES } from "../../constants/modalities.js";
import { PageHeader } from "../../components/admin/AdminUI.jsx";

const PHOTO_TYPES = ["image/jpeg", "image/png"];
const PHOTO_MAX = 2 * 1024 * 1024; // 2 MB (the server enforces the same limits)
const readAsDataUrl = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(new Error("Could not read the selected file"));
  r.readAsDataURL(file);
});

const emptyForm = {
  fullName: "", email: "", mobile: "", gender: "", modality: "", specialization: "", experience: "", sessionRate: "", bio: "", qualifications: "", certifications: "", languages: "",
  password: "", confirmPassword: "",
};

const Field = ({ label, error, hint, className = "", children }) => (
  <div className={className}>
    <label className="label">{label}</label>
    {children}
    {hint && !error && <p className="text-[11px] text-teal-900/40 mt-1">{hint}</p>}
    {error && <p className="text-[11px] text-red-600 mt-1">{error}</p>}
  </div>
);

const Section = ({ title, children }) => (
  <div>
    <h3 className="text-base font-serif text-teal-800 mb-2 pb-1 border-b border-sage-100">{title}</h3>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">{children}</div>
  </div>
);

const validate = (f) => {
  const e = {};
  if (f.fullName.trim().length < 2) e.fullName = "Enter the trainer's full name";
  if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = "Enter a valid email address";
  if (!/^[+\d][\d\s-]{6,17}$/.test(f.mobile.trim())) e.mobile = "Enter a valid mobile number";
  if (!f.gender) e.gender = "Select a gender";
  if (!f.modality) e.modality = "Select a modality";
  if (!f.specialization.trim()) e.specialization = "Specialization is required";
  if (!f.experience.trim()) e.experience = "Experience is required";
  const rate = Number(f.sessionRate);
  if (!Number.isFinite(rate) || rate <= 0) e.sessionRate = "Enter a valid positive rate";
  if (f.password.length < 6) e.password = "Minimum 6 characters";
  if (f.confirmPassword !== f.password) e.confirmPassword = "Passwords do not match";
  return e;
};

export default function AddTrainer() {
  const [form, setForm] = useState(emptyForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const [photo, setPhoto] = useState(null); // { dataUrl, name }
  const [photoError, setPhotoError] = useState("");
  const fileRef = useRef(null);

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    setPhotoError("");
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type) || !/\.(jpe?g|png)$/i.test(file.name)) {
      setPhoto(null); if (fileRef.current) fileRef.current.value = "";
      setPhotoError("Please choose a JPG, JPEG or PNG image.");
      return;
    }
    if (file.size > PHOTO_MAX) {
      setPhoto(null); if (fileRef.current) fileRef.current.value = "";
      setPhotoError("The image is too large. Maximum size is 2 MB.");
      return;
    }
    try { setPhoto({ dataUrl: await readAsDataUrl(file), name: file.name }); }
    catch (err) { setPhoto(null); setPhotoError(err.message); }
  };
  const clearPhoto = () => { setPhoto(null); setPhotoError(""); if (fileRef.current) fileRef.current.value = ""; };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return; // block duplicate submissions
    setError("");
    const errs = validate(form);
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;
    setSubmitting(true);
    try {
      await api.post("/trainers", {
        ...form,
        fullName: form.fullName.trim(), email: form.email.trim(), mobile: form.mobile.trim(),
        specialization: form.specialization.trim(), experience: form.experience.trim(),
        sessionRate: Number(form.sessionRate),
        ...(photo ? { profilePhotoData: photo.dataUrl } : {}),
      });
      setSuccess(true); // only after the backend confirmed
    } catch (err) {
      const msg = err.response?.data?.message;
      setError(err.response?.status && err.response.status < 500 && msg ? msg : (photo ? "Could not register trainer or upload the photo. Please try again." : "Could not register trainer. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  const startAnother = () => {
    setForm(emptyForm);
    setFieldErrors({});
    setError("");
    clearPhoto();
    setSuccess(false);
  };

  if (success) {
    return (
      <div className="card max-w-xl mx-auto text-center !py-10 hover:!translate-y-0">
        <div className="w-16 h-16 mx-auto rounded-full bg-sage-100 text-sage-600 flex items-center justify-center mb-4">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-8 h-8"><path d="M5 13l4 4L19 7" /></svg>
        </div>
        <h2 className="text-3xl text-teal-900">Trainer Registration Successful!</h2>
        <div className="flex flex-col sm:flex-row gap-3 justify-center mt-8">
          <button onClick={startAnother} className="btn-primary">Register Another Trainer</button>
          <button onClick={() => navigate("/admin/trainers")} className="btn-outline">View Trainers</button>
        </div>
      </div>
    );
  }

  const inputCls = (k) => `field ${fieldErrors[k] ? "!border-red-400" : ""}`;

  return (
    <div className="max-w-3xl mx-auto w-full">
      <PageHeader title="Add Trainer" subtitle="Create a trainer account. Share the email and password with them to log in."
        actions={<button type="button" onClick={() => navigate("/admin/trainers")} className="btn-outline !py-2 !px-5 text-sm">Back to Trainers</button>} />
      <form onSubmit={handleSubmit} noValidate className="card !p-5 md:!p-6 space-y-4 hover:!translate-y-0">
        {error && <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{error}</p>}

        <Section title="Personal Details">
          <Field label="Full Name *" error={fieldErrors.fullName}>
            <input value={form.fullName} onChange={set("fullName")} placeholder="Full name" className={inputCls("fullName")} />
          </Field>
          <Field label="Email *" error={fieldErrors.email}>
            <input type="email" value={form.email} onChange={set("email")} placeholder="trainer@example.com" className={inputCls("email")} />
          </Field>
          <Field label="Mobile *" error={fieldErrors.mobile}>
            <input value={form.mobile} onChange={set("mobile")} placeholder="+91 98765 43210" className={inputCls("mobile")} />
          </Field>
          <Field label="Gender *" error={fieldErrors.gender}>
            <select value={form.gender} onChange={set("gender")} className={inputCls("gender")}>
              <option value="">Select gender</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </Field>
        </Section>

        <Section title="Professional Details">
          <Field label="Modality *" error={fieldErrors.modality} hint="Trainer only sees clients, sessions and practices for this modality.">
            <select value={form.modality} onChange={set("modality")} className={inputCls("modality")}>
              <option value="" disabled>Select a modality...</option>
              {MODALITIES.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </Field>
          <Field label="Specialization *" error={fieldErrors.specialization}>
            <input value={form.specialization} onChange={set("specialization")} placeholder="e.g. Certified Yoga Instructor" className={inputCls("specialization")} />
          </Field>
          <Field label="Experience *" error={fieldErrors.experience}>
            <input value={form.experience} onChange={set("experience")} placeholder="e.g. 5 years" className={inputCls("experience")} />
          </Field>
          <Field label="Per Session Rate (₹) *" error={fieldErrors.sessionRate}>
            <input type="number" min="1" step="any" value={form.sessionRate} onChange={set("sessionRate")} placeholder="e.g. 500" className={inputCls("sessionRate")} />
          </Field>
          <Field label="Qualifications" hint="Separate several with commas">
            <input value={form.qualifications} onChange={set("qualifications")} placeholder="e.g. M.Sc. Yoga Therapy" className="field" />
          </Field>
          <Field label="Certifications" hint="Separate several with commas">
            <input value={form.certifications} onChange={set("certifications")} placeholder="e.g. RYT-500, Reiki Master" className="field" />
          </Field>
          <Field label="Languages" className="sm:col-span-2" hint="Separate several with commas">
            <input value={form.languages} onChange={set("languages")} placeholder="e.g. English, Hindi" className="field" />
          </Field>
          <Field label="Short Bio" className="sm:col-span-2">
            <textarea rows="2" value={form.bio} onChange={set("bio")} placeholder="A short introduction (optional)" className="field" />
          </Field>
        </Section>

        <Section title="Profile Photo">
          <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-24 h-24 rounded-2xl overflow-hidden bg-sage-100 border border-sage-200 flex items-center justify-center shrink-0">
              {photo ? <img src={photo.dataUrl} alt="Profile preview" className="w-full h-full object-cover object-top" /> : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-9 h-9 text-teal-800/40"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></svg>
              )}
            </div>
            <div className="min-w-0">
              <label htmlFor="trainer-photo" className="label">Upload Profile Photo</label>
              <input id="trainer-photo" ref={fileRef} type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" onChange={pickPhoto}
                className="block w-full text-sm text-teal-900/70 file:mr-3 file:rounded-full file:border-0 file:bg-teal-800 file:text-cream file:px-4 file:py-2 file:text-sm file:cursor-pointer" />
              <p className="text-[11px] text-teal-900/40 mt-1">JPG, JPEG or PNG, up to 2 MB. Optional; shown on trainer cards and the website Team page.</p>
              {photo && <button type="button" onClick={clearPhoto} className="text-xs text-teal-800 underline mt-1">Remove photo</button>}
              {photoError && <p role="alert" className="text-[11px] text-red-600 mt-1">{photoError}</p>}
            </div>
          </div>
        </Section>

        <Section title="Account Security">
          <Field label="Password *" error={fieldErrors.password}>
            <input type="password" autoComplete="new-password" value={form.password} onChange={set("password")} placeholder="Min. 6 characters" className={inputCls("password")} />
          </Field>
          <Field label="Confirm Password *" error={fieldErrors.confirmPassword}>
            <input type="password" autoComplete="new-password" value={form.confirmPassword} onChange={set("confirmPassword")} placeholder="Re-enter password" className={inputCls("confirmPassword")} />
          </Field>
        </Section>

        <button disabled={submitting} className="btn-primary !py-2.5 w-full sm:w-auto sm:min-w-[220px] disabled:opacity-60">
          {submitting ? "Registering..." : "Register Trainer"}
        </button>
      </form>
    </div>
  );
}
