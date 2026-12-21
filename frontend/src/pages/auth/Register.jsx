import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../../api/axios.js";
import { useAuth } from "../../context/AuthContext.jsx";
import AIcon from "../../components/AuthIcons.jsx";
import { MODALITIES } from "../../constants/modalities.js";
import JourneyProgress from "../../components/JourneyProgress.jsx";

const todayStr = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const Box = ({ label, icon, children, className = "", right }) => (
  <div className={`relative flex items-center gap-3 rounded-xl border border-sage-200 bg-white/70 px-4 py-3 focus-within:ring-2 focus-within:ring-sage-300 ${className}`}>
    <span className="absolute -top-2.5 left-12 bg-cream px-1.5 text-[11px] text-teal-900/60">{label}</span>
    <AIcon name={icon} className="w-5 h-5 text-teal-800 shrink-0" />
    {children}
    {right}
  </div>
);
const inp = "flex-1 min-w-0 bg-transparent outline-none text-sm placeholder:text-teal-900/35";
const sel = `${inp} appearance-none cursor-pointer`;

export default function Register() {
  const [form, setForm] = useState({
    registrationDate: todayStr(),
    fullName: "", email: "", mobile: "", dob: "", gender: "", city: "", modality: "",
    password: "", confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [showCpw, setShowCpw] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return; // duplicate-submit guard
    setError("");
    setSuccess("");
    if (form.password !== form.confirmPassword) { setError("Passwords do not match"); return; }
    setLoading(true);
    try {
      // Saves the registration (unpaid, inactive). Trainer, plan and payment come next; the dashboard stays locked until
      // the payment has been verified by the server.
      const { data } = await api.post("/auth/user/register", { ...form, registrationDate: todayStr() });
      login(data.token, "user", data.user);
      navigate("/select-trainer", { replace: true });
    } catch (err) {
      const status = err.response?.status;
      const msg = err.response?.data?.message;
      if (status && status < 500 && msg) setError(msg);
      else if (!err.response || !err.response.data?.message) setError("Cannot reach the server. Please make sure the backend (port 5000) and MongoDB are running, then try again.");
      else setError(`Registration failed on the server: ${err.response.data.error || msg}`);
    } finally {
      setLoading(false);
    }
  };

  const regDisplay = form.registrationDate.split("-").reverse().join("-");

  return (
    <div className="section max-w-3xl !pt-10">
      <div className="text-center">
        <p className="text-xs tracking-[0.25em] uppercase text-teal-900/60 flex items-center justify-center gap-3">
          <span className="w-12 h-px bg-sage-300" /> Your journey begins here <span className="w-12 h-px bg-sage-300" />
        </p>
        <h2 className="text-4xl md:text-5xl text-teal-800 font-serif font-semibold mt-3">Begin Your Journey</h2>
        <p className="text-teal-900/60 mt-3 max-w-lg mx-auto">
          Create your AURRA account and choose your modality. Next you'll choose your trainer and plan, then complete your payment.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 bg-cream rounded-3xl shadow-soft border border-sage-100 px-5 sm:px-10 py-8">
        <JourneyProgress current={0} className="mb-8" />

        <h3 className="text-3xl text-teal-800 font-serif font-semibold">Registration Details</h3>
        <p className="text-teal-900/60 text-sm mt-1 mb-6">Tell us a little about yourself to get started.</p>

        {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
        {success && <p className="text-green-600 text-sm mb-3">{success}</p>}

        <div className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-5">
            <Box label="Full Name *" icon="user">
              <input name="fullName" required placeholder="Enter your full name" onChange={handleChange} className={inp} />
            </Box>
            <Box label="Email *" icon="mail">
              <input name="email" type="email" required placeholder="Enter your email address" onChange={handleChange} className={inp} />
            </Box>
          </div>
          <Box label="Mobile Number *" icon="phone">
            <input name="mobile" required placeholder="+91 98765 43210" onChange={handleChange} className={inp} />
          </Box>
          <Box label="Registration Date" icon="calendar" className="!bg-sage-50">
            <input value={regDisplay} readOnly disabled className={`${inp} text-teal-900/70 cursor-not-allowed`} />
            <AIcon name="calendar" className="w-5 h-5 text-teal-900/50" />
          </Box>
          <div className="grid sm:grid-cols-2 gap-5">
            <Box label="Modality *" icon="lotus" right={<AIcon name="chevron" className="w-4 h-4 text-teal-900/60" />}>
              <select name="modality" required value={form.modality} onChange={handleChange} className={sel}>
                <option value="" disabled>Select a modality</option>
                {MODALITIES.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </Box>
            <Box label="Gender (optional)" icon="gender" right={<AIcon name="chevron" className="w-4 h-4 text-teal-900/60" />}>
              <select name="gender" value={form.gender} onChange={handleChange} className={sel}>
                <option value="">Select gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </Box>
          </div>
          <Box label="City" icon="pin">
            <input name="city" placeholder="Enter your city" onChange={handleChange} className={inp} />
          </Box>

          <h4 className="text-xl text-teal-800 font-serif font-semibold pt-1">Password</h4>
          <div className="grid sm:grid-cols-2 gap-5">
            <Box label="Password *" icon="lock" right={
              <button type="button" onClick={() => setShowPw(!showPw)} className="text-teal-900/60"><AIcon name={showPw ? "eye" : "eyeOff"} className="w-5 h-5" /></button>}>
              <input name="password" type={showPw ? "text" : "password"} required placeholder="Create a password" onChange={handleChange} className={inp} />
            </Box>
            <Box label="Confirm Password *" icon="lock" right={
              <button type="button" onClick={() => setShowCpw(!showCpw)} className="text-teal-900/60"><AIcon name={showCpw ? "eye" : "eyeOff"} className="w-5 h-5" /></button>}>
              <input name="confirmPassword" type={showCpw ? "text" : "password"} required placeholder="Confirm your password" onChange={handleChange} className={inp} />
            </Box>
          </div>
          <button disabled={loading} className="w-full flex items-center justify-center gap-2 rounded-full bg-teal-800 hover:bg-teal-900 text-cream py-4 font-medium shadow-soft transition-all disabled:opacity-60 disabled:cursor-not-allowed">
            {loading ? "Creating your account..." : <>Register & Continue <AIcon name="arrow" className="w-5 h-5" /></>}
          </button>
          <p className="text-center text-sm text-teal-900/60">
            Already have an account? <Link to="/login" className="text-teal-800 font-semibold">Login</Link>
          </p>
        </div>
      </form>
    </div>
  );
}
