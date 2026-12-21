import React, { useState } from "react";
import SectionHeading from "../../components/SectionHeading.jsx";

const modalities = [
  {
    name: "Dynamic Yoga & Pranayama",
    icon: "🧘",
    short: "Movement and breathwork to release tension and restore vitality.",
    long: "A blend of dynamic asana sequences and pranayama (breath control) designed to release stored physical tension, calm the nervous system and build steady inner energy.",
  },
  {
    name: "Meditation",
    icon: "🌿",
    short: "Guided practices to quiet the mind and deepen self-awareness.",
    long: "Guided meditation sessions tailored to your state of mind — from grounding practices for anxiety to deep stillness for clarity and emotional balance.",
  },
  {
    name: "NLP Coaching",
    icon: "🧠",
    short: "Reframe limiting patterns and unlock new ways of thinking.",
    long: "Neuro-Linguistic Programming coaching helps identify and shift limiting beliefs and behavioral patterns, replacing them with empowering, sustainable ones.",
  },
  {
    name: "Clinical Hypnotherapy",
    icon: "✨",
    short: "Access the subconscious to release deep-seated blocks.",
    long: "A clinical, evidence-informed approach to hypnotherapy that works with the subconscious mind to address anxiety, habits, fears and emotional blocks.",
  },
  {
    name: "Reiki Healing",
    icon: "🌸",
    short: "Gentle energy healing to restore balance and calm.",
    long: "A gentle, non-invasive energy healing practice that promotes deep relaxation, emotional release and a renewed sense of inner balance.",
  },
  {
    name: "Ho'oponopono",
    icon: "🌊",
    short: "An ancient Hawaiian practice of forgiveness and reconciliation.",
    long: "A traditional Hawaiian practice of reconciliation and forgiveness — used to release emotional burdens tied to relationships, guilt and past experiences.",
  },
];

export default function Modalities() {
  const [active, setActive] = useState(null);

  return (
    <div className="section">
      <SectionHeading
        eyebrow="Healing & Wellness"
        title="Our Modalities"
        subtitle="Each modality can be offered on its own or woven together into a personalized program."
      />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {modalities.map((m) => (
          <div key={m.name} className="card flex flex-col">
            <div className="text-4xl mb-4">{m.icon}</div>
            <h4 className="text-xl text-teal-900 mb-2">{m.name}</h4>
            <p className="text-sm text-teal-900/70 mb-4 flex-1">{m.short}</p>
            <button
              onClick={() => setActive(m)}
              className="text-sage-600 text-sm font-medium hover:underline text-left"
            >
              Learn More →
            </button>
          </div>
        ))}
      </div>

      {active && (
        <div
          className="fixed inset-0 bg-teal-900/40 backdrop-blur-sm flex items-center justify-center p-6 z-50"
          onClick={() => setActive(null)}
        >
          <div
            className="bg-cream rounded-xl2 max-w-lg w-full p-8 shadow-soft relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="absolute top-4 right-5 text-teal-900/60 hover:text-teal-900"
              onClick={() => setActive(null)}
            >
              ✕
            </button>
            <div className="text-4xl mb-4">{active.icon}</div>
            <h3 className="text-2xl text-teal-900 mb-3">{active.name}</h3>
            <p className="text-sm text-teal-900/70 leading-relaxed">{active.long}</p>
          </div>
        </div>
      )}
    </div>
  );
}
