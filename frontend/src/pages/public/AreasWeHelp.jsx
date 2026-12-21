import React from "react";
import SectionHeading from "../../components/SectionHeading.jsx";
import { Link } from "react-router-dom";

const areas = [
  { title: "Stress & Burnout", desc: "Chronic overwhelm from work or life pressures that leaves you depleted." },
  { title: "Overthinking & Anxiety", desc: "A racing mind that won't settle, making rest and presence difficult." },
  { title: "Sleep Issues", desc: "Difficulty falling or staying asleep, leaving you tired and foggy." },
  { title: "Emotional Exhaustion", desc: "Feeling emotionally drained, numb, or disconnected from joy." },
  { title: "Lack of Clarity", desc: "Uncertainty about direction, purpose, or next steps in life." },
  { title: "Relationship Stress", desc: "Tension, miscommunication or emotional distance in relationships." },
];

export default function AreasWeHelp() {
  return (
    <div className="section">
      <SectionHeading
        eyebrow="We See You"
        title="Areas We Help With"
        subtitle="AURRA's modalities are chosen and combined based on what you're personally navigating."
      />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {areas.map((a) => (
          <div key={a.title} className="card">
            <h4 className="text-xl text-teal-900 mb-2">{a.title}</h4>
            <p className="text-sm text-teal-900/70 mb-4">{a.desc}</p>
            <Link to="/contact" className="text-sage-600 text-sm font-medium hover:underline">
              Talk to us →
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
