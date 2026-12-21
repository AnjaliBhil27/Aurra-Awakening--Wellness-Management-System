import React from "react";
import { Link } from "react-router-dom";
import SectionHeading from "../../components/SectionHeading.jsx";

export default function Programs() {
  return (
    <div className="section">
      <SectionHeading
        eyebrow="AURRA Programs"
        title="Guided Wellness Programs"
        subtitle="Structured, multi-session journeys for deeper and lasting transformation."
      />
      <div className="max-w-3xl mx-auto card">
        <h3 className="text-2xl text-teal-900 mb-3">Inner Awakening Program</h3>
        <p className="text-sm text-teal-900/70 leading-relaxed mb-6">
          A personalized, multi-session journey combining meditation, breathwork, coaching and
          energy healing — designed to guide you from where you are now to a place of steady,
          embodied calm and clarity.
        </p>
        <ul className="text-sm text-teal-900/70 space-y-2 mb-6 list-disc list-inside">
          <li>Multiple guided sessions with a dedicated trainer</li>
          <li>Personalized modality selection based on your needs</li>
          <li>Ongoing support between sessions</li>
        </ul>
        <Link to="/plans" className="btn-primary">View Plans & Pricing</Link>
      </div>
    </div>
  );
}
