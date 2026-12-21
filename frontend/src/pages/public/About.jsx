import React from "react";
import SectionHeading from "../../components/SectionHeading.jsx";

export default function About() {
  return (
    <div className="section">
      <SectionHeading
        eyebrow="About AURRA"
        title="A gentle return to yourself"
        subtitle="AURRA Awakening exists to help people move from emotional overwhelm to inner clarity, using practices that honor both ancient wisdom and modern therapeutic understanding."
      />
      <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
        <div className="card">
          <h4 className="text-xl text-teal-900 mb-3">Our Philosophy</h4>
          <p className="text-sm text-teal-900/70 leading-relaxed">
            We believe true wellness is holistic — mind, body and emotion working in harmony. Every
            person's path is different, so we tailor our approach rather than offering one-size-fits-all
            solutions.
          </p>
        </div>
        <div className="card">
          <h4 className="text-xl text-teal-900 mb-3">Our Approach</h4>
          <p className="text-sm text-teal-900/70 leading-relaxed">
            Combining yoga, meditation, NLP coaching, clinical hypnotherapy, Reiki healing and
            Ho'oponopono, we create a personalized blend of modalities suited to what you're
            experiencing right now.
          </p>
        </div>
        <div className="card md:col-span-2">
          <h4 className="text-xl text-teal-900 mb-3">How AURRA Helps</h4>
          <p className="text-sm text-teal-900/70 leading-relaxed">
            From your very first consultation, we listen closely, understand what's beneath the
            surface, and guide you toward practices you can sustain — so growth isn't just a moment,
            but a lasting shift.
          </p>
        </div>
      </div>
    </div>
  );
}
