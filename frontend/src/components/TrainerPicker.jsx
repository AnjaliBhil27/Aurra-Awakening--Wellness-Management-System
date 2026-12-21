import React, { useEffect, useState } from "react";
import api from "../api/axios.js";
import Modal from "./Modal.jsx";
import TrainerAvatar from "./TrainerAvatar.jsx";
import TrainerPhoto from "./TrainerPhoto.jsx";
import TrainerProfileModal from "./TrainerProfileModal.jsx";

const firstItems = (v, n = 2) => String(v || "").split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean).slice(0, n);

// Trainer selection for a logged-in user whose trainer request is "none" or "rejected". Used on /select-trainer (step 2
// of registration) and inside the dashboard ("Select Another Trainer"). Trainers come from the backend and are always
// limited to the modality chosen at registration; the server enforces this again when the request is sent.
// Sending a request only creates a pending request on the user's existing record: registration, plan and payment are
// never touched.
export default function TrainerPicker({ onSent }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [confirming, setConfirming] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoadError("");
    return api.get("/users/trainers/available")
      .then((r) => setList(r.data))
      .catch((e) => setLoadError(e.response?.data?.message || "We couldn't load trainers. Please refresh and try again."));
  };
  useEffect(() => { load(); }, []);

  const send = async () => {
    if (saving || !confirming) return; // duplicate-click guard (the server is atomic as well)
    setSaving(true); setError("");
    try {
      const { data } = await api.post("/users/me/select-trainer", { trainerId: confirming._id });
      setConfirming(null); setViewing(null);
      onSent?.(data);
    } catch (e) {
      setError(e.response?.data?.message || "Could not send your request. Please try again.");
      setConfirming(null);
      load(); // the list may be stale (e.g. the trainer just became unavailable)
    } finally { setSaving(false); }
  };

  const choose = (tr) => { setViewing(null); setConfirming(tr); };

  if (loadError) return (
    <div className="text-center space-y-3">
      <p className="text-red-600 text-sm bg-red-50 rounded-lg px-4 py-2 max-w-xl mx-auto">{loadError}</p>
      <button onClick={load} className="btn-outline !py-2 !px-6 text-sm">Try again</button>
    </div>
  );

  return (
    <div>
      {error && <p role="alert" className="text-center text-red-600 text-sm bg-red-50 rounded-lg px-4 py-2 max-w-xl mx-auto mb-5">{error}</p>}
      {list && <p className="text-center text-sm text-teal-900/60 mb-6">Trainers for <span className="font-medium text-teal-900">{list.modality}</span></p>}
      {!list && <p className="text-center text-teal-900/60 text-sm">Loading trainers...</p>}
      {list && list.trainers.length === 0 && (
        <div className="rounded-2xl border border-sage-200 bg-white/70 text-center p-6 max-w-xl mx-auto">
          <p className="text-teal-900 font-medium mb-1">No trainers are available for {list.modality} right now.</p>
          <p className="text-sm text-teal-900/60">Please check back soon. Your registration is saved, so you won't need to register again.</p>
          <button onClick={load} className="btn-outline !py-2 !px-6 text-sm mt-4">Refresh</button>
        </div>
      )}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {list?.trainers.map((tr) => {
          const quals = [...firstItems(tr.qualifications), ...firstItems(tr.certifications)].slice(0, 3);
          return (
            <article key={tr._id} className="card !p-0 overflow-hidden flex flex-col hover:!translate-y-0">
              <TrainerPhoto trainer={tr} className="aspect-[4/3]" initialSize="text-5xl" />
              <div className="p-5 flex flex-col flex-1">
                <h4 className="text-xl text-teal-900 leading-tight">{tr.fullName}</h4>
                <p className="text-xs text-sage-600 font-medium mt-1">{tr.modality}</p>
                {tr.specialization && <p className="text-sm text-teal-900/80 mt-1">{tr.specialization}</p>}
                {tr.experience && <p className="text-xs text-teal-900/55 mt-1">{tr.experience} experience</p>}
                {tr.bio && <p className="text-sm text-teal-900/65 line-clamp-3 mt-3">{tr.bio}</p>}
                {quals.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {quals.map((q) => <span key={q} className="text-[11px] rounded-full bg-sage-100 text-teal-800 px-2.5 py-1">{q}</span>)}
                  </div>
                )}
                <div className="mt-auto pt-5 grid grid-cols-2 gap-2">
                  <button onClick={() => setViewing(tr)} className="btn-outline !py-2.5 !px-3 text-sm">View Profile</button>
                  <button onClick={() => choose(tr)} className="btn-primary !py-2.5 !px-3 text-sm">Select Trainer</button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <TrainerProfileModal trainer={viewing} open={!!viewing} onClose={() => setViewing(null)} onSelect={choose} />

      <Modal open={!!confirming} onClose={() => !saving && setConfirming(null)} title="Select this trainer?">
        {confirming && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <TrainerAvatar trainer={confirming} size="w-14 h-14" />
              <div><p className="font-medium text-teal-900">{confirming.fullName}</p><p className="text-xs text-sage-600">{confirming.modality}</p></div>
            </div>
            <p className="text-sm text-teal-900/75">{confirming.fullName.split(" ")[0]} will receive your request. Next you'll choose your plan and complete your payment.</p>
            <div className="flex gap-2">
              <button onClick={send} disabled={saving} className="btn-primary !py-2.5 flex-1 disabled:opacity-60">{saving ? "Saving..." : "Confirm Trainer"}</button>
              <button onClick={() => setConfirming(null)} disabled={saving} className="btn-outline !py-2.5">Cancel</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
