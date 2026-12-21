import React, { useCallback, useEffect, useState } from "react";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import Modal from "./Modal.jsx";
import TrainerPicker from "./TrainerPicker.jsx";

// Shows the live trainer-request status from the database on the user's dashboard and on the plan page:
//   pending  -> request sent, waiting (payment is NOT blocked)
//   rejected -> clear rejection notice + "Select Another Trainer" (repeatable until a trainer accepts)
//   none     -> no trainer chosen yet + "Select a Trainer"
//   accepted -> nothing to show (My Trainer section already shows them)
// Re-checks every 20 s and on window focus, so a rejection appears without a manual refresh.
export default function TrainerRequestBanner({ onChange }) {
  const { updateProfile } = useAuth();
  const [info, setInfo] = useState(null);
  const [picking, setPicking] = useState(false);
  const [sentMsg, setSentMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() =>
    api.get("/users/me/trainer-request").then((r) => {
      setInfo(r.data);
      updateProfile({ trainerAssignmentStatus: r.data.status, assignedTrainerId: r.data.trainer?._id || null, modality: r.data.modality, accountStatus: r.data.accountStatus });
    }).catch(() => {}), []);

  useEffect(() => {
    load();
    const t = setInterval(load, 20000);
    window.addEventListener("focus", load);
    return () => { clearInterval(t); window.removeEventListener("focus", load); };
  }, [load]);

  const sent = async () => {
    setPicking(false);
    setSentMsg("Your trainer request has been sent successfully!");
    await load();
    onChange?.();
  };

  const withdraw = async () => {
    if (busy) return;
    setBusy(true); setError("");
    try { await api.post("/users/me/trainer-request/cancel"); setSentMsg(""); await load(); onChange?.(); }
    catch (e) { setError(e.response?.data?.message || "Could not withdraw the request."); load(); }
    finally { setBusy(false); }
  };

  if (!info) return null;
  const s = info.trainerRequestStatus || info.status;
  const unpaid = info.paymentStatus !== "successful" && info.accountStatus !== "active";
  const first = (n) => (n || "Your trainer").split(" ")[0];

  return (
    <>
      {sentMsg && s === "pending" && (
        <div role="status" className="animate-pop rounded-xl border border-sage-300 bg-sage-50 text-sage-700 text-sm px-4 py-3 mb-4 flex items-center justify-between gap-3">
          <span>{sentMsg}</span>
          <button onClick={() => setSentMsg("")} className="text-xs underline">Dismiss</button>
        </div>
      )}
      {error && <p className="text-red-600 text-sm bg-red-50 rounded-lg px-4 py-2 mb-4">{error}</p>}

      {s === "pending" && info.trainer && (
        <div className="rounded-2xl border border-gold-400/60 bg-gold-300/20 px-5 py-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-teal-900 flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-gold-500 animate-pulse" /> Request sent to {info.trainer.fullName} · awaiting reply</p>
            <p className="text-xs text-teal-900/60 mt-1">{unpaid ? "You don't need to wait: you can choose your plan and pay now." : "Your plan and payment are not affected while you wait."}</p>
          </div>
          <button onClick={withdraw} disabled={busy} className="text-xs text-teal-900/60 hover:text-teal-900 underline self-start sm:self-center disabled:opacity-50">Withdraw request</button>
        </div>
      )}

      {s === "rejected" && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="font-medium text-red-800">{info.lastRejection?.trainerName || "Your trainer"} is unable to take you on right now</p>
              {info.lastRejection?.reason && <p className="text-sm text-red-700/80 mt-0.5">“{info.lastRejection.reason}”</p>}
              <p className="text-xs text-red-700/70 mt-1">Your registration{unpaid ? "" : ", plan and payment"} {unpaid ? "is" : "are"} safe. Please select another trainer{unpaid ? "; you can still pay at any time." : "."}</p>
            </div>
            <button onClick={() => setPicking(true)} className="btn-primary !py-2.5 !px-6 text-sm shrink-0 self-start sm:self-center">Select Another Trainer</button>
          </div>
        </div>
      )}

      {s === "none" && (
        <div className="rounded-2xl border border-sage-200 bg-white px-5 py-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-teal-900/75">You haven't chosen a trainer yet.</p>
          <button onClick={() => setPicking(true)} className="btn-primary !py-2.5 !px-6 text-sm self-start sm:self-center">Select a Trainer</button>
        </div>
      )}

      <Modal open={picking} wide onClose={() => setPicking(false)} title={s === "rejected" ? "Select Another Trainer" : "Select a Trainer"}>
        {picking && <TrainerPicker initialModality={info.modality} onSent={sent} />}
      </Modal>
    </>
  );
}
