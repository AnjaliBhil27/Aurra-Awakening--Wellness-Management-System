import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api/axios.js";
import { useAuth } from "../../context/AuthContext.jsx";
import SectionHeading from "../../components/SectionHeading.jsx";
import TrainerRequestBanner from "../../components/TrainerRequestBanner.jsx";
import JourneyProgress from "../../components/JourneyProgress.jsx";

export default function Plans() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const { auth } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/plans", { params: auth?.role === "user" && auth.profile?.modality ? { modality: auth.profile.modality } : {} }).then((res) => setPlans(res.data)).finally(() => setLoading(false));
  }, [auth?.role, auth?.profile?.modality]);

  const handleSelect = (planId) => {
    if (!auth) {
      navigate("/register");
      return;
    }
    navigate(`/checkout/${planId}`);
  };

  return (
    <div className="section">
      <SectionHeading eyebrow="Choose Your Path" title="Plans & Pricing" subtitle="Select the plan that fits where you are right now." />
      {auth?.role === "user" && auth.profile?.accountStatus !== "active" && <JourneyProgress current={2} className="max-w-3xl mx-auto mb-10" />}
      {auth?.role === "user" && <div className="max-w-5xl mx-auto"><TrainerRequestBanner /></div>}
      {loading ? (
        <p className="text-center text-teal-900/60">Loading plans...</p>
      ) : plans.length === 0 ? (
        <p className="text-center text-teal-900/60">No plans are available for your modality right now. Please check back soon.</p>
      ) : (
        <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {plans.map((p) => (
            <div key={p._id} className="card flex flex-col">
              <h4 className="text-xl text-teal-900 mb-2">{p.name}</h4>
              <p className="text-sm text-teal-900/70 mb-4 flex-1">{p.description}</p>
              <ul className="text-xs text-teal-900/60 space-y-1 mb-4">
                {p.features?.map((f) => <li key={f}>• {f}</li>)}
              </ul>
              <p className="text-sm font-medium text-sage-600 mb-1">{p.sessionCount} session day{p.sessionCount === 1 ? "" : "s"}</p>
              <p className="text-xs text-earth-500 mb-1">Use them on any dates · {p.duration}{p.modality && p.modality !== "All" ? ` · ${p.modality}` : ""}</p>
              <p className="text-3xl font-serif text-teal-900 mb-4">₹{p.price}</p>
              <button onClick={() => handleSelect(p._id)} className="btn-primary w-full">
                Select Plan
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
