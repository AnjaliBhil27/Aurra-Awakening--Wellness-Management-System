import { nextUserRoute } from "../../utils/journey.js";
import React, { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import api from "../../api/axios.js";
import { useAuth } from "../../context/AuthContext.jsx";
import AIcon from "../../components/AuthIcons.jsx";
import hero from "../../assets/login-hero.jpg";

const tabs = [
  { key: "user", label: "User", icon: "user" },
  { key: "trainer", label: "Trainer", icon: "trainer" },
  { key: "admin", label: "Admin", icon: "shield" },
];

const Leaf = ({ className }) => (
  <svg viewBox="0 0 120 120" className={className} fill="none">
    <g fill="#A6BF97" fillOpacity=".55" stroke="#87A873" strokeOpacity=".5">
      <path d="M10 110C20 70 50 30 100 10c-2 45-30 85-90 100z" />
      <path d="M40 100C45 75 65 55 95 45c-3 28-22 48-55 55z" fillOpacity=".35" />
    </g>
  </svg>
);

export default function Login() {
  const [tab, setTab] = useState("user");
  const [form, setForm] = useState({ email: "", password: "" });
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const paymentSuccess = !!location.state?.paymentSuccess;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post(`/auth/${tab}/login`, form);
      if (tab === "user") {
        login(data.token, "user", data.user);
        navigate(nextUserRoute(data.user));
      } else if (tab === "trainer") {
        login(data.token, "trainer", data.trainer);
        navigate("/trainer");
      } else {
        login(data.token, "admin", data.admin);
        navigate("/admin");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-5rem)] bg-[#F8F5EE] relative overflow-hidden">
      {/* Left hero */}
      <div
        className="hidden lg:block w-[52%] bg-cover bg-left"
        style={{ backgroundImage: `url(${hero})`, clipPath: "polygon(0 0, 100% 0, 86% 100%, 0 100%)" }}
        role="img"
        aria-label="Reconnect with your inner self"
      />
      <svg className="hidden lg:block absolute right-0 bottom-0 w-64 h-64 opacity-60" viewBox="0 0 200 200" fill="#A6BF97">
        <path d="M200 60c-40 10-60 40-70 70-10 30-40 50-80 70h150V60z" fillOpacity=".5" />
      </svg>

      {/* Right form */}
      <div className="flex-1 flex items-center justify-center p-5 sm:p-10">
        <div className="relative w-full max-w-xl bg-cream rounded-3xl shadow-soft border border-sage-100 px-6 sm:px-12 py-12 overflow-hidden">
          <Leaf className="absolute -top-2 -right-2 w-28 h-28 rotate-90 pointer-events-none" />
          <Leaf className="absolute -bottom-4 -left-3 w-28 h-28 -rotate-12 pointer-events-none" />

          <div className="relative">
            <h2 className="text-4xl text-teal-800 text-center font-serif font-semibold">Welcome Back</h2>
            <p className="text-center text-teal-900/55 mt-2 mb-8">Log in to continue your wellness journey</p>

            <div className="flex rounded-full bg-sage-100/70 p-1 mb-7">
              {tabs.map((t) => (
                <button
                  type="button"
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`flex-1 flex items-center justify-center gap-2 rounded-full py-3 text-sm font-medium transition-all ${
                    tab === t.key ? "bg-teal-800 text-cream shadow" : "text-teal-900/60"
                  }`}
                >
                  <AIcon name={t.icon} className="w-5 h-5" /> {t.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {paymentSuccess && !error && <p className="text-green-700 text-sm text-center bg-sage-100 rounded-xl py-2 px-3">Registration and payment complete! Your account is now active. Please log in with your registered email and password to open your dashboard.</p>}
              {error && <p className="text-red-600 text-sm text-center">{error}</p>}
              <div className="flex items-center gap-3 rounded-full border border-sage-200 bg-white/70 px-5 py-3.5 focus-within:ring-2 focus-within:ring-sage-300">
                <AIcon name="mail" className="w-5 h-5 text-teal-800" />
                <input
                  type="email" required placeholder="Email" autoComplete="email"
                  value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="flex-1 bg-transparent outline-none text-sm placeholder:text-teal-900/40"
                />
              </div>
              <div className="flex items-center gap-3 rounded-full border border-sage-200 bg-white/70 px-5 py-3.5 focus-within:ring-2 focus-within:ring-sage-300">
                <AIcon name="lock" className="w-5 h-5 text-teal-800" />
                <input
                  type={show ? "text" : "password"} required placeholder="Password" autoComplete="current-password"
                  value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="flex-1 bg-transparent outline-none text-sm placeholder:text-teal-900/40"
                />
                <button type="button" onClick={() => setShow(!show)} className="text-teal-900/60" aria-label="Toggle password visibility">
                  <AIcon name={show ? "eye" : "eyeOff"} className="w-5 h-5" />
                </button>
              </div>
              <button disabled={loading} className="w-full flex items-center justify-center gap-2 rounded-full bg-teal-800 hover:bg-teal-900 text-cream py-4 font-medium shadow-soft transition-all mt-2">
                {loading ? "Signing in..." : <>Login <AIcon name="arrow" className="w-5 h-5" /></>}
              </button>
              {tab === "user" && (
                <div className="flex items-center gap-4 pt-5 text-sm text-teal-900/60">
                  <span className="flex-1 h-px bg-sage-200" />
                  <span>New here? <Link to="/register" className="text-teal-800 font-semibold">Register</Link></span>
                  <span className="flex-1 h-px bg-sage-200" />
                </div>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
