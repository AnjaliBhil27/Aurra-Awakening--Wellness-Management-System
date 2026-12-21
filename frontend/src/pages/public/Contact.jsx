import React, { useState } from "react";
import SectionHeading from "../../components/SectionHeading.jsx";

export default function Contact() {
  const [sent, setSent] = useState(false);
  return (
    <div className="section">
      <SectionHeading eyebrow="Reach Out" title="Contact & Consultation" subtitle="We'd love to hear where you are and how we can help." />
      <div className="grid md:grid-cols-2 gap-10 max-w-4xl mx-auto">
        <div className="card">
          <h4 className="text-xl text-teal-900 mb-4">Get in Touch</h4>
          <ul className="text-sm text-teal-900/70 space-y-3">
            <li>📧 hello@aurraawakening.com</li>
            <li>💬 WhatsApp: +91 7822968401</li>
            <li>🖥️ Online consultations available</li>
          </ul>
        </div>
        <div className="card">
          {sent ? (
            <p className="text-sage-600 font-medium">Thank you — we'll be in touch shortly. 🌿</p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSent(true);
              }}
              className="space-y-4"
            >
              <input required placeholder="Your Name" className="w-full border border-sage-200 rounded-lg px-4 py-2 text-sm" />
              <input required type="email" placeholder="Email" className="w-full border border-sage-200 rounded-lg px-4 py-2 text-sm" />
              <textarea required placeholder="How can we help?" rows="4" className="w-full border border-sage-200 rounded-lg px-4 py-2 text-sm" />
              <button className="btn-primary w-full">Send Message</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
