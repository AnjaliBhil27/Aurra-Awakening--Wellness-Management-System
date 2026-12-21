import React from "react";

// Basic trainer information only: the short professional introduction (when the trainer has written one).
// Name, photo and modality are shown by the caller. No availability, time slots or scheduling is ever shown here.
export default function TrainerDetails({ trainer }) {
  if (!trainer?.bio) return null;
  return (
    <div className="pt-3 border-t border-sage-100">
      <p className="text-[11px] uppercase tracking-wide text-teal-900/45 mb-1">About</p>
      <p className="text-sm text-teal-900/80 leading-relaxed whitespace-pre-line">{trainer.bio}</p>
    </div>
  );
}
