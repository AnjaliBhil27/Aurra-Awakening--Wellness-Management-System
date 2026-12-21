import React, { useState } from "react";
import SectionHeading from "../../components/SectionHeading.jsx";

const faqs = [
  { q: "How do online session work?Are they as effective?", a: "All AURRA sessions happen live over video call — private, one-on-one, and guided in real time. Yoga, meditation, NLP, hypnotherapy and even energy healing translate beautifully online; many clients find opening up easier from the comfort of their own space. All you need is a quiet corner and a stable connection. We work with clients across India and internationally." },
  { q: "Is this therapy?DO I need a diagnosis to come?", a: "No diagnosis needed — and no label will ever be put on you. AURRA is a holistic emotional wellness practice, not a medical clinic. Many of our clients are simply stressed, tired or stuck. If you're under medical or psychiatric care, our work complements it beautifully; it doesn't replace it." },
  { q: "I am not Spiritual?Is this still for me?", a: "Completely. Nothing at AURRA requires belief — only willingness. Our practices are taught simply and practically, without dogma. Skeptics are some of our favourite clients, because the results speak in their language: better sleep, quieter thoughts, steadier days." },
  { q: "How is AURRA different from other meditation and yoga apps?", a: "Apps and classes give you one tool and no guidance on when or why to use it. AURRA begins with understanding you, then builds a personalised path across six modalities — with real practitioners who adjust the journey as you grow." },
  { q: "What happens in first consultation?", a: " A private, unhurried conversation. We listen to what you're experiencing, answer your questions, and — only if it feels right — recommend a path. There's no pressure and no obligation. Understanding comes first, always." },
  { q: "How soon will I see results?", a: "Most clients feel noticeably calmer after their very first sessions — deeper rest, easier breath. Deeper shifts in patterns like overthinking or emotional exhaustion typically unfold over weeks of consistent practice. We'll always be honest with you about what to expect." },
  { q: "Is Everything I shared is confidential?", a: "Absolutely. Discretion is fundamental to how we work. Your sessions, your story and even the fact that you're working with us remain completely confidential." },
];

export default function FAQ() {
  const [open, setOpen] = useState(null);
  return (
    <div className="section max-w-3xl">
      <SectionHeading eyebrow="Questions" title="Frequently Asked Questions" />
      <div className="space-y-4">
        {faqs.map((f, idx) => (
          <div key={idx} className="card !p-0 overflow-hidden">
            <button
              className="w-full text-left px-6 py-5 flex justify-between items-center"
              onClick={() => setOpen(open === idx ? null : idx)}
            >
              <span className="font-medium text-teal-900">{f.q}</span>
              <span className="text-sage-500 text-xl">{open === idx ? "−" : "+"}</span>
            </button>
            {open === idx && <p className="px-6 pb-5 text-sm text-teal-900/70">{f.a}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
