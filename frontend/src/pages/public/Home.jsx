import React from "react";
import { Link } from "react-router-dom";
import SectionHeading from "../../components/SectionHeading.jsx";
import logo from "../../assets/logo.png";

const areas = [
  { title: "Stress & Burnout", desc: "Release chronic tension and reclaim your energy." },
  { title: "Overthinking & Anxiety", desc: "Quiet the mental noise and find steady ground." },
  { title: "Sleep Issues", desc: "Restore natural rest through guided relaxation." },
  { title: "Emotional Exhaustion", desc: "Replenish emotional reserves with gentle healing." },
  { title: "Lack of Clarity", desc: "Reconnect with purpose and direction." },
  { title: "Relationship Stress", desc: "Heal patterns and communicate from a calmer place." },
];

const steps = [
  { title: "We Listen", desc: "Every journey begins with truly hearing where you are." },
  { title: "We Understand", desc: "We look beneath the surface to what you're really carrying." },
  { title: "We Guide", desc: "A personalized path forward, rooted in proven modalities." },
  { title: "You Practise", desc: "Simple, sustainable practices woven into daily life." },
  { title: "You Grow", desc: "Lasting transformation, one gentle step at a time." },
];

export default function Home() {
  return (
    <div>
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-sage-50 via-cream to-cream" />
        <div className="relative section flex flex-col lg:flex-row items-center gap-12 !pt-20">
          <div className="flex-1">
            <p className="text-xs uppercase tracking-[0.3em] text-sage-500 font-medium mb-5">
              Holistic Emotional Wellness
            </p>
            <h1 className="text-4xl md:text-6xl text-teal-900 leading-tight mb-6">
              Awaken your calm.
              <br /> Reclaim your clarity.
            </h1>
            <p className="text-teal-900/70 text-lg leading-relaxed mb-8 max-w-xl">
              AURRA Awakening blends yoga, meditation, NLP coaching, hypnotherapy and energy
              healing into a single, guided path back to yourself.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link to="/register" className="btn-primary">Begin Your Journey</Link>
              <Link to="/register" className="btn-outline">Book a Session</Link>
            </div>
          </div>
          <div className="flex-1 flex justify-center">
            <div className="relative">
              <div className="absolute -inset-8 bg-sage-200/40 rounded-full blur-3xl" />
              <img src={logo} alt="AURRA Awakening" className="relative w-72 md:w-96 drop-shadow-2xl" />
            </div>
          </div>
        </div>
      </section>

      <section className="section !pt-0">
        <div className="card max-w-4xl mx-auto text-center">
          <h3 className="text-2xl text-teal-900 mb-3">What is AURRA?</h3>
          <p className="text-teal-900/70 leading-relaxed">
            AURRA Awakening is a holistic emotional wellness practice bringing together ancient
            healing wisdom and modern therapeutic techniques — helping people move from stress and
            overwhelm toward calm, clarity and genuine self-connection.
          </p>
        </div>
      </section>

      <section className="bg-sage-50">
        <div className="section">
          <SectionHeading
            eyebrow="We Understand"
            title="Areas We Help With"
            subtitle="Whatever you're carrying, there's a gentle path through it."
          />
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {areas.map((a) => (
              <div key={a.title} className="card">
                <h4 className="text-xl text-teal-900 mb-2">{a.title}</h4>
                <p className="text-sm text-teal-900/70">{a.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <SectionHeading eyebrow="Your Path" title="How It Works" />
        <div className="grid md:grid-cols-5 gap-6">
          {steps.map((s, i) => (
            <div key={s.title} className="text-center">
              <div className="mx-auto mb-4 h-14 w-14 rounded-full bg-teal-800 text-cream flex items-center justify-center font-serif text-xl">
                {i + 1}
              </div>
              <h4 className="text-lg text-teal-900 mb-2">{s.title}</h4>
              <p className="text-sm text-teal-900/70">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-teal-900 text-cream">
        <div className="section text-center !py-16">
          <h3 className="text-3xl md:text-4xl mb-4">Ready to begin your awakening?</h3>
          <p className="text-cream/70 mb-8 max-w-xl mx-auto">
            Take the first gentle step. Explore our plans and book your personalized session today.
          </p>
          <Link to="/register" className="btn-primary !bg-gold-400 !text-teal-900 hover:!bg-gold-300">
            Begin Your Journey
          </Link>
        </div>
      </section>
    </div>
  );
}
