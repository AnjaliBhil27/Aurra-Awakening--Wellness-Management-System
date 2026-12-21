import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api/axios.js";
import { useAuth } from "../../context/AuthContext.jsx";
import TrainerPicker from "../../components/TrainerPicker.jsx";
import JourneyProgress from "../../components/JourneyProgress.jsx";

// Step 2 of the journey: Registration -> Choose Trainer -> Choose Plan -> Payment -> Complete.
// Trainers are loaded from the backend for the modality chosen at registration. Selecting one saves it against the
// user's registration and moves straight on to plan selection.
export default function SelectTrainer() {
  const { updateProfile } = useAuth();
  const navigate = useNavigate();
  const [req, setReq] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/users/me/trainer-request").then((r) => setReq(r.data)).catch(() => setError("We couldn't load your details. Please refresh and try again."));
  }, []);

  const sent = (data) => {
    updateProfile({ trainerAssignmentStatus: "pending", assignedTrainerId: data.assignedTrainerId });
    navigate(req?.accountStatus === "active" ? "/dashboard" : "/plans", { replace: true });
  };

  if (!req) return <div className="section text-center text-teal-900/60">{error || "Loading..."}</div>;

  return (
    <div className="section !pt-10">
      <div className="text-center mb-8">
        <p className="text-xs tracking-[0.25em] uppercase text-sage-500 font-medium">Step 2 · Choose your guide</p>
        <h2 className="text-3xl md:text-4xl text-teal-900 mt-3">Choose Your Trainer</h2>
        <p className="text-teal-900/65 mt-3 max-w-xl mx-auto">Registration complete. Pick the practitioner you'd like to work with, then choose your plan and complete your payment.</p>
      </div>
      <JourneyProgress current={1} className="mb-10 max-w-3xl mx-auto" />
      {req.rejections?.length > 0 && (
        <div className="rounded-xl bg-orange-50 border border-orange-200 text-orange-800 text-sm px-4 py-3 mb-6 max-w-3xl mx-auto">
          {req.rejections[0].trainerName} is unable to take you on right now. Please choose another trainer.
        </div>
      )}
      <div className="max-w-6xl mx-auto"><TrainerPicker onSent={sent} /></div>
    </div>
  );
}
