import React, { useState } from "react";
import SectionHeading from "../../components/SectionHeading.jsx";

const testimonials = [
  { name: "Priya K.", text: "AURRA gave me tools to finally quiet my overthinking. I sleep better and feel lighter." },
  { name: "Karan S.", text: "The hypnotherapy sessions helped me release anxiety I'd carried for years." },
  { name: "Meera R.", text: "My trainer truly listened. The Reiki healing sessions were deeply calming." },
];

export default function Testimonials() {
  const [i, setI] = useState(0);
  return (
    <div className="section">
      <SectionHeading eyebrow="Voices of AURRA" title="Testimonials" />
      <div className="max-w-2xl mx-auto card text-center">
        <p className="text-lg text-teal-900/80 italic mb-6">"{testimonials[i].text}"</p>
        <p className="text-sage-600 font-medium mb-6">— {testimonials[i].name}</p>
        <div className="flex justify-center gap-3">
          {testimonials.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setI(idx)}
              className={`h-2.5 w-2.5 rounded-full ${idx === i ? "bg-teal-800" : "bg-sage-200"}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
