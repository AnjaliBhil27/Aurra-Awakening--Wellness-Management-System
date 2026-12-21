import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";

// Enforces the order  register -> plan & payment -> dashboard  from the state stored in the database (never
// localStorage), so it holds across logins, devices and refreshes. The trainer request is NOT part of this order:
// pending, accepted and rejected requests all allow plan selection, payment and the dashboard.
//   step="trainer"   : only for a user with no trainer request yet (or a rejected one, when not yet paid)
//   step="plan"      : plan selection and payment - always allowed
//   step="dashboard" : only a paid (active) account
// The payment API enforces the real rules on the server; this gate is a convenience, not the only guard.
export default function JourneyGate({ step, children }) {
  const { updateProfile } = useAuth();
  const [info, setInfo] = useState(undefined); // undefined = loading, null = could not check

  useEffect(() => {
    let alive = true;
    api.get("/users/me/trainer-request")
      .then((res) => {
        if (!alive) return;
        const d = res.data;
        updateProfile({ accountStatus: d.accountStatus, trainerAssignmentStatus: d.status, assignedTrainerId: d.trainer?._id || null, modality: d.modality });
        setInfo(d);
      })
      .catch(() => alive && setInfo(null)); // never lock the user out because of a network blip
    return () => { alive = false; };
  }, []);

  if (info === undefined) return <div className="min-h-[60vh] flex items-center justify-center text-teal-900/50 text-sm">Loading...</div>;
  if (info === null) {
    // Could not reach the server. Step pages stay usable, but the dashboard never opens on an unverified state.
    if (step !== "dashboard") return children;
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-sm text-teal-900/70">
        <p>We couldn't verify your account right now.</p>
        <button onClick={() => window.location.reload()} className="btn-outline !py-2 !px-6 text-sm">Try again</button>
      </div>
    );
  }

  const active = info.accountStatus === "active";
  const hasRequest = info.status === "pending" || info.status === "accepted";
  if (step === "trainer" && (hasRequest || active)) return <Navigate to={active ? "/dashboard" : "/plans"} replace />;
  if (step === "dashboard" && !active) return <Navigate to="/plans" replace />;
  return children;
}
