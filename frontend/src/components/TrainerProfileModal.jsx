import React from "react";
import Modal from "./Modal.jsx";
import TrainerPhoto from "./TrainerPhoto.jsx";

const splitList = (v) => String(v || "").split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean);

const Row = ({ label, children }) => (children ? (
  <div>
    <p className="text-[11px] uppercase tracking-wide text-teal-900/45 mb-1">{label}</p>
    <div className="text-sm text-teal-900/85 leading-relaxed">{children}</div>
  </div>
) : null);

const Chips = ({ items }) => (items.length ? (
  <div className="flex flex-wrap gap-1.5">{items.map((c) => <span key={c} className="text-xs rounded-full bg-sage-100 text-teal-800 px-3 py-1">{c}</span>)}</div>
) : null);

// Complete public profile of a trainer (only the safe public fields the API returns). `onSelect` adds the Select button.
export default function TrainerProfileModal({ trainer, open, onClose, onSelect, busy = false }) {
  return (
    <Modal open={open && !!trainer} onClose={onClose} title={trainer?.fullName || "Trainer profile"} wide>
      {trainer && (
        <div className="space-y-5">
          <div className="rounded-2xl overflow-hidden max-h-72 sm:max-h-80">
            <TrainerPhoto trainer={trainer} className="aspect-[16/10] sm:aspect-[16/9]" initialSize="text-5xl" />
          </div>
          <div>
            <p className="text-xs text-sage-600 font-medium">{trainer.modality}</p>
            {trainer.specialization && <p className="text-sm text-teal-900/80 mt-0.5">{trainer.specialization}</p>}
          </div>
          <Row label="About"><p className="whitespace-pre-line">{trainer.bio}</p></Row>
          <Row label="Experience">{trainer.experience}</Row>
          <Row label="Qualifications"><Chips items={splitList(trainer.qualifications)} /></Row>
          <Row label="Certifications"><Chips items={splitList(trainer.certifications)} /></Row>
          <Row label="Languages"><Chips items={splitList(trainer.languages)} /></Row>
          <div className="flex gap-2 pt-1">
            {onSelect && <button onClick={() => onSelect(trainer)} disabled={busy} className="btn-primary !py-2.5 flex-1 disabled:opacity-60">Select Trainer</button>}
            <button onClick={onClose} className="btn-outline !py-2.5">Close</button>
          </div>
        </div>
      )}
    </Modal>
  );
}
